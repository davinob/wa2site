"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  basePath: string;
  searchParams?: Record<string, string>;
}

export function Pagination({
  currentPage,
  totalPages,
  basePath,
  searchParams = {},
}: PaginationProps) {
  if (totalPages <= 1) return null;

  function buildUrl(page: number): string {
    const params = new URLSearchParams(searchParams);
    params.set("page", String(page));
    return `${basePath}?${params.toString()}`;
  }

  const pages: number[] = [];
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  for (let i = start; i <= end; i++) pages.push(i);

  const baseClass =
    "flex h-9 min-w-9 items-center justify-center rounded-xl text-sm font-medium transition-all";
  const ghostClass = `${baseClass} text-muted-foreground hover:bg-muted hover:text-foreground`;
  const activeClass = `${baseClass} bg-primary text-primary-foreground shadow-sm`;

  return (
    <nav className="flex items-center justify-center gap-1.5 pt-8" aria-label="Pagination">
      {currentPage > 1 && (
        <Link href={buildUrl(currentPage - 1)} aria-label="Previous page" className={ghostClass}>
          <ChevronLeft className="h-4 w-4" />
        </Link>
      )}

      {start > 1 && (
        <>
          <Link href={buildUrl(1)} className={`${ghostClass} px-3`}>1</Link>
          {start > 2 && <span className="px-1.5 text-sm text-muted-foreground/50">...</span>}
        </>
      )}

      {pages.map((page) =>
        page === currentPage ? (
          <span key={page} className={`${activeClass} px-3`}>{page}</span>
        ) : (
          <Link key={page} href={buildUrl(page)} className={`${ghostClass} px-3`}>{page}</Link>
        )
      )}

      {end < totalPages && (
        <>
          {end < totalPages - 1 && <span className="px-1.5 text-sm text-muted-foreground/50">...</span>}
          <Link href={buildUrl(totalPages)} className={`${ghostClass} px-3`}>{totalPages}</Link>
        </>
      )}

      {currentPage < totalPages && (
        <Link href={buildUrl(currentPage + 1)} aria-label="Next page" className={ghostClass}>
          <ChevronRight className="h-4 w-4" />
        </Link>
      )}
    </nav>
  );
}
