import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { EXAMPLE_PARAGRAPHS, EXAMPLE_QUOTES, RUNNING_SENTENCE } from "./example";
import { buildExplainerExample } from "./examplePipeline";
import { splitText } from "./model/chunking";
import { EXPLAINER_NUMBERS } from "./numbers";
import type { ExplainerSnapshot } from "./snapshotTypes";

const snapshot = JSON.parse(readFileSync(path.join(process.cwd(), "app", "lib", "pipelineExplainer", "snapshot.json"), "utf8")) as ExplainerSnapshot;

describe("explainer snapshot", () => {
  it("has the current version", () => {
    assert.equal(snapshot.version, "pipeline-explainer-snapshot-v1");
  });

  it("matches a fresh run of the real extraction, quote resolution and planners (regenerate with npm run explainer:snapshot -- --example-only)", () => {
    assert.deepEqual(snapshot.example, buildExplainerExample());
  });

  it("keeps the example's blocks word for word", () => {
    assert.deepEqual(snapshot.example.blocks.map((block) => block.text), EXAMPLE_PARAGRAPHS);
  });

  it("follows the running sentence into exactly one child chunk", () => {
    const running = snapshot.example.children.filter((child) => child.running);
    assert.equal(running.length, 1);
    assert.equal(running[0].child_text, RUNNING_SENTENCE);
    assert.ok(running[0].embedding_text.endsWith(`\n\n${RUNNING_SENTENCE}`));
    assert.ok(running[0].headers.length > 0);
  });

  it("shows each quote resolution outcome once, with span text taken from the block", () => {
    assert.deepEqual(snapshot.example.quote_resolutions.map((entry) => entry.resolution), ["exact", "normalized", "whole-block-fallback"]);
    for (const entry of snapshot.example.quote_resolutions) {
      const block = snapshot.example.blocks.find((candidate) => candidate.block_id === entry.block_id)!;
      assert.equal(entry.text, block.text.slice(entry.start, entry.end));
    }
    assert.equal(snapshot.example.quote_resolutions.length, EXAMPLE_QUOTES.length);
  });

  it("splits the long block exactly as the figure's chunking model does at the default target", () => {
    const children = snapshot.example.children;
    const byBlock = new Map<string, typeof children>();
    for (const child of children) byBlock.set(child.block_id, [...(byBlock.get(child.block_id) ?? []), child]);
    const split = [...byBlock.entries()].find(([, parts]) => parts.length > 1);
    assert.ok(split, "the example needs one block long enough to be split");
    const [blockId, parts] = split;
    const block = snapshot.example.blocks.find((candidate) => candidate.block_id === blockId)!;
    const model = splitText(block.text, EXPLAINER_NUMBERS.childTargetCharacters, EXPLAINER_NUMBERS.childMaxCharacters);
    assert.deepEqual(model.map((part) => [part.start, part.end]), parts.map((part) => [part.start, part.end]));
  });

  it("records provenance and full-dimensional neighbours when the embedding part exists", (t) => {
    if (!snapshot.embedding) {
      t.skip("embedding snapshot not generated yet (needs GEMINI_API_KEY)");
      return;
    }
    const { provenance, points, queries } = snapshot.embedding;
    assert.equal(provenance.dimensions, EXPLAINER_NUMBERS.embeddingDimensions);
    assert.equal(provenance.document_task_type, EXPLAINER_NUMBERS.documentTaskType);
    assert.equal(provenance.projection, "pca-2");
    assert.match(provenance.generated_at, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(provenance.point_count, points.length);
    const ids = new Set(points.map((point) => point.id));
    for (const query of queries) for (const neighbour of query.neighbours) assert.ok(ids.has(neighbour.id));
    const runningId = points.find((point) => point.running)?.id;
    assert.ok(runningId);
    assert.ok(queries.find((query) => query.id === "running")!.neighbours.some((neighbour) => neighbour.id === runningId));
  });

  it("stays small enough to ship with the page", () => {
    assert.ok(Buffer.byteLength(JSON.stringify(snapshot)) < 100_000);
  });
});
