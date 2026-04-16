import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface QuestionCardProps {
  id: string;
  questionText: string;
  answerText: string;
  categoryName?: string | null;
  askerName?: string | null;
  answeredAt?: string | null;
}

function stripHtml(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(text: string, maxLength: number): string {
  const clean = stripHtml(text);
  if (clean.length <= maxLength) return clean;
  return clean.slice(0, maxLength).trimEnd() + "...";
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  try {
    return new Intl.DateTimeFormat("en", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(dateStr));
  } catch {
    return "";
  }
}

export function QuestionCard({
  id,
  questionText,
  answerText,
  categoryName,
  askerName,
  answeredAt,
}: QuestionCardProps) {
  return (
    <Link href={`/question/${id}`} className="group block">
      <div className="flex h-full flex-col rounded-xl border border-border/50 bg-card p-5 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md hover:-translate-y-0.5">
        <div className="mb-3 flex items-center gap-2 text-xs">
          {categoryName && (
            <span className="rounded-md bg-primary/10 px-2 py-0.5 font-medium text-primary">
              {categoryName}
            </span>
          )}
          {answeredAt && (
            <span className="text-muted-foreground">
              {formatDate(answeredAt)}
            </span>
          )}
        </div>

        <h3 className="mb-2 font-semibold leading-snug text-foreground group-hover:text-primary transition-colors">
          {truncate(questionText, 120)}
        </h3>

        <p className="mb-4 flex-1 text-sm leading-relaxed text-muted-foreground">
          {truncate(answerText, 160)}
        </p>

        <div className="flex items-center justify-between border-t border-border/40 pt-3 text-xs text-muted-foreground">
          <span>{askerName || "Anonymous"}</span>
          <span className="flex items-center gap-1 font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
            Read <ArrowRight className="h-3 w-3" />
          </span>
        </div>
      </div>
    </Link>
  );
}
