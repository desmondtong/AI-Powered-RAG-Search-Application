import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { CHECK_NAMES } from "./checks";
import * as config from "./config";
import { TailorResponseSchema, parseTailorRequest } from "./contracts";

const folder = join(process.cwd(), "app/lib/resumeTailor");
const readme = readFileSync(join(folder, "README.md"), "utf8");
const example = (name: string) => JSON.parse(new RegExp(`<!-- example:${name} -->\\s*\`\`\`json\\n([\\s\\S]*?)\\n\`\`\``).exec(readme)![1]) as unknown;
const number = (value: number) => value.toLocaleString("en-US");

describe("resume tailor documentation", () => {
  it("has examples that the contracts accept", () => {
    parseTailorRequest(example("request"));
    const response = TailorResponseSchema.parse(example("response"));
    assert.equal(response.diagnostics.versions.writer, config.RESUME_TAILOR_WRITER_PROMPT_VERSION);
    assert.equal(response.diagnostics.versions.checks, config.RESUME_TAILOR_CHECKS_VERSION);
    assert.equal(response.diagnostics.versions.critic, config.RESUME_TAILOR_CRITIC_PROMPT_VERSION);
  });

  it("lists every setting with its default, every limit and every check", () => {
    const settings = config.resumeTailorSettings({});
    const rows: Record<string, string> = {
      RESUME_TAILOR: config.RESUME_TAILOR_DEFAULT,
      RESUME_TAILOR_MODEL: "`JD_FIT_MODEL`",
      RESUME_TAILOR_CRITIC_MODEL: "the writer's model",
      RESUME_TAILOR_REVISIONS: String(settings.revisions),
      RESUME_TAILOR_DEADLINE_MS: String(settings.deadlineMs),
    };
    for (const [name, value] of Object.entries(rows)) assert.match(readme, new RegExp(`\\| \`${name}\` \\|[^|]*\\| ${value} \\|`), name);
    for (const text of [
      `Fixed: ${config.RESUME_TAILOR_MAX_BULLETS} bullets, ${config.RESUME_TAILOR_MAX_CALLS} model calls per run`,
      `${number(config.RESUME_TAILOR_MAX_OUTPUT_TOKENS)} output tokens`,
      `${number(config.RESUME_TAILOR_EVIDENCE_CHARACTERS)} characters of evidence`,
      `${config.RESUME_TAILOR_CALL_MS / 1_000} s per call`,
      `At most ${config.RESUME_TAILOR_MAX_REQUIREMENTS} requirements and ${config.RESUME_TAILOR_MAX_REQUEST_BYTES / 1_024} KB`,
      `longer than ${config.RESUME_TAILOR_MAX_BULLET_CHARACTERS} characters`,
      `at most ${config.RESUME_TAILOR_CONCURRENCY} at a time`,
      ...CHECK_NAMES.map((name) => `| \`${name}\` |`),
    ]) assert.ok(readme.includes(text), text);
  });

  it("names nothing that writes data", () => {
    const writers = /\b(insert|upsert|update|delete|remove|upload)\(|\.rpc\(|saveInterviewNotesSource|persistExperience\w+|storeExperienceSourceFile|indexExperienceRevision/;
    for (const file of readdirSync(folder).filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))) assert.doesNotMatch(readFileSync(join(folder, file), "utf8"), writers, file);
  });
});
