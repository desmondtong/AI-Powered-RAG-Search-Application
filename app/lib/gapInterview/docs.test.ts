import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { EXPERIENCE_GAP_CHECK_PROMPT_VERSION, EXPERIENCE_STRUCTURED_PROMPT_VERSION } from "../experience/structuredGeneration";
import { JD_FIT_INVESTIGATION_PROMPT_VERSION, JD_FIT_REPORT_PROMPT_VERSION, JD_FIT_REQUIREMENT_PROMPT_VERSION } from "../jdFit/config";
import { demoQuotaLimits } from "../workspace";
import * as config from "./config";
import { parseAnswerRequest, parseNotesRequest, parseStartRequest } from "./contracts";

const read = (file: string) => readFileSync(join(process.cwd(), "app/lib/gapInterview", file), "utf8");
const readme = read("README.md");
const example = (name: string) => JSON.parse(new RegExp(`<!-- example:${name} -->\\s*\`\`\`json\\n([\\s\\S]*?)\\n\`\`\``).exec(readme)![1]) as unknown;

describe("interviewer documentation", () => {
  it("lists every setting with its default", () => {
    const owner = config.gapInterviewLimits(false, {});
    const rows: Record<string, string> = {
      GAP_INTERVIEWER: config.gapInterviewsEnabled({}) ? "on" : "off",
      GAP_INTERVIEW_MAX_REQUIREMENTS: String(owner.requirements),
      GAP_INTERVIEW_QUESTIONS_PER_REQUIREMENT: String(owner.questionsPerRequirement),
      GAP_INTERVIEW_MAX_QUESTIONS: `${owner.questions}, demo ${config.gapInterviewLimits(true, {}).questions}`,
      GAP_INTERVIEW_EXPIRY_DAYS: String(config.gapInterviewTtlSeconds({}) / 86_400),
      DEMO_INTERVIEW_LIMIT: String(demoQuotaLimits({}).interview),
    };
    for (const [name, value] of Object.entries(rows)) assert.match(readme, new RegExp(`\\| \`${name}\`[^|]*\\| ${value} \\|`), name);
    const inCode = new Set(read("config.ts").match(/(?<=")GAP_INTERVIEW[A-Z_]+(?=")|(?<=env\.)GAP_INTERVIEWER/g));
    assert.deepEqual([...inCode].filter((name) => !(name in rows)), []);
  });

  it("states the fixed limits and the prompt version", () => {
    const seconds = (ms: number) => `${ms / 1_000} s`;
    for (const text of [
      config.GAP_INTERVIEW_PROMPT_VERSION,
      `answers of ${config.GAP_INTERVIEW_MAX_ANSWER_CHARACTERS.toLocaleString("en-US")} characters`,
      `prompts of ${config.GAP_INTERVIEW_PROMPT_CHARACTERS.toLocaleString("en-US")}`,
      `${config.GAP_INTERVIEW_MAX_OUTPUT_TOKENS.toLocaleString("en-US")} output tokens`,
      `${seconds(config.GAP_INTERVIEW_CALL_MS)} per model attempt, ${seconds(config.GAP_INTERVIEW_MODEL_MS)} for all of them, ${seconds(config.GAP_INTERVIEW_TURN_MS)} per turn`,
    ]) assert.ok(readme.includes(text), text);
    assert.ok(config.GAP_INTERVIEW_SEARCH_MS + config.GAP_INTERVIEW_MODEL_MS < config.GAP_INTERVIEW_TURN_MS);
    assert.ok(config.GAP_INTERVIEW_TURN_MS < config.GAP_INTERVIEW_LEASE_SECONDS * 1_000);
  });

  it("leaves the other features' prompts at the versions its evaluation ran with", () => {
    assert.deepEqual(
      [JD_FIT_REQUIREMENT_PROMPT_VERSION, JD_FIT_REPORT_PROMPT_VERSION, JD_FIT_INVESTIGATION_PROMPT_VERSION, EXPERIENCE_STRUCTURED_PROMPT_VERSION, EXPERIENCE_GAP_CHECK_PROMPT_VERSION],
      ["jd-fit-requirements-v3", "jd-fit-report-v3", "jd-fit-investigation-v2", "experience-structured-extraction-v5", "experience-gap-check-v1"],
    );
  });

  it("has examples that the routes accept, and every error code", () => {
    parseStartRequest(example("start"), config.gapInterviewLimits(false, {}));
    parseAnswerRequest(example("answer"));
    parseNotesRequest(example("notes"));
    const codes = /export type InterviewErrorCode =([^;]+);/.exec(read("contracts.ts"))![1].match(/[a-z-]+(?=")/g)!;
    for (const code of codes) assert.ok(readme.includes(`| \`${code}\` |`), code);
  });
});
