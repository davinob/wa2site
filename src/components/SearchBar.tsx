"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export function SearchBar({
  defaultValue = "",
  size = "default",
}: {
  defaultValue?: string;
  size?: "default" | "large";
}) {
  const [query, setQuery] = useState(defaultValue);
  const router = useRouter();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    }
  }

  const isLarge = size === "large";

  return (
    <form onSubmit={handleSubmit} className="group relative w-full">
      <div className="relative flex items-center">
        <Search
          className={`absolute left-4 text-muted-foreground/60 transition-colors group-focus-within:text-primary ${
            isLarge ? "h-5 w-5" : "h-4 w-4"
          }`}
        />
        <input
          type="search"
          placeholder="Search questions..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={`w-full rounded-full border border-white/20 bg-white shadow-lg transition-all placeholder:text-neutral-400 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:shadow-xl ${
            isLarge
              ? "h-14 pl-12 pr-36 text-base"
              : "h-11 pl-11 pr-28 text-sm"
          }`}
        />
        <button
          type="submit"
          className={`absolute right-1.5 rounded-full bg-primary font-medium text-primary-foreground shadow-sm transition-all hover:brightness-105 hover:shadow-md active:scale-[0.97] ${
            isLarge ? "px-6 py-2.5 text-sm" : "px-4 py-2 text-xs"
          }`}
        >
          Search
        </button>
      </div>
    </form>
  );
}
