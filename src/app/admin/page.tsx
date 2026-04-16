"use client";

import { useState, useCallback } from "react";
import { Shield, Eye, EyeOff, CheckCircle, Loader2, LogIn, ExternalLink } from "lucide-react";

interface Report {
  id: string;
  reason: string;
  created_at: string;
  resolved: boolean;
  question_id: string;
  questions: {
    id: string;
    question_text: string;
    answer_text: string;
    hidden: boolean;
  } | null;
}

function formatDate(dateStr: string): string {
  try {
    return new Intl.DateTimeFormat("en", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(dateStr));
  } catch {
    return "";
  }
}

function truncate(text: string, max: number): string {
  const clean = text.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : clean.slice(0, max).trimEnd() + "...";
}

export default function AdminPage() {
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [auth, setAuth] = useState("");
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchReports = useCallback(async (authHeader: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/report", { headers: { Authorization: authHeader } });
      if (!res.ok) {
        if (res.status === 401) { setLoginError("Invalid credentials"); setAuth(""); return; }
        throw new Error();
      }
      const data = await res.json();
      setReports(data.reports ?? []);
    } catch {
      setLoginError("Connection error");
    } finally {
      setLoading(false);
    }
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    const authHeader = `Basic ${btoa(`${user}:${password}`)}`;
    setAuth(authHeader);
    await fetchReports(authHeader);
  }

  async function handleAction(questionId: string, action: "dismiss" | "hide") {
    setActionLoading(`${action}-${questionId}`);
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: auth },
        body: JSON.stringify({ action, questionId }),
      });
      if (res.ok) setReports((prev) => prev.filter((r) => r.question_id !== questionId));
    } finally {
      setActionLoading(null);
    }
  }

  if (!auth) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-6">
        <form onSubmit={handleLogin} className="w-full max-w-sm space-y-4">
          <div className="text-center">
            <Shield className="mx-auto mb-3 h-10 w-10 text-primary" />
            <h1 className="text-xl font-bold">Admin</h1>
            <p className="mt-1 text-sm text-muted-foreground">Log in to manage reports</p>
          </div>
          <div className="space-y-3">
            <input type="text" value={user} onChange={(e) => setUser(e.target.value)} placeholder="Username" className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary" autoComplete="username" />
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary" autoComplete="current-password" />
          </div>
          {loginError && <p className="text-center text-xs text-red-500">{loginError}</p>}
          <button type="submit" disabled={!user || !password || loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            Log in
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Reported Questions</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {reports.length} pending report{reports.length !== 1 ? "s" : ""}
          </p>
        </div>
        <button onClick={() => fetchReports(auth)} disabled={loading} className="rounded-lg border border-border px-3 py-2 text-sm transition-colors hover:bg-muted disabled:opacity-50">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Refresh"}
        </button>
      </div>

      {reports.length === 0 && !loading && (
        <div className="rounded-xl border border-border/50 bg-card p-10 text-center">
          <CheckCircle className="mx-auto mb-3 h-10 w-10 text-green-500" />
          <p className="text-muted-foreground">No pending reports</p>
        </div>
      )}

      <div className="space-y-4">
        {reports.map((report) => (
          <div key={report.id} className="rounded-xl border border-border/50 bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{formatDate(report.created_at)}</span>
                  {report.questions?.hidden && (
                    <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-600">Hidden</span>
                  )}
                </div>
                <p className="text-sm font-medium text-red-600">Reason: {report.reason}</p>
              </div>
              <a href={`/question/${report.question_id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                View <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            {report.questions && (
              <div className="mb-4 space-y-2 rounded-lg bg-muted/50 p-3">
                <p className="text-sm"><span className="font-medium text-primary">Q: </span>{truncate(report.questions.question_text, 200)}</p>
                <p className="text-sm text-muted-foreground"><span className="font-medium">A: </span>{truncate(report.questions.answer_text, 200)}</p>
              </div>
            )}
            <div className="flex gap-2">
              <button onClick={() => handleAction(report.question_id, "dismiss")} disabled={actionLoading !== null} className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs transition-colors hover:bg-muted disabled:opacity-50">
                {actionLoading === `dismiss-${report.question_id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
                OK (keep)
              </button>
              <button onClick={() => handleAction(report.question_id, "hide")} disabled={actionLoading !== null} className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs text-white transition-colors hover:bg-red-700 disabled:opacity-50">
                {actionLoading === `hide-${report.question_id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <EyeOff className="h-3.5 w-3.5" />}
                Hide question
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
