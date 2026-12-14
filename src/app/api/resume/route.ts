import { NextResponse } from "next/server";
import { handleError, requireUser, HttpError } from "@/lib/api";
import { detectKind, extractResumeText, MAX_BYTES } from "@/lib/parsing/extract";
import { analyzeResume } from "@/lib/claude/resume";
import { model } from "@/lib/claude/client";

export const maxDuration = 120;

export async function GET() {
  try {
    const { user, supabase } = await requireUser();
    const { data: resume } = await supabase.from("resumes")
      .select("id,file_name,file_type,file_size,created_at")
      .eq("user_id", user.id).eq("is_active", true).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!resume) return NextResponse.json({ resume: null });
    const [{ data: analysis }, { data: roles }] = await Promise.all([
      supabase.from("resume_analysis").select("*").eq("resume_id", resume.id).eq("user_id", user.id).maybeSingle(),
      supabase.from("suggested_job_roles").select("*").eq("resume_id", resume.id).eq("user_id", user.id).order("created_at"),
    ]);
    if (analysis) delete (analysis as any).raw;
    return NextResponse.json({ resume, analysis, roles: roles ?? [] });
  } catch (e) { return handleError(e); }
}

export async function POST(req: Request) {
  try {
    const { user, supabase } = await requireUser();
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "No file uploaded");
    if (file.size === 0) throw new HttpError(400, "File is empty");
    if (file.size > MAX_BYTES) throw new HttpError(413, "File exceeds 5 MB");
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext !== "pdf" && ext !== "docx") throw new HttpError(415, "Only PDF or DOCX allowed");
    const buf = Buffer.from(await file.arrayBuffer());
    const kind = detectKind(buf);
    if (!kind || kind !== ext) throw new HttpError(415, "File content does not match its extension");

    const text = await extractResumeText(buf, kind);
    if (text.length < 100) throw new HttpError(422, "Could not read enough text. Scanned/image-only PDFs are not supported.");

    // Analyze first: nothing persisted if the LLM step fails.
    const a = await analyzeResume(text);

    const id = crypto.randomUUID();
    const path = `${user.id}/${id}.${kind}`;
    const up = await supabase.storage.from("resumes").upload(path, buf, {
      contentType: kind === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    if (up.error) throw new Error(`Storage: ${up.error.message}`);

    const { error: rErr } = await supabase.from("resumes").insert({
      id, user_id: user.id, file_name: file.name.slice(0, 200), file_type: kind, file_size: file.size, storage_path: path, raw_text: text,
    });
    if (rErr) { await supabase.storage.from("resumes").remove([path]); throw new Error(rErr.message); }
    // keep only one active resume
    await supabase.from("resumes").update({ is_active: false }).eq("user_id", user.id).neq("id", id);

    const { roles, ...rest } = a;
    const { error: aErr } = await supabase.from("resume_analysis").insert({
      resume_id: id, user_id: user.id, ...rest, raw: a, model: model(),
    });
    if (aErr) throw new Error(aErr.message);

    const seen = new Set<string>();
    const roleRows = (["primary", "secondary", "related", "alternative"] as const).flatMap((cat) =>
      roles[cat].filter((r) => { const k = r.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
        .map((r) => ({ resume_id: id, user_id: user.id, title: r.title, category: cat, rationale: r.rationale, is_selected: cat === "primary" || cat === "secondary" })));
    if (roleRows.length) await supabase.from("suggested_job_roles").insert(roleRows);
    return NextResponse.json({ id });
  } catch (e) { return handleError(e); }
}
