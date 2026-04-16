import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { supabase } from "@/lib/supabase";

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim();
  if (!query) {
    return NextResponse.json({ error: "Missing query parameter" }, { status: 400 });
  }

  const limit = Math.min(
    parseInt(request.nextUrl.searchParams.get("limit") ?? "20", 10) || 20,
    50
  );

  try {
    const openai = getOpenAI();

    const [embeddingResponse, keywordResult] = await Promise.all([
      openai.embeddings.create({ model: "text-embedding-3-small", input: query }),
      supabase.rpc("keyword_search", { query_text: query, match_count: limit }),
    ]);

    const embedding = embeddingResponse.data[0].embedding;
    const embeddingStr = `[${embedding.join(",")}]`;

    const { data: semanticData, error: semanticError } = await supabase.rpc(
      "semantic_search",
      { query_embedding: embeddingStr, match_count: limit }
    );

    if (semanticError) console.error("Semantic search error:", semanticError);

    const keywordData = keywordResult.data ?? [];
    const semanticResults = semanticData ?? [];

    const merged = new Map<string, Record<string, unknown>>();
    const K = 60;

    semanticResults.forEach((r: Record<string, unknown>, i: number) => {
      merged.set(r.id as string, { ...r, rrf: 1.0 / (K + i + 1) });
    });

    keywordData.forEach((r: Record<string, unknown>, i: number) => {
      const existing = merged.get(r.id as string);
      if (existing) {
        (existing as Record<string, number>).rrf += 1.0 / (K + i + 1);
      } else {
        merged.set(r.id as string, { ...r, rrf: 1.0 / (K + i + 1) });
      }
    });

    const results = [...merged.values()]
      .sort((a, b) => (b.rrf as number) - (a.rrf as number))
      .slice(0, limit)
      .map(({ rrf: _, ...rest }) => rest);

    return NextResponse.json({ results, query });
  } catch (err) {
    console.error("Search error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
