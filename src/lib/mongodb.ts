import { MongoClient, ObjectId, type Collection, type Db } from "mongodb";
import type { AnalyticsSnapshot } from "./ga4";

const THIRTY_MINUTES_MS = 30 * 60 * 1000;

export interface AnalyticsSnapshotDoc extends AnalyticsSnapshot {
  _id?: ObjectId;
  recordedAt: Date;
}

export interface ChatDoc {
  _id?: ObjectId;
  sessionId?: string;
  userId?: string;
  userName?: string;
  query: string;
  answer: string;
  intent: string;
  mode: "groq" | "gemini" | "rules";
  createdAt: Date;
  updatedAt?: Date;
}

export interface DateRangeSnapshotDoc {
  _id?: ObjectId;
  siteId: string;
  preset: string;
  label: string;
  rangeLabel: string;
  startDate: string;
  endDate: string;
  activeUsers: number;
  visitors: number;
  prevVisitors: number;
  visitorsChangePct: number;
  pageViews: number;
  prevPageViews: number;
  pagesPerVisitor: number;
  sessions: number;
  engagedSessions: number;
  engagementRate: number;
  updatedAt: Date;
}

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
  var _mongoIndexesReady: boolean | undefined;
  var _mongoDateRangeIndexReady: boolean | undefined;
}

function getMongoClient(): Promise<MongoClient> | null {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;

  if (!global._mongoClientPromise) {
    const client = new MongoClient(uri);
    global._mongoClientPromise = client.connect();
  }
  return global._mongoClientPromise;
}

async function getDb(): Promise<Db | null> {
  const clientPromise = getMongoClient();
  if (!clientPromise) return null;
  const client = await clientPromise;
  const db = client.db("hunarho_analytics");

  if (!global._mongoIndexesReady) {
    await Promise.all([
      db.collection("analytics_snapshots").createIndex({ siteId: 1, recordedAt: -1 }),
      db.collection("chats").createIndex({ sessionId: 1, createdAt: -1 }),
      db.collection("chats").createIndex({ userId: 1, createdAt: -1 }),
    ]);
    global._mongoIndexesReady = true;
  }

  return db;
}

async function getSnapshotsCollection(): Promise<Collection<AnalyticsSnapshotDoc> | null> {
  const db = await getDb();
  return db ? db.collection<AnalyticsSnapshotDoc>("analytics_snapshots") : null;
}

async function getChatsCollection(): Promise<Collection<ChatDoc> | null> {
  const db = await getDb();
  return db ? db.collection<ChatDoc>("chats") : null;
}

async function getDateRangesCollection(): Promise<Collection<DateRangeSnapshotDoc> | null> {
  const db = await getDb();
  if (!db) return null;
  const col = db.collection<DateRangeSnapshotDoc>("analytics_date_ranges");
  if (!global._mongoDateRangeIndexReady) {
    await col.createIndex({ siteId: 1, preset: 1 }, { unique: true });
    global._mongoDateRangeIndexReady = true;
  }
  return col;
}

// ==========================================
// Analytics Snapshots CRUD
// ==========================================

export async function saveSnapshotIfDue(snapshot: AnalyticsSnapshot): Promise<void> {
  try {
    const col = await getSnapshotsCollection();
    if (!col) return;

    const latest = await col.findOne(
      { siteId: snapshot.siteId },
      { sort: { recordedAt: -1 }, projection: { recordedAt: 1 } }
    );

    const now = Date.now();
    const lastTime = latest?.recordedAt ? new Date(latest.recordedAt).getTime() : 0;

    if (!latest || now - lastTime >= THIRTY_MINUTES_MS) {
      await col.insertOne({ ...snapshot, recordedAt: new Date(now) });
    }
  } catch (err) {
    console.error("MongoDB saveSnapshotIfDue error:", err);
  }
}

export async function createSnapshotRecord(
  snapshot: AnalyticsSnapshot
): Promise<AnalyticsSnapshotDoc | null> {
  const col = await getSnapshotsCollection();
  if (!col) return null;
  const doc: AnalyticsSnapshotDoc = { ...snapshot, recordedAt: new Date() };
  const res = await col.insertOne(doc);
  return { ...doc, _id: res.insertedId };
}

export async function listSnapshotRecords(
  limit = 48,
  siteId?: string
): Promise<AnalyticsSnapshotDoc[]> {
  const col = await getSnapshotsCollection();
  if (!col) return [];
  const filter = siteId ? { siteId } : {};
  return col.find(filter).sort({ recordedAt: -1 }).limit(limit).toArray();
}

export async function deleteSnapshotRecord(id: string): Promise<boolean> {
  const col = await getSnapshotsCollection();
  if (!col || !ObjectId.isValid(id)) return false;
  const res = await col.deleteOne({ _id: new ObjectId(id) });
  return res.deletedCount > 0;
}

// ==========================================
// Chats CRUD
// ==========================================

export async function createChatRecord(
  input: Omit<ChatDoc, "_id" | "createdAt" | "updatedAt">
): Promise<ChatDoc | null> {
  try {
    const col = await getChatsCollection();
    if (!col) return null;
    const doc: ChatDoc = { ...input, createdAt: new Date() };
    const res = await col.insertOne(doc);
    return { ...doc, _id: res.insertedId };
  } catch (err) {
    console.error("MongoDB createChatRecord error:", err);
    return null;
  }
}

export async function listChatRecords(
  limit = 50,
  userId?: string
): Promise<ChatDoc[]> {
  try {
    const col = await getChatsCollection();
    if (!col) return [];
    const filter = userId ? { userId } : {};
    return col.find(filter).sort({ createdAt: -1 }).limit(limit).toArray();
  } catch (err) {
    console.error("MongoDB listChatRecords error:", err);
    return [];
  }
}

export async function listChatsBySession(
  sessionId: string,
  userId?: string
): Promise<ChatDoc[]> {
  try {
    const col = await getChatsCollection();
    if (!col) return [];
    const filter = userId ? { sessionId, userId } : { sessionId };
    return col.find(filter).sort({ createdAt: 1 }).toArray();
  } catch (err) {
    console.error("MongoDB listChatsBySession error:", err);
    return [];
  }
}

export async function updateChatRecord(
  id: string,
  updates: Partial<Pick<ChatDoc, "query" | "answer">>,
  userId?: string
): Promise<boolean> {
  const col = await getChatsCollection();
  if (!col || !ObjectId.isValid(id)) return false;
  const filter = userId
    ? { _id: new ObjectId(id), userId }
    : { _id: new ObjectId(id) };
  const res = await col.updateOne(filter, {
    $set: { ...updates, updatedAt: new Date() },
  });
  return res.modifiedCount > 0;
}

export async function deleteChatRecord(
  id: string,
  userId?: string
): Promise<boolean> {
  const col = await getChatsCollection();
  if (!col || !ObjectId.isValid(id)) return false;
  const filter = userId
    ? { _id: new ObjectId(id), userId }
    : { _id: new ObjectId(id) };
  const res = await col.deleteOne(filter);
  return res.deletedCount > 0;
}

export async function deleteChatSession(
  sessionId: string,
  userId?: string
): Promise<number> {
  const col = await getChatsCollection();
  if (!col || !sessionId) return 0;
  const filter = userId ? { sessionId, userId } : { sessionId };
  const res = await col.deleteMany(filter);
  return res.deletedCount;
}

export async function clearAllChatRecords(userId?: string): Promise<number> {
  const col = await getChatsCollection();
  if (!col) return 0;
  const filter = userId ? { userId } : {};
  const res = await col.deleteMany(filter);
  return res.deletedCount;
}

export async function deleteDemoSnapshotRecords(): Promise<number> {
  const col = await getSnapshotsCollection();
  if (!col) return 0;
  const res = await col.deleteMany({
    $or: [
      { isDemo: true },
      { activeUsers: 27, todayVisitors: 486, todayPageViews: 1342 },
      { activeUsers: 189, todayVisitors: 3402, todayPageViews: 9394 },
    ],
  });
  return res.deletedCount;
}

// ==========================================
// Date Ranges Live Table CRUD
// ==========================================

export async function upsertDateRangeRows(
  siteId: string,
  rows: Array<Omit<DateRangeSnapshotDoc, "_id" | "siteId" | "updatedAt">>
): Promise<boolean> {
  try {
    const col = await getDateRangesCollection();
    if (!col || rows.length === 0) return false;
    const now = new Date();
    await col.bulkWrite(
      rows.map((row) => ({
        updateOne: {
          filter: { siteId, preset: row.preset },
          update: {
            $set: {
              ...row,
              siteId,
              updatedAt: now,
            },
          },
          upsert: true,
        },
      })),
      { ordered: false }
    );
    return true;
  } catch (err) {
    console.error("MongoDB upsertDateRangeRows error:", err);
    return false;
  }
}

export async function listDateRangeRows(siteId: string): Promise<DateRangeSnapshotDoc[]> {
  try {
    const col = await getDateRangesCollection();
    if (!col) return [];
    return col.find({ siteId }).toArray();
  } catch (err) {
    console.error("MongoDB listDateRangeRows error:", err);
    return [];
  }
}

export async function checkMongoHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  latencyMs?: number;
  error?: string;
}> {
  if (!process.env.MONGODB_URI?.trim()) {
    return { configured: false, connected: false, error: "MONGODB_URI not set" };
  }
  const started = Date.now();
  try {
    const db = await getDb();
    if (!db) return { configured: true, connected: false, error: "Client unavailable" };
    await db.command({ ping: 1 });
    return { configured: true, connected: true, latencyMs: Date.now() - started };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : "MongoDB ping failed",
    };
  }
}
