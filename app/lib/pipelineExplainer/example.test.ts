import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveRevisionSourceReferences } from "../experience/contracts";
import { EXAMPLE_INJECTED_LINE, EXAMPLE_JD_LINES, EXAMPLE_REQUIREMENTS, RUNNING_SENTENCE } from "./example";
import { exampleApprovedRevision, exampleExtractionSnapshot } from "./examplePipeline";

describe("running example", () => {
  it("resolves every reference of the approved revision to exact block text", () => {
    const references = resolveRevisionSourceReferences(exampleExtractionSnapshot(), exampleApprovedRevision());
    assert.ok(references.length > 0);
    const blocks = new Map(exampleExtractionSnapshot().blocks.map((block) => [block.block_id, block.text]));
    for (const reference of references) {
      for (const span of reference.source_refs) {
        assert.equal(span.text, blocks.get(span.block_id)!.slice(span.start, span.end), reference.field_path);
      }
    }
  });

  it("contains the running sentence as one block", () => {
    assert.ok(exampleExtractionSnapshot().blocks.some((block) => block.text === RUNNING_SENTENCE));
  });

  it("types every JD line except the title and the injected instruction, with key terms the JD contains", () => {
    const jd = EXAMPLE_JD_LINES.join("\n");
    assert.deepEqual(EXAMPLE_REQUIREMENTS.map((requirement) => requirement.line), [1, 2, 3, 4]);
    assert.ok(!EXAMPLE_REQUIREMENTS.some((requirement) => requirement.line === EXAMPLE_INJECTED_LINE));
    for (const requirement of EXAMPLE_REQUIREMENTS) {
      assert.ok(requirement.key_terms.length <= 5);
      for (const term of requirement.key_terms) assert.ok(jd.includes(term), `${requirement.id}: ${term}`);
      assert.equal(Boolean(requirement.years), requirement.category === "years-of-experience");
    }
  });
});
