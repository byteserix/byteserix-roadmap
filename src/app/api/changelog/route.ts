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
  const categoryFilter = searchParams.get("category")?.trim().toLowerCase();
  const versionFilter = searchParams.get("version")?.trim().replace(/^v/, "");
  const limitRaw = searchParams.get("limit");
  const limit = limitRaw ? Number.parseInt(limitRaw, 10) : undefined;

  let entries = doc.changelog
    .filter((e) => {
      if (versionFilter && e.version?.replace(/^v/, "") !== versionFilter) {
        return false;
      }
      if (categoryFilter) {
        return e.sections.some((s) => s.category === categoryFilter);
      }
      return true;
    })
    .map((e) => {
      if (!categoryFilter) return e;
      return {
        ...e,
        sections: e.sections.filter((s) => s.category === categoryFilter),
      };
    });

  if (limit && Number.isFinite(limit) && limit > 0) {
    entries = entries.slice(0, limit);
  }

  return NextResponse.json(
    {
      schema: doc.schema,
      generatedAt: doc.generatedAt,
      project: doc.meta.title,
      latestVersion: doc.stats.latestVersion ?? doc.meta.version ?? null,
      count: entries.length,
      entries,
    },
    { headers: CORS_HEADERS },
  );
}
