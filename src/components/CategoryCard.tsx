import Link from "next/link";
import { BookOpen } from "lucide-react";

interface CategoryCardProps {
  name: string;
  slug: string;
  count: number;
}

export function CategoryCard({ name, slug, count }: CategoryCardProps) {
  return (
    <Link href={`/category/${slug}`} className="group block">
      <div className="flex items-center gap-3.5 rounded-xl border border-border/50 bg-card p-4 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md hover:-translate-y-0.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <BookOpen className="h-5 w-5 text-primary" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-tight text-foreground group-hover:text-primary transition-colors truncate">
            {name}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {count} {count === 1 ? "question" : "questions"}
          </p>
        </div>
      </div>
    </Link>
  );
}
