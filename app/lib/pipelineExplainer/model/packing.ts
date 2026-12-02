/**
 * Context packing as `context.ts` does it: each requirement keeps its best experiences, and experiences are packed
 * round-robin by rank across requirements, so every requirement gets its best experience before any gets a second.
 * An experience already packed is shared, not sent twice. One that does not fit whole falls back to the passages
 * search matched and is marked partial; one where even those do not fit is skipped.
 */
export interface PackItem {
  id: string;
  chars: number;
  matchedChars: number;
}

export interface PackPlacement {
  experience: string;
  requirement: string;
  round: number;
  mode: "whole" | "partial" | "shared" | "skipped";
  chars: number;
}

export interface PackResult {
  placements: PackPlacement[];
  used: number;
  budget: number;
}

export function packContext(
  experiences: readonly PackItem[],
  rankings: ReadonlyArray<{ requirement: string; experiences: readonly string[] }>,
  budget: number,
  perRequirement: number,
): PackResult {
  const byId = new Map(experiences.map((experience) => [experience.id, experience]));
  const packed = new Map<string, "whole" | "partial">();
  const placements: PackPlacement[] = [];
  let used = 0;
  const rounds = Math.min(perRequirement, Math.max(0, ...rankings.map((ranking) => ranking.experiences.length)));
  for (let round = 0; round < rounds; round += 1) {
    for (const ranking of rankings) {
      const id = ranking.experiences[round];
      if (!id) continue;
      const experience = byId.get(id);
      if (!experience) throw new Error(`Unknown experience ${id}`);
      if (packed.has(id)) {
        placements.push({ experience: id, requirement: ranking.requirement, round: round + 1, mode: "shared", chars: 0 });
        continue;
      }
      if (used + experience.chars <= budget) {
        used += experience.chars;
        packed.set(id, "whole");
        placements.push({ experience: id, requirement: ranking.requirement, round: round + 1, mode: "whole", chars: experience.chars });
      } else if (used + experience.matchedChars <= budget) {
        used += experience.matchedChars;
        packed.set(id, "partial");
        placements.push({ experience: id, requirement: ranking.requirement, round: round + 1, mode: "partial", chars: experience.matchedChars });
      } else {
        placements.push({ experience: id, requirement: ranking.requirement, round: round + 1, mode: "skipped", chars: 0 });
      }
    }
  }
  return { placements, used, budget };
}
