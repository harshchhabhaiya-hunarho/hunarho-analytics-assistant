import { NextRequest, NextResponse } from "next/server";
import { fetchAnalyticsSnapshot } from "@/lib/ga4";
import {
  createSnapshotRecord,
  deleteDemoSnapshotRecords,
  deleteSnapshotRecord,
  listSnapshotRecords,
} from "@/lib/mongodb";

export async function GET(req: NextRequest) {
  try {
    const limit = Number(req.nextUrl.searchParams.get("limit") ?? 48);
    const siteId = req.nextUrl.searchParams.get("site") || undefined;
    const records = await listSnapshotRecords(Math.min(Math.max(limit, 1), 200), siteId);
    return NextResponse.json(
      { records },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/analytics/history error:", error);
    return NextResponse.json({ error: "Failed to fetch analytics history" }, { status: 500 });
  }
}

export async function POST() {
  try {
    const snapshot = await fetchAnalyticsSnapshot();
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
