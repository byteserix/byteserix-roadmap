import type { Metadata } from "next";
import { RoadmapStudio } from "@/components/studio/RoadmapStudio";

export const metadata: Metadata = {
  title: "Studio",
  description:
    "Compile Obsidian Markdown roadmaps and changelogs locally in your browser into standalone HTML, roadpress/v1 JSON, RSS 2.0 XML, and GitHub Release Markdown.",
};

export default function StudioPage() {
  return <RoadmapStudio />;
}
