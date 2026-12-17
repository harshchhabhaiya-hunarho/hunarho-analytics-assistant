import { NextRequest, NextResponse } from "next/server";
import { fetchAnalyticsSnapshot } from "@/lib/ga4";
import {
  countSnapshotRecords,
  createSnapshotRecord,
  deleteDemoSnapshotRecords,
  deleteSnapshotRecord,
  listSnapshotRecords,
} from "@/lib/mongodb";

export async function GET(req: NextRequest) {
  try {
    const rawLimit = Number(req.nextUrl.searchParams.get("limit") ?? 48);
    const limit = Math.min(Math.max(Number.isFinite(rawLimit) ? rawLimit : 48, 1), 200);
    const rawPage = Number(req.nextUrl.searchParams.get("page") ?? 1);
    const page = Math.max(Number.isFinite(rawPage) ? Math.floor(rawPage) : 1, 1);
    const siteId = req.nextUrl.searchParams.get("site") || undefined;
    const skip = (page - 1) * limit;

    const [records, total] = await Promise.all([
      listSnapshotRecords(limit, siteId, skip),
      countSnapshotRecords(siteId),
    ]);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return NextResponse.json(
      { records, total, page, limit, totalPages },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/analytics/history error:", error);
    return NextResponse.json({ error: "Failed to fetch analytics history" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const siteId = req.nextUrl.searchParams.get("site") || undefined;
    const snapshot = await fetchAnalyticsSnapshot(siteId);
    const record = await createSnapshotRecord(snapshot);
    return NextResponse.json({ record }, { status: 201 });
  } catch (error) {
    console.error("POST /api/analytics/history error:", error);
    return NextResponse.json({ error: "Failed to record analytics snapshot" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const demo = req.nextUrl.searchParams.get("demo");
    if (demo === "true") {
      const deletedCount = await deleteDemoSnapshotRecords();
      return NextResponse.json({ deletedCount });
    }

    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id or demo=true is required" }, { status: 400 });
    }
    const deleted = await deleteSnapshotRecord(id);
    return NextResponse.json({ deleted });
  } catch (error) {
    console.error("DELETE /api/analytics/history error:", error);
    return NextResponse.json({ error: "Failed to delete snapshot" }, { status: 500 });
  }
}
