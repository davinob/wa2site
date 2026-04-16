"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

interface BackLinkProps {
  categorySlug?: string;
  categoryName?: string;
}

export function BackLink({ categorySlug, categoryName }: BackLinkProps) {
  const router = useRouter();
  const canGoBack = typeof window !== "undefined" && window.history.length > 1;

  if (canGoBack) {
    return (
      <button
        type="button"
        onClick={() => router.back()}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>
    );
  }

  return (
    <Link
      href={categorySlug ? `/category/${categorySlug}` : "/"}
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-primary"
    >
      <ArrowLeft className="h-4 w-4" />
      {categoryName ?? "Home"}
    </Link>
  );
}
