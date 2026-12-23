import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

// The drift check compares the page with the pipeline's defaults, so overrides must not leak in from the shell.
const OVERRIDES = [
  "JD_FIT_SEARCH_DEPTH",
  "JD_FIT_MATCHES_PER_REQUIREMENT",
  "JD_FIT_EXPERIENCES_PER_REQUIREMENT",
  "JD_FIT_REQUIREMENTS_PER_BATCH",
  "JD_FIT_CONTEXT_CHARACTERS",
  "JD_FIT_MAX_REQUIREMENTS",
  "JD_FIT_INVESTIGATOR",
  "JD_FIT_MAX_INVESTIGATIONS",
  "JD_FIT_INVESTIGATION_TURNS",
  "EXPERIENCE_PARENT_MAX_UTF16_UNITS",
  "EXPERIENCE_CHILD_TARGET_UTF16_UNITS",
  "EXPERIENCE_CHILD_MAX_UTF16_UNITS",
];
for (const name of OVERRIDES) delete process.env[name];

/* eslint-disable @typescript-eslint/no-require-imports -- loaded after the environment is cleared */
const jdFit = require("../jdFit/config") as typeof import("../jdFit/config");
const jdFitContracts = require("../jdFit/contracts") as typeof import("../jdFit/contracts");
const planning = require("../experience/parentPlanning") as typeof import("../experience/parentPlanning");
const gemini = require("../gemini") as typeof import("../gemini");
const { ACTS } = require("./content") as typeof import("./content");
const { EXPLAINER_NUMBERS } = require("./numbers") as typeof import("./numbers");
/* eslint-enable @typescript-eslint/no-require-imports */

const MIGRATION = path.join(process.cwd(), "supabase", "migrations", "20261202090000_approved_experience_hybrid_search.sql");

/** The RRF constants used in the fused score expression of the hybrid search function. */
function migrationRrfConstants() {
  const sql = readFileSync(MIGRATION, "utf8");
  const fused = sql.split("\n").find((line) => /AS fused_score/.test(line));
  assert.ok(fused, "the hybrid search migration no longer has a fused_score expression; update the explainer deliberately");
  const constants = [...fused.matchAll(/1\.0\s*\/\s*\(\s*(\d+)\s*\+/g)].map((match) => Number(match[1]));
  assert.ok(constants.length >= 2, "expected one RRF term per side in fused_score");
  return constants;
}

describe("explainer numbers match the pipeline", () => {
  const expected: Array<[keyof typeof EXPLAINER_NUMBERS, unknown, string]> = [
    ["searchDepth", jdFit.JD_FIT_SEARCH_DEPTH, "JD_FIT_SEARCH_DEPTH"],
    ["hitsPerRequirement", jdFit.JD_FIT_MATCHES_PER_REQUIREMENT, "JD_FIT_MATCHES_PER_REQUIREMENT"],
    ["experiencesPerRequirement", jdFit.JD_FIT_EXPERIENCES_PER_REQUIREMENT, "JD_FIT_EXPERIENCES_PER_REQUIREMENT"],
    ["requirementsPerBatch", jdFit.JD_FIT_REQUIREMENTS_PER_BATCH, "JD_FIT_REQUIREMENTS_PER_BATCH"],
    ["batchConcurrency", jdFit.JD_FIT_BATCH_CONCURRENCY, "JD_FIT_BATCH_CONCURRENCY"],
    ["retrievalConcurrency", jdFit.JD_FIT_RETRIEVAL_CONCURRENCY, "JD_FIT_RETRIEVAL_CONCURRENCY"],
    ["contextCharacters", jdFit.JD_FIT_CONTEXT_CHARACTERS, "JD_FIT_CONTEXT_CHARACTERS"],
    ["maxRequirements", jdFit.JD_FIT_MAX_REQUIREMENTS, "JD_FIT_MAX_REQUIREMENTS"],
    ["maxInvestigations", jdFit.JD_FIT_MAX_INVESTIGATIONS, "JD_FIT_MAX_INVESTIGATIONS"],
    ["investigationTurns", jdFit.JD_FIT_INVESTIGATION_TURNS, "JD_FIT_INVESTIGATION_TURNS"],
    ["maxKeyTerms", jdFitContracts.JD_FIT_MAX_KEY_TERMS, "JD_FIT_MAX_KEY_TERMS"],
    ["parentMaxCharacters", planning.EXPERIENCE_PARENT_MAX_UTF16_UNITS, "EXPERIENCE_PARENT_MAX_UTF16_UNITS"],
    ["childTargetCharacters", planning.EXPERIENCE_CHILD_TARGET_UTF16_UNITS, "EXPERIENCE_CHILD_TARGET_UTF16_UNITS"],
    ["childMaxCharacters", planning.EXPERIENCE_CHILD_MAX_UTF16_UNITS, "EXPERIENCE_CHILD_MAX_UTF16_UNITS"],
    ["documentTaskType", planning.EXPERIENCE_EMBEDDING_TASK_TYPE, "EXPERIENCE_EMBEDDING_TASK_TYPE"],
    ["embeddingDimensions", gemini.EMBEDDING_DIMENSIONS, "EMBEDDING_DIMENSIONS"],
  ];

  for (const [key, actual, source] of expected) {
    it(`${key} equals ${source}`, () => {
      assert.equal(EXPLAINER_NUMBERS[key], actual, `explainer value "${key}" is stale: ${source} is ${String(actual)}`);
    });
  }

  it("describes the investigation exactly when it is on by default", () => {
    const described = ACTS.some((act) => act.sections.some((section) => section.id === "investigate"));
    assert.equal(described, jdFit.JD_FIT_INVESTIGATOR_ENABLED);
  });

  it("rrfK equals the constant in the hybrid search migration", () => {
    for (const constant of migrationRrfConstants()) {
      assert.equal(EXPLAINER_NUMBERS.rrfK, constant, `explainer value "rrfK" is stale: the migration uses ${constant}`);
    }
  });

  it("the search depth is also the depth the SQL function defaults to", () => {
    const sql = readFileSync(MIGRATION, "utf8");
    assert.match(sql, new RegExp(`candidate_depth integer DEFAULT ${EXPLAINER_NUMBERS.searchDepth}\\b`));
  });
});
