import { NextRequest, NextResponse } from "next/server";
import byteserixLive from "@/data/byteserix-live.json";
import { filterDocumentByAudience } from "@/lib/roadpress/visibility";
import type { CompiledRoadmapDocument } from "@/lib/roadpress/types";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
};

export function GET(request: NextRequest) {
  const doc = filterDocumentByAudience(
    byteserixLive as CompiledRoadmapDocument,
    "public",
  );
  const { searchParams } = request.nextUrl;
  const statusFilter = searchParams.get("status")?.trim().toLowerCase();
  const categoryFilter = searchParams.get("category")?.trim().toLowerCase();
  const phaseFilter = searchParams.get("phase")?.trim().toLowerCase();

  const phases = doc.phases
    .filter((p) => {
      if (statusFilter && p.status !== statusFilter) return false;
      if (phaseFilter && !p.id.toLowerCase().includes(phaseFilter) && !p.index.includes(phaseFilter)) {
        return false;
      }
      if (categoryFilter) {
        const phaseMatches = p.category?.toLowerCase() === categoryFilter;
        const hasItem = p.items.some((i) => i.category?.toLowerCase() === categoryFilter);
        if (!phaseMatches && !hasItem) return false;
      }
      return true;
    })
    .map((p) => {
      if (!categoryFilter || p.category?.toLowerCase() === categoryFilter) {
        return p;
      }
      return {
        ...p,
        items: p.items.filter((i) => i.category?.toLowerCase() === categoryFilter),
      };
    });

  return NextResponse.json(
    {
      schema: doc.schema,
      generatedAt: doc.generatedAt,
      meta: doc.meta,
      stats: doc.stats,
      phases,
    },
    { headers: CORS_HEADERS },
  );
}
