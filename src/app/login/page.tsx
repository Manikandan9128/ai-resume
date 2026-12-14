"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { createSupabaseBrowser } from "@/lib/supabase/browser";
import { Button, Card, Input, Label, ErrorBox, Spinner } from "@/components/ui";

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null); const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null); setInfo(null);
    const sb = createSupabaseBrowser();
    const { data, error } = mode === "in" ? await sb.auth.signInWithPassword({ email, password }) : await sb.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    setBusy(false);
    if (error) return setErr(error.message);
    if (mode === "up" && !data.session) return setInfo("Check your email to confirm your account, then sign in.");
    router.replace("/dashboard"); router.refresh();
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-sm p-7">
        <div className="mb-6 flex items-center gap-2"><div className="grid h-9 w-9 place-items-center rounded-lg bg-indigo-600 text-white"><Sparkles size={18} /></div><span className="text-lg font-semibold">JobMatch AI</span></div>
        <h1 className="text-xl font-semibold">{mode === "in" ? "Sign in" : "Create account"}</h1>
        <p className="mb-5 mt-1 text-sm text-slate-500">Your resume stays private to your account.</p>
        <form onSubmit={submit} className="space-y-4">
          <div><Label htmlFor="email">Email</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></div>
          <div><Label htmlFor="pw">Password</Label><Input id="pw" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "in" ? "current-password" : "new-password"} /></div>
          {err && <ErrorBox>{err}</ErrorBox>}{info && <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{info}</div>}
          <Button type="submit" className="w-full" disabled={busy}>{busy && <Spinner />}{mode === "in" ? "Sign in" : "Sign up"}</Button>
        </form>
        <button className="mt-4 w-full text-center text-sm text-indigo-600 hover:underline" onClick={() => { setMode(mode === "in" ? "up" : "in"); setErr(null); }}>
          {mode === "in" ? "No account? Sign up" : "Have an account? Sign in"}</button>
      </Card>
    </main>
  );
}
