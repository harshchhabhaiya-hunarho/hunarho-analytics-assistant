import { NextRequest, NextResponse } from "next/server";
import { fetchMetaAdsSnapshot } from "@/lib/metaAds";
import { resolveIsoDateRange } from "@/lib/dateRange";
import {
  countMetaSnapshotRecords,
  createMetaSnapshotRecord,
  deleteMetaSnapshotRecord,
  listMetaSnapshotRecords,
} from "@/lib/mongodb";

export async function GET(req: NextRequest) {
  try {
    const rawLimit = Number(req.nextUrl.searchParams.get("limit") ?? 48);
    const limit = Math.min(Math.max(Number.isFinite(rawLimit) ? rawLimit : 48, 1), 200);
    const rawPage = Number(req.nextUrl.searchParams.get("page") ?? 1);
    const page = Math.max(Number.isFinite(rawPage) ? Math.floor(rawPage) : 1, 1);
    const accountId = req.nextUrl.searchParams.get("account") || undefined;
    const skip = (page - 1) * limit;

    const [records, total] = await Promise.all([
      listMetaSnapshotRecords(limit, accountId, skip),
      countMetaSnapshotRecords(accountId),
    ]);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return NextResponse.json(
      { records, total, page, limit, totalPages },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/meta-ads/history error:", error);
    return NextResponse.json({ error: "Failed to fetch Meta Ads history" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const accountId = req.nextUrl.searchParams.get("account") || undefined;
    const preset = req.nextUrl.searchParams.get("preset") ?? "today";
    const snapshot = await fetchMetaAdsSnapshot(accountId, resolveIsoDateRange(preset));
    const record = await createMetaSnapshotRecord(snapshot);
    return NextResponse.json({ record }, { status: 201 });
  } catch (error) {
    console.error("POST /api/meta-ads/history error:", error);
    return NextResponse.json({ error: "Failed to record Meta Ads snapshot" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    const deleted = await deleteMetaSnapshotRecord(id);
    return NextResponse.json({ deleted });
  } catch (error) {
    console.error("DELETE /api/meta-ads/history error:", error);
    return NextResponse.json({ error: "Failed to delete Meta Ads snapshot" }, { status: 500 });
  }
}
