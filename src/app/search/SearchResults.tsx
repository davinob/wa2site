"use client";

import { useEffect, useState } from "react";
import { QuestionCard } from "@/components/QuestionCard";
import { AlertCircle, SearchX } from "lucide-react";

interface SearchResult {
  id: string;
  question_text: string;
  answer_text: string;
  category_name: string | null;
  source: string | null;
  similarity: number | null;
  rank: number | null;
}

export function SearchResults({ query }: { query: string }) {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function search() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&limit=20`);
        if (!res.ok) throw new Error("Search failed");
        const data = await res.json();
        if (!cancelled) setResults(data.results ?? []);
      } catch {
        if (!cancelled) setError("An error occurred during search.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    search();
    return () => { cancelled = true; };
  }, [query]);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="animate-pulse space-y-3 rounded-xl border border-border/50 bg-card p-5">
            <div className="flex gap-2">
              <div className="h-5 w-16 rounded-md bg-primary/10" />
              <div className="h-5 w-20 rounded-md bg-muted" />
            </div>
            <div className="h-5 w-full rounded-md bg-muted" />
            <div className="h-5 w-3/4 rounded-md bg-muted" />
            <div className="h-4 w-full rounded-md bg-muted/60" />
            <div className="h-4 w-2/3 rounded-md bg-muted/60" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10">
          <AlertCircle className="h-6 w-6 text-destructive" />
        </div>
        <p className="font-medium text-destructive">{error}</p>
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
          <SearchX className="h-6 w-6 text-muted-foreground" />
        </div>
        <div>
          <p className="font-medium text-muted-foreground">No results</p>
          <p className="mt-1 text-sm text-muted-foreground/70">
            No results found for &ldquo;{query}&rdquo;
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {results.length} result{results.length > 1 ? "s" : ""} for &ldquo;{query}&rdquo;
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {results.map((r) => (
          <QuestionCard
            key={r.id}
            id={r.id}
            questionText={r.question_text}
            answerText={r.answer_text}
            categoryName={r.category_name}
          />
        ))}
      </div>
    </div>
  );
}
