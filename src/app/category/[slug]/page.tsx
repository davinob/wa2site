import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getConfig } from "@/lib/config";
import { QuestionCard } from "@/components/QuestionCard";
import { Pagination } from "@/components/Pagination";
import { ArrowLeft } from "lucide-react";

const PAGE_SIZE = 12;
export const revalidate = 3600;
const config = getConfig();

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

async function getCategory(slug: string) {
  const { data } = await supabase
    .from("categories")
    .select("id, name, slug")
    .eq("slug", slug)
    .single();
  return data;
}

async function getQuestions(categoryId: string, page: number) {
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const { data, count } = await supabase
    .from("questions")
    .select("id, question_text, answer_text, asker_name, answered_at", { count: "exact" })
    .eq("category_id", categoryId)
    .eq("hidden", false)
    .order("answered_at", { ascending: false })
    .range(from, to);
  return { questions: data ?? [], total: count ?? 0 };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) return { title: "Category not found" };
  return {
    title: `${category.name} — ${config.site.name}`,
    description: `Questions and answers about ${category.name}`,
  };
}

export default async function CategoryPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const category = await getCategory(slug);
  if (!category) notFound();

  const page = Math.max(1, parseInt(pageParam ?? "1", 10) || 1);
  const { questions, total } = await getQuestions(category.id, page);
  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-6 py-10">
      <div className="space-y-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          All categories
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{category.name}</h1>
          <p className="mt-1 text-muted-foreground">
            {total} {total === 1 ? "question" : "questions"} in this category
          </p>
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-lg font-medium text-muted-foreground">No questions yet</p>
          <p className="text-sm text-muted-foreground/70">
            This category doesn&apos;t have any questions yet.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {questions.map((q) => (
            <QuestionCard
              key={q.id}
              id={q.id}
              questionText={q.question_text}
              answerText={q.answer_text}
              categoryName={category.name}
              askerName={q.asker_name}
              answeredAt={q.answered_at}
            />
          ))}
        </div>
      )}

      <Pagination currentPage={page} totalPages={totalPages} basePath={`/category/${slug}`} />
    </div>
  );
}
