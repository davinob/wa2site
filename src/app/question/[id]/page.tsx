import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import { getConfig } from "@/lib/config";
import { Calendar, User, BookOpen } from "lucide-react";
import { BackLink } from "./BackLink";
import { ReportButton } from "./ReportButton";

export const revalidate = 3600;
const config = getConfig();

interface PageProps {
  params: Promise<{ id: string }>;
}

async function getQuestion(id: string) {
  const { data } = await supabase
    .from("questions")
    .select("*, categories(name, slug)")
    .eq("id", id)
    .eq("hidden", false)
    .single();
  return data;
}

async function getRelatedQuestions(categoryId: string | null, currentId: string) {
  if (!categoryId) return [];
  const { data } = await supabase
    .from("questions")
    .select("id, question_text, answered_at")
    .eq("category_id", categoryId)
    .eq("hidden", false)
    .neq("id", currentId)
    .order("answered_at", { ascending: false })
    .limit(5);
  return data ?? [];
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  try {
    return new Intl.DateTimeFormat("en", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(dateStr));
  } catch {
    return "";
  }
}

function cleanText(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function truncate(text: string, maxLength: number): string {
  const clean = cleanText(text).replace(/\n+/g, " ");
  if (clean.length <= maxLength) return clean;
  return clean.slice(0, maxLength).trimEnd() + "...";
}

const URL_REGEX = /(https?:\/\/[^\s<>)"',]+)/g;

function richText(text: string, keyPrefix = "r"): React.ReactNode[] {
  const urlParts = text.split(URL_REGEX);
  return urlParts.map((part, i) => {
    if (URL_REGEX.test(part)) {
      return (
        <a
          key={`${keyPrefix}-u${i}`}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline underline-offset-2 hover:text-primary/80 break-all"
        >
          {part}
        </a>
      );
    }
    return part;
  });
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const question = await getQuestion(id);
  if (!question) return { title: "Question not found" };
  return {
    title: `${question.question_text.slice(0, 80)} — ${config.site.experts.map((e) => e.name).join(" & ")}`,
    description: question.answer_text.slice(0, 160),
  };
}

export default async function QuestionPage({ params }: PageProps) {
  const { id } = await params;
  const question = await getQuestion(id);
  if (!question) notFound();

  const category = question.categories as { name: string; slug: string } | null;
  const related = await getRelatedQuestions(question.category_id, question.id);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="grid gap-10 lg:grid-cols-[1fr_280px]">
        <article className="space-y-8">
          <BackLink categorySlug={category?.slug} categoryName={category?.name} />

          <div className="flex flex-wrap items-center gap-3 text-sm">
            {category && (
              <Link
                href={`/category/${category.slug}`}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-3 py-1 font-medium text-primary transition-colors hover:bg-primary/20"
              >
                <BookOpen className="h-3.5 w-3.5" />
                {category.name}
              </Link>
            )}
            {question.answered_at && (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" />
                {formatDate(question.answered_at)}
              </span>
            )}
            {question.asker_name && (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <User className="h-3.5 w-3.5" />
                {question.asker_name}
              </span>
            )}
          </div>

          <div className="rounded-xl border-l-4 border-l-primary bg-primary/[0.06] p-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">
              Question
            </p>
            <div className="space-y-3 text-lg leading-relaxed">
              {cleanText(question.question_text)
                .split("\n")
                .map((paragraph: string, i: number) =>
                  paragraph.trim() ? <p key={i}>{richText(paragraph, `q${i}`)}</p> : null
                )}
            </div>
          </div>

          <div>
            <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Answer from {config.site.experts.map((e) => e.name).join(" & ")}
            </p>
            <div className="rounded-xl border border-border/50 bg-card p-6 shadow-sm">
              <div className="space-y-4 text-base leading-[1.8]">
                {cleanText(question.answer_text)
                  .split("\n")
                  .map((paragraph: string, i: number) =>
                    paragraph.trim() ? <p key={i}>{richText(paragraph, `a${i}`)}</p> : null
                  )}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <ReportButton questionId={question.id} />
          </div>
        </article>

        {related.length > 0 && (
          <aside className="space-y-4 lg:pt-16">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Related Questions
            </h2>
            <div className="space-y-2">
              {related.map((r) => (
                <Link
                  key={r.id}
                  href={`/question/${r.id}`}
                  className="group block rounded-lg border border-border/50 bg-card p-4 transition-all hover:border-primary/30 hover:shadow-sm"
                >
                  <p className="text-sm leading-snug text-foreground group-hover:text-primary transition-colors">
                    {truncate(r.question_text, 100)}
                  </p>
                  {r.answered_at && (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {formatDate(r.answered_at)}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
