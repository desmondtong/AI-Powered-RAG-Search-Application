import snapshotJson from "@/app/lib/pipelineExplainer/snapshot.json";
import type { ExplainerSnapshot } from "@/app/lib/pipelineExplainer/snapshotTypes";

/** The committed snapshot, typed. Bundled with the page; never fetched. */
export const SNAPSHOT = snapshotJson as unknown as ExplainerSnapshot;
export const EXAMPLE = SNAPSHOT.example;

/** 1-based display tag for a block ID such as "block-0003" → "b3". */
export function blockTag(blockId: string) {
  return `b${Number(blockId.replace(/\D/g, ""))}`;
}
