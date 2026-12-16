import { NextRequest, NextResponse } from "next/server";
import {
  clearAllChatRecords,
  createChatRecord,
  deleteChatRecord,
  deleteChatSession,
  listChatRecords,
  listChatsBySession,
  updateChatRecord,
} from "@/lib/mongodb";
import { getRequestUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const sessionUser = await getRequestUser(req);
    const sessionId = req.nextUrl.searchParams.get("sessionId");
    if (sessionId) {
      const chats = await listChatsBySession(sessionId, sessionUser?.userId);
      return NextResponse.json(
        { chats },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    const limit = Number(req.nextUrl.searchParams.get("limit") ?? 50);
    const chats = await listChatRecords(
      Math.min(Math.max(limit, 1), 200),
      sessionUser?.userId
    );
    return NextResponse.json(
      { chats },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/chats error:", error);
    return NextResponse.json({ error: "Failed to fetch chats" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const sessionUser = await getRequestUser(req);
    const body = (await req.json()) as {
      query?: string;
      answer?: string;
      intent?: string;
      mode?: "groq" | "gemini" | "rules";
      sessionId?: string;
    };

    if (!body.query || !body.answer) {
      return NextResponse.json({ error: "query and answer are required" }, { status: 400 });
    }

    const created = await createChatRecord({
      sessionId: body.sessionId,
      userId: sessionUser?.userId,
      userName: sessionUser?.userName,
      query: body.query,
      answer: body.answer,
      intent: body.intent ?? "manual",
      mode: body.mode ?? "rules",
    });

    return NextResponse.json({ chat: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/chats error:", error);
    return NextResponse.json({ error: "Failed to create chat" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const sessionUser = await getRequestUser(req);
    const body = (await req.json()) as { id?: string; query?: string; answer?: string };
    if (!body.id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    const updated = await updateChatRecord(
      body.id,
      {
        ...(body.query !== undefined ? { query: body.query } : {}),
        ...(body.answer !== undefined ? { answer: body.answer } : {}),
      },
      sessionUser?.userId
    );

    return NextResponse.json({ updated });
  } catch (error) {
    console.error("PATCH /api/chats error:", error);
    return NextResponse.json({ error: "Failed to update chat" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const all = req.nextUrl.searchParams.get("all");
  const sessionId = req.nextUrl.searchParams.get("sessionId");
  const id = req.nextUrl.searchParams.get("id");
  try {
    const sessionUser = await getRequestUser(req);
    if (all === "true") {
      const deletedCount = await clearAllChatRecords(sessionUser?.userId);
      return NextResponse.json({ deletedCount });
    }

    if (sessionId) {
      const deletedCount = await deleteChatSession(sessionId, sessionUser?.userId);
      return NextResponse.json({ deletedCount });
    }

    if (!id) {
      return NextResponse.json(
        { error: "id, sessionId, or all=true is required" },
        { status: 400 }
      );
    }

    const deleted = await deleteChatRecord(id, sessionUser?.userId);
    return NextResponse.json({ deleted });
  } catch (error) {
    console.error("DELETE /api/chats error:", error);
    return NextResponse.json({ error: "Failed to delete chat" }, { status: 500 });
  }
}
