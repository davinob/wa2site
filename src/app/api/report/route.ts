import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const ADMIN_USER = process.env.ADMIN_USER ?? "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "";

function supabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.SUPABASE_SERVICE_KEY ?? ""
  );
}

function checkAdmin(request: Request): boolean {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Basic ")) return false;
  try {
    const decoded = atob(auth.slice(6));
    const [user, pass] = decoded.split(":");
    return user === ADMIN_USER && pass === ADMIN_PASSWORD && !!ADMIN_PASSWORD;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const body = await request.json();
  const { action, questionId } = body;

  if (!questionId || typeof questionId !== "string") {
    return NextResponse.json({ error: "Invalid question ID" }, { status: 400 });
  }

  if (action === "report") {
    const { reason } = body;
    if (!reason || typeof reason !== "string") {
      return NextResponse.json({ error: "Reason required" }, { status: 400 });
    }
    const sb = supabaseAdmin();
    const { error } = await sb.from("reports").insert({
      question_id: questionId,
      reason: reason.trim(),
    });
    if (error) {
      return NextResponse.json({ error: "Error submitting report" }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "hide") {
    if (!checkAdmin(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const sb = supabaseAdmin();
    const { error } = await sb.from("questions").update({ hidden: true }).eq("id", questionId);
    if (error) {
      return NextResponse.json({ error: "Error hiding question" }, { status: 500 });
    }
    await sb.from("reports").update({ resolved: true }).eq("question_id", questionId);
    return NextResponse.json({ ok: true });
  }

  if (action === "dismiss") {
    if (!checkAdmin(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const sb = supabaseAdmin();
    const { error } = await sb.from("reports").update({ resolved: true }).eq("question_id", questionId);
    if (error) {
      return NextResponse.json({ error: "Error" }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

export async function GET(request: Request) {
  if (!checkAdmin(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from("reports")
    .select("id, reason, created_at, resolved, question_id, questions(id, question_text, answer_text, hidden)")
    .eq("resolved", false)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
  return NextResponse.json({ reports: data });
}
