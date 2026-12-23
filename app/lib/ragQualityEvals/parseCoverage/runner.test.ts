import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { EXPERIENCE_STRUCTURED_SCHEMA_VERSION, type StructuredGenerationModelClient } from "../../experience/structuredGeneration";
import { buildMinimalDocx } from "../../experience/docxWriter";
import { loadParseCoverageFixtures } from "./fixtures";
import { parseCoverageMetricTable, privateCases, runParseCoverage, syntheticCases, writeParseCoverageRuns, type ParseCoverageDependencies } from "./runner";

const GIT = { commit: "0123456789abcdef0123456789abcdef01234567", dirty: false };

/** Reads the source blocks out of the parse prompt, as the real model would see them. */
function promptBlocks(contents: string): Array<{ block_id: string; text: string }> {
  const payload = contents.split("BEGIN_SOURCE_PAYLOAD_JSON")[1].split("END_SOURCE_PAYLOAD_JSON")[0];
  return JSON.parse(payload).source_blocks;
}

/** A scripted parse model that cites every block as evidence except the last one, which it skips. */
function scriptedClient(calls: { count: number }): StructuredGenerationModelClient {
  return {
    models: {
      generateContent: async (request) => {
        calls.count += 1;
        if (request.contents.includes("BEGIN_GAP_CHECK_PAYLOAD_JSON")) {
          // The gap check keeps the skipped block unassigned.
          return { text: JSON.stringify({ additions: [], block_dispositions: [] }), candidates: [{ finishReason: "STOP" }], modelVersion: "scripted-model-001" } as never;
        }
        const blocks = promptBlocks(request.contents);
        const cited = blocks.slice(0, -1);
        const proposal = {
          schema_version: EXPERIENCE_STRUCTURED_SCHEMA_VERSION,
          experiences: [
            {
              type: "project",
              title: { value: "Scripted", source_refs: [{ block_id: cited[0].block_id, quote: cited[0].text }] },
              evidence_items: cited.slice(1).map((block) => ({
                kind: "contribution",
                summary: "Scripted evidence.",
                source_refs: [{ block_id: block.block_id, quote: block.text }],
                attribution: "unspecified",
                activity_status: "unspecified",
              })),
            },
          ],
          warnings: [],
        };
        return { text: JSON.stringify(proposal), candidates: [{ finishReason: "STOP" }], modelVersion: "scripted-model-001" } as never;
      },
    },
  };
}

function dependencies(calls: { count: number }): ParseCoverageDependencies {
  return {
    client: scriptedClient(calls),
    now: () => Date.UTC(2026, 11, 1, 9, 5),
    git: GIT,
    configuration: { model: "scripted-model", thinking_budget: null, prompt_version: "scripted", gap_check: null },
  };
}

function withoutSupabase<T>(work: () => Promise<T>) {
  const saved = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.SUPABASE_SERVICE_ROLE_KEY };
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  return work().finally(() => {
    if (saved.url !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = saved.url;
    if (saved.key !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = saved.key;
  });
}

describe("parse coverage evaluation runner", () => {
  it("parses every synthetic fixture in memory with model calls only, and scores the skipped last block as missed", async () => {
    const calls = { count: 0 };
    const { report, raw } = await withoutSupabase(() => runParseCoverage(syntheticCases(), dependencies(calls), { private: false, decisionRun: false }));
    assert.equal(report.status, "pass", JSON.stringify(report.cases.filter((entry) => entry.error)));
    // One parse call and one gap-check call per fixture, because each leaves its last block unassigned.
    assert.equal(calls.count, loadParseCoverageFixtures().length * 2);
    for (const entry of report.cases) {
      const lastPosition = entry.blocks.length;
      assert.ok(entry.missed_positions.includes(lastPosition), `${entry.case_id} misses its skipped last block`);
      assert.equal(entry.predates_dispositions, false);
      assert.deepEqual(entry.gap_check, { attempted: true, status: "completed", resolved: 0 });
    }
    assert.equal(report.aggregate.missed_content, report.cases.length);
    assert.deepEqual(report.provenance.models, [{ configured: "scripted-model", reported: ["scripted-model-001"], calls: calls.count }]);
    assert.equal(raw.length, report.cases.length);
    assert.ok(raw.every((entry) => entry.model_calls.length === 2 && entry.draft_json));
    assert.equal(parseCoverageMetricTable(report).evaluation, "parse-coverage");
  });

  it("keeps private runs free of block text and writes them only where it is told to", async () => {
    const source = mkdtempSync(join(tmpdir(), "parse-coverage-private-"));
    const output = mkdtempSync(join(tmpdir(), "parse-coverage-out-"));
    try {
      const secret = "Confidential paragraph that must never appear in a summary";
      writeFileSync(join(source, "mine.docx"), buildMinimalDocx(["Heading", "Organization: Example", secret, "Closing paragraph."]));
      writeFileSync(join(source, "labels.json"), JSON.stringify({ "mine.docx": { structural: [1], metadata: [2] } }));
      const cases = privateCases(source);
      assert.deepEqual(cases.map((entry) => entry.case_id), ["private-01"]);

      const calls = { count: 0 };
      const run = await withoutSupabase(() => runParseCoverage(cases, dependencies(calls), { private: true, decisionRun: false }));
      assert.equal(run.report.private, true);
      assert.deepEqual(run.report.cases[0].blocks.map((block) => block.role), ["structural", "metadata", "content", "content"]);
      const directory = writeParseCoverageRuns([run], { root: output, label: "private-check" });
      assert.ok(directory.startsWith(output));
      for (const name of ["report.json", "report.md"]) {
        assert.ok(!readFileSync(join(directory, name), "utf8").includes(secret), `${name} carries no block text`);
      }
      assert.deepEqual(readdirSync(directory).sort(), ["raw", "report.json", "report.md"]);
    } finally {
      rmSync(source, { recursive: true, force: true });
      rmSync(output, { recursive: true, force: true });
    }
  });
});
