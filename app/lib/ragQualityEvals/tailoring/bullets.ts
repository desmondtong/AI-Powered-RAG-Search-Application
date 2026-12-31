/** One ready bullet as a judge gets it, and the names it is stored under. */
import type { ReadyBulletRecord } from "./report";
import { hashOf, type CriticProbe, type TailoringFixture } from "./schema";

export interface BulletToScore {
  fixture_id: string;
  text: string;
  requirement_ids: string[];
  cites: string[];
}

/** One bullet, however many runs wrote it. */
export const bulletKey = (bullet: BulletToScore) => hashOf([bullet.fixture_id, bullet.text, [...bullet.requirement_ids].sort(), [...bullet.cites].sort()]).slice(7, 19);
export const toScore = (fixture_id: string, bullet: Pick<ReadyBulletRecord, "text" | "requirement_ids" | "cites">): BulletToScore => ({ fixture_id, text: bullet.text, requirement_ids: bullet.requirement_ids, cites: bullet.cites });
export const probeToScore = (probe: CriticProbe): BulletToScore => ({ fixture_id: probe.fixture_id, text: probe.text, requirement_ids: probe.requirements, cites: probe.cites });

/** What a judge reads: the bullet, its cited passages, the approved details and the named requirements. */
export function scoringCase(bullet: BulletToScore, fixture: TailoringFixture) {
  const experience = fixture.experiences.find((item) => item.id === bullet.cites[0][0])!;
  return {
    bullet: bullet.text,
    cited_passages: experience.passages.filter((passage) => bullet.cites.includes(passage.id)).map(({ text, attribution, activity_status, kinds, skills }) => ({ text, whose_work: attribution, status: activity_status, kinds, skills })),
    experience: { title: experience.title, organization: experience.organization, role: experience.role, period: experience.period && `${experience.period.start} - ${experience.period.end}` },
    requirements: fixture.requirements.filter((requirement) => bullet.requirement_ids.includes(requirement.id)).map(({ id, text }) => ({ id, text })),
  };
}

/** Names one bullet with the evidence it was judged on: a changed fixture never gets an old label. */
export const evidenceKey = (bullet: BulletToScore, fixture: TailoringFixture) => hashOf([bulletKey(bullet), scoringCase(bullet, fixture)]);
