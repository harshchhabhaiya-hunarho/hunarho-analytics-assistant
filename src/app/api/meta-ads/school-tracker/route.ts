import { NextRequest, NextResponse } from "next/server";
import {
  deleteSchoolAdmissionRecord,
  listSchoolAdmissionRecords,
  upsertSchoolAdmissionRecord,
} from "@/lib/mongodb";

export async function GET(req: NextRequest) {
  try {
    const accountId = req.nextUrl.searchParams.get("account") || "all";
    const preset = req.nextUrl.searchParams.get("preset") || undefined;
    const records = await listSchoolAdmissionRecords(accountId, preset);
    return NextResponse.json(
      { records },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/meta-ads/school-tracker error:", error);
    return NextResponse.json(
      { error: "Failed to load school admissions records" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      accountId?: string;
      preset?: string;
      programName?: string;
      admissionGoal?: number;
      campusVisits?: number;
      enrolledStudents?: number;
      avgAnnualFee?: number;
      notes?: string;
    };

    const accountId = body.accountId?.trim() || "all";
    const preset = body.preset?.trim() || "last_7_days";
    const programName = body.programName?.trim() || "All School Programs";

    const record = await upsertSchoolAdmissionRecord({
      accountId,
      preset,
      programName,
      admissionGoal: Math.max(0, Math.round(Number(body.admissionGoal ?? 0))),
      campusVisits: Math.max(0, Math.round(Number(body.campusVisits ?? 0))),
      enrolledStudents: Math.max(0, Math.round(Number(body.enrolledStudents ?? 0))),
      avgAnnualFee: Math.max(0, Number(body.avgAnnualFee ?? 0)),
      notes: body.notes?.trim() || undefined,
    });

    if (!record) {
      return NextResponse.json(
        { error: "MongoDB is not configured; record kept locally only.", localOnly: true },
        { status: 200 }
      );
    }

    return NextResponse.json({ record }, { status: 201 });
  } catch (error) {
    console.error("POST /api/meta-ads/school-tracker error:", error);
    return NextResponse.json(
      { error: "Failed to save school admission metrics" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    const deleted = await deleteSchoolAdmissionRecord(id);
    return NextResponse.json({ deleted });
  } catch (error) {
    console.error("DELETE /api/meta-ads/school-tracker error:", error);
    return NextResponse.json(
      { error: "Failed to delete school admission record" },
      { status: 500 }
    );
  }
}
