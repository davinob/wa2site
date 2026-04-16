import Image from "next/image";
import { supabase } from "@/lib/supabase";
import { getConfig } from "@/lib/config";
import { SearchBar } from "@/components/SearchBar";
import { CategoryCard } from "@/components/CategoryCard";
import { QuestionCard } from "@/components/QuestionCard";
import { MessageCircle, BookOpen } from "lucide-react";

export const revalidate = 3600;

const config = getConfig();

async function getCategories() {
  const { data } = await supabase
    .from("categories")
    .select("id, name, slug, display_order")
    .order("display_order");
  return data ?? [];
}

async function getCategoryCounts() {
  const { data: categories } = await supabase.from("categories").select("id");
  const counts: Record<string, number> = {};
  if (categories) {
    await Promise.all(
      categories.map(async (cat) => {
        const { count } = await supabase
          .from("questions")
          .select("id", { count: "exact", head: true })
          .eq("category_id", cat.id)
          .eq("hidden", false);
        counts[cat.id] = count ?? 0;
      })
    );
  }
  return counts;
}

async function getRecentQuestions() {
  const { data } = await supabase
    .from("questions")
    .select("id, question_text, answer_text, asker_name, answered_at, category_id")
    .eq("hidden", false)
    .order("answered_at", { ascending: false })
    .limit(6);
  return data ?? [];
}

async function getTotalCount() {
  const { count } = await supabase
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("hidden", false);
  return count ?? 0;
}

export default async function HomePage() {
  const [categories, counts, recentQuestions, totalCount] = await Promise.all([
    getCategories(),
    getCategoryCounts(),
    getRecentQuestions(),
    getTotalCount(),
  ]);

  const categoryMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/90 via-primary to-primary/80">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-white/10 via-transparent to-transparent" />
        <div className="relative mx-auto max-w-6xl px-6 pb-14 pt-16 sm:pb-20 sm:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            {config.site.experts.length > 0 && (
              <div className="mb-6 flex items-center justify-center gap-3">
                {config.site.experts.map((expert, i) =>
                  expert.photo ? (
                    <Image
                      key={i}
                      src={expert.photo}
                      alt={expert.name}
                      width={96}
                      height={96}
                      className="rounded-full border-4 border-white/20 shadow-xl"
                      priority
                    />
                  ) : null
                )}
              </div>
            )}
            <h1 className="text-3xl font-bold text-white sm:text-4xl">
              {config.site.name}
            </h1>
            <p className="mt-3 text-lg text-white/90">
              Q&A with{" "}
              <strong className="font-semibold text-white">
                {config.site.experts.map((e) => e.name).join(" & ")}
              </strong>
            </p>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/70">
              {config.site.experts[0]?.bio}
            </p>

            <div className="mx-auto mt-10 max-w-2xl">
              <SearchBar size="large" />
            </div>

            {totalCount > 0 && (
              <p className="mt-4 text-sm text-white/50">
                {totalCount.toLocaleString()} questions &middot;{" "}
                {categories.length} categories
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-6 py-12">
        {(categories.length > 0 || totalCount > 0) && (
          <section className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3 rounded-2xl border border-border/50 bg-card p-5 shadow-sm">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <MessageCircle className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">
                  {totalCount.toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground">Questions</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-border/50 bg-card p-5 shadow-sm">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">
                  {categories.length}
                </p>
                <p className="text-xs text-muted-foreground">Categories</p>
              </div>
            </div>
          </section>
        )}

        {categories.length > 0 && (
          <section className="space-y-6">
            <div className="flex items-center gap-4">
              <h2 className="text-lg font-semibold">Categories</h2>
              <div className="h-px flex-1 bg-border/50" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {categories.map((cat) => (
                <CategoryCard
                  key={cat.id}
                  name={cat.name}
                  slug={cat.slug}
                  count={counts[cat.id] || 0}
                />
              ))}
            </div>
          </section>
        )}

        {recentQuestions.length > 0 && (
          <section className="space-y-6">
            <div className="flex items-center gap-4">
              <h2 className="text-lg font-semibold">Recent Questions</h2>
              <div className="h-px flex-1 bg-border/50" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recentQuestions.map((q) => (
                <QuestionCard
                  key={q.id}
                  id={q.id}
                  questionText={q.question_text}
                  answerText={q.answer_text}
                  categoryName={q.category_id ? categoryMap[q.category_id] : null}
                  askerName={q.asker_name}
                  answeredAt={q.answered_at}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
