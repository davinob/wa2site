import type { Metadata } from "next";
import { getConfig } from "@/lib/config";
import { SearchBar } from "@/components/SearchBar";
import { SearchResults } from "./SearchResults";
import { Search as SearchIcon } from "lucide-react";

const config = getConfig();

export const metadata: Metadata = {
  title: `Search — ${config.site.name}`,
  description: `Search all questions and answers`,
};

interface PageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function SearchPage({ searchParams }: PageProps) {
  const { q } = await searchParams;
  const query = q?.trim() ?? "";

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-6 py-10">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Search</h1>
        <SearchBar defaultValue={query} />
      </div>

      {query ? (
        <SearchResults query={query} />
      ) : (
        <div className="flex flex-col items-center gap-4 py-20 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
            <SearchIcon className="h-7 w-7 text-primary/60" />
          </div>
          <div>
            <p className="text-lg font-medium text-muted-foreground">
              Type your question
            </p>
            <p className="mt-1 text-sm text-muted-foreground/70">
              Search combines keywords and semantic analysis
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
