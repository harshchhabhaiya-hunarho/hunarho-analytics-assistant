import { MongoClient, ObjectId, type Collection, type Db } from "mongodb";
import type { AnalyticsSnapshot } from "./ga4";
import type { MetaAdsSnapshot } from "./metaAds";

const THIRTY_MINUTES_MS = 30 * 60 * 1000;

export interface AnalyticsSnapshotDoc extends AnalyticsSnapshot {
  _id?: ObjectId;
  recordedAt: Date;
}

export interface ChatDoc {
  _id?: ObjectId;
  sessionId?: string;
  source?: "ga4" | "meta" | "combined";
  query: string;
  answer: string;
  intent: string;
  mode: "groq" | "gemini" | "rules";
  createdAt: Date;
  updatedAt?: Date;
}

export interface MetaAdsSnapshotDoc extends MetaAdsSnapshot {
  _id?: ObjectId;
  recordedAt: Date;
}

export interface MetaDateRangeSnapshotDoc {
  _id?: ObjectId;
  accountId: string;
  preset: string;
  label: string;
  rangeLabel: string;
  since: string;
  until: string;
  currency: string;
  spend: number;
  prevSpend: number;
  spendChangePct: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  results: number;
  prevResults: number;
  costPerResult: number;
  roas: number;
  updatedAt: Date;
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
  var _mongoMetaIndexesReady: boolean | undefined;
  var _mongoMetaDateRangeIndexReady: boolean | undefined;
  var _mongoSchoolTrackerIndexReady: boolean | undefined;
}

export interface SchoolAdmissionDoc {
  _id?: ObjectId;
  accountId: string;
  preset: string;
  programName: string;
  admissionGoal: number;
  campusVisits: number;
  enrolledStudents: number;
  avgAnnualFee: number;
  notes?: string;
  updatedAt: Date;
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

async function getMetaSnapshotsCollection(): Promise<Collection<MetaAdsSnapshotDoc> | null> {
  const db = await getDb();
  if (!db) return null;
  const col = db.collection<MetaAdsSnapshotDoc>("meta_ads_snapshots");
  if (!global._mongoMetaIndexesReady) {
    await col.createIndex({ accountId: 1, recordedAt: -1 });
    global._mongoMetaIndexesReady = true;
  }
  return col;
}

async function getMetaDateRangesCollection(): Promise<Collection<MetaDateRangeSnapshotDoc> | null> {
  const db = await getDb();
  if (!db) return null;
  const col = db.collection<MetaDateRangeSnapshotDoc>("meta_ads_date_ranges");
  if (!global._mongoMetaDateRangeIndexReady) {
    await col.createIndex({ accountId: 1, preset: 1 }, { unique: true });
    global._mongoMetaDateRangeIndexReady = true;
  }
  return col;
}

async function getSchoolAdmissionsCollection(): Promise<Collection<SchoolAdmissionDoc> | null> {
  const db = await getDb();
  if (!db) return null;
  const col = db.collection<SchoolAdmissionDoc>("school_admissions");
  if (!global._mongoSchoolTrackerIndexReady) {
    await col.createIndex({ accountId: 1, preset: 1, programName: 1 }, { unique: true });
    global._mongoSchoolTrackerIndexReady = true;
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
  siteId?: string,
  skip = 0
): Promise<AnalyticsSnapshotDoc[]> {
  const col = await getSnapshotsCollection();
  if (!col) return [];
  const filter = siteId ? { siteId } : {};
  return col
    .find(filter)
    .sort({ recordedAt: -1 })
    .skip(Math.max(skip, 0))
    .limit(limit)
    .toArray();
}

export async function countSnapshotRecords(siteId?: string): Promise<number> {
  const col = await getSnapshotsCollection();
  if (!col) return 0;
  const filter = siteId ? { siteId } : {};
  return col.countDocuments(filter);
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

export async function listChatRecords(limit = 50): Promise<ChatDoc[]> {
  try {
    const col = await getChatsCollection();
    if (!col) return [];
    return col.find({}).sort({ createdAt: -1 }).limit(limit).toArray();
  } catch (err) {
    console.error("MongoDB listChatRecords error:", err);
    return [];
  }
}

export async function listChatsBySession(sessionId: string): Promise<ChatDoc[]> {
  try {
    const col = await getChatsCollection();
    if (!col) return [];
    return col.find({ sessionId }).sort({ createdAt: 1 }).toArray();
  } catch (err) {
    console.error("MongoDB listChatsBySession error:", err);
    return [];
  }
}

export async function updateChatRecord(
  id: string,
  updates: Partial<Pick<ChatDoc, "query" | "answer">>
): Promise<boolean> {
  const col = await getChatsCollection();
  if (!col || !ObjectId.isValid(id)) return false;
  const res = await col.updateOne(
    { _id: new ObjectId(id) },
    { $set: { ...updates, updatedAt: new Date() } }
  );
  return res.modifiedCount > 0;
}

export async function deleteChatRecord(id: string): Promise<boolean> {
  const col = await getChatsCollection();
  if (!col || !ObjectId.isValid(id)) return false;
  const res = await col.deleteOne({ _id: new ObjectId(id) });
  return res.deletedCount > 0;
}

export async function deleteChatSession(sessionId: string): Promise<number> {
  const col = await getChatsCollection();
  if (!col || !sessionId) return 0;
  const res = await col.deleteMany({ sessionId });
  return res.deletedCount;
}

export async function clearAllChatRecords(): Promise<number> {
  const col = await getChatsCollection();
  if (!col) return 0;
  const res = await col.deleteMany({});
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

// ==========================================
// Meta Ads Snapshots & Date Ranges CRUD
// ==========================================

export async function saveMetaSnapshotIfDue(snapshot: MetaAdsSnapshot): Promise<void> {
  if (snapshot.isDemo) return;
  try {
    const col = await getMetaSnapshotsCollection();
    if (!col) return;

    const latest = await col.findOne(
      { accountId: snapshot.accountId },
      { sort: { recordedAt: -1 }, projection: { recordedAt: 1 } }
    );

    const now = Date.now();
    const lastTime = latest?.recordedAt ? new Date(latest.recordedAt).getTime() : 0;
    if (!latest || now - lastTime >= THIRTY_MINUTES_MS) {
      await col.insertOne({ ...snapshot, recordedAt: new Date(now) });
    }
  } catch (err) {
    console.error("MongoDB saveMetaSnapshotIfDue error:", err);
  }
}

export async function createMetaSnapshotRecord(
  snapshot: MetaAdsSnapshot
): Promise<MetaAdsSnapshotDoc | null> {
  const col = await getMetaSnapshotsCollection();
  if (!col) return null;
  const doc: MetaAdsSnapshotDoc = { ...snapshot, recordedAt: new Date() };
  const res = await col.insertOne(doc);
  return { ...doc, _id: res.insertedId };
}

export async function listMetaSnapshotRecords(
  limit = 48,
  accountId?: string,
  skip = 0
): Promise<MetaAdsSnapshotDoc[]> {
  const col = await getMetaSnapshotsCollection();
  if (!col) return [];
  const filter = accountId ? { accountId } : {};
  return col
    .find(filter)
    .sort({ recordedAt: -1 })
    .skip(Math.max(skip, 0))
    .limit(limit)
    .toArray();
}

export async function countMetaSnapshotRecords(accountId?: string): Promise<number> {
  const col = await getMetaSnapshotsCollection();
  if (!col) return 0;
  const filter = accountId ? { accountId } : {};
  return col.countDocuments(filter);
}

export async function deleteMetaSnapshotRecord(id: string): Promise<boolean> {
  const col = await getMetaSnapshotsCollection();
  if (!col || !ObjectId.isValid(id)) return false;
  const res = await col.deleteOne({ _id: new ObjectId(id) });
  return res.deletedCount > 0;
}

export async function upsertMetaDateRangeRows(
  accountId: string,
  rows: Array<Omit<MetaDateRangeSnapshotDoc, "_id" | "accountId" | "updatedAt">>
): Promise<boolean> {
  try {
    const col = await getMetaDateRangesCollection();
    if (!col || rows.length === 0) return false;
    const now = new Date();
    await col.bulkWrite(
      rows.map((row) => ({
        updateOne: {
          filter: { accountId, preset: row.preset },
          update: {
            $set: {
              ...row,
              accountId,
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
    console.error("MongoDB upsertMetaDateRangeRows error:", err);
    return false;
  }
}

export async function listMetaDateRangeRows(
  accountId: string
): Promise<MetaDateRangeSnapshotDoc[]> {
  try {
    const col = await getMetaDateRangesCollection();
    if (!col) return [];
    return col.find({ accountId }).toArray();
  } catch (err) {
    console.error("MongoDB listMetaDateRangeRows error:", err);
    return [];
  }
}

// ==========================================
// School Owner Admissions Tracker CRUD
// ==========================================

export async function listSchoolAdmissionRecords(
  accountId: string,
  preset?: string
): Promise<SchoolAdmissionDoc[]> {
  try {
    const col = await getSchoolAdmissionsCollection();
    if (!col) return [];
    const filter: Record<string, string> = { accountId };
    if (preset) filter.preset = preset;
    return col.find(filter).sort({ updatedAt: -1 }).toArray();
  } catch (err) {
    console.error("MongoDB listSchoolAdmissionRecords error:", err);
    return [];
  }
}

export async function upsertSchoolAdmissionRecord(
  input: Omit<SchoolAdmissionDoc, "_id" | "updatedAt">
): Promise<SchoolAdmissionDoc | null> {
  try {
    const col = await getSchoolAdmissionsCollection();
    if (!col) return null;
    const now = new Date();
    await col.updateOne(
      {
        accountId: input.accountId,
        preset: input.preset,
        programName: input.programName,
      },
      {
        $set: {
          ...input,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
    return await col.findOne({
      accountId: input.accountId,
      preset: input.preset,
      programName: input.programName,
    });
  } catch (err) {
    console.error("MongoDB upsertSchoolAdmissionRecord error:", err);
    return null;
  }
}

export async function deleteSchoolAdmissionRecord(id: string): Promise<boolean> {
  try {
    const col = await getSchoolAdmissionsCollection();
    if (!col || !ObjectId.isValid(id)) return false;
    const res = await col.deleteOne({ _id: new ObjectId(id) });
    return res.deletedCount > 0;
  } catch (err) {
    console.error("MongoDB deleteSchoolAdmissionRecord error:", err);
    return false;
  }
}
