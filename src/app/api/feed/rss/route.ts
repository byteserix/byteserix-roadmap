import byteserixLive from "@/data/byteserix-live.json";
import { exportChangelogRss } from "@/lib/roadpress/exporters";
import { filterDocumentByAudience } from "@/lib/roadpress/visibility";
import type { CompiledRoadmapDocument } from "@/lib/roadpress/types";

export const dynamic = "force-dynamic";

export function GET() {
  const doc = filterDocumentByAudience(
    byteserixLive as CompiledRoadmapDocument,
    "public",
  );
  const xml = exportChangelogRss(doc);
  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
