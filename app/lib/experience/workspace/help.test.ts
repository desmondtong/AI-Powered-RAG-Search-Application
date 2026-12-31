import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RESUME_TAILOR_DEFAULT } from "../../resumeTailor/config";
import { HOW_IT_WORKS, STAGE_NAMES } from "./copy";
import { HELP_SECTIONS, interviewHelp, tailoringHelp, type HelpBlock } from "./help";

function sentenceCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/(?<=[.!?])\s+(?=[A-Z])/).length;
}

function allText(blocks: readonly HelpBlock[]): string {
  return blocks
    .map((block) =>
      block.kind === "paragraph"
        ? block.text
        : block.kind === "steps"
          ? block.items.join(" ")
          : block.kind === "link"
            ? `${block.text} ${block.href}`
            : block.items.map((item) => `${item.term} ${item.description}`).join(" "),
    )
    .join(" ");
}

const section = (id: string) => {
  const found = HELP_SECTIONS.find((candidate) => candidate.id === id);
  assert.ok(found, id);
  return found;
};

describe("Help content", () => {
  it("has the six sections in page order with stable anchors", () => {
    assert.deepEqual(
      HELP_SECTIONS.map(({ id, title }) => [id, title]),
      [
        ["fit-check", "Fit Check"],
        ["experience", "Experience"],
        ["review", "Reviewing a draft"],
        ["troubleshooting", "When something goes wrong"],
        ["settings", "Settings"],
        ["matching", "How the matching works"],
      ],
    );
  });

  it("links the last section to the explainer, which is no longer a top-bar destination", () => {
    const links = section("matching").blocks.filter((block) => block.kind === "link");
    assert.deepEqual(links.map((block) => block.kind === "link" && block.href), ["/how-it-works"]);
  });

  it("lists the six stages in pipeline order with one sentence each, from the shared copy", () => {
    const stages = section("experience").blocks.find((block) => block.kind === "terms");
    assert.ok(stages && stages.kind === "terms");
    assert.deepEqual(stages.items.map((item) => item.term), [...STAGE_NAMES]);
    for (const [index, item] of stages.items.entries()) {
      assert.equal(item.description, HOW_IT_WORKS[index].description);
      assert.equal(sentenceCount(item.description), 1, item.term);
    }
  });

  it("covers the verdict, four fit groups, the bar's legend filter, citations, back to report and recent checks", () => {
    const text = allText(section("fit-check").blocks);
    for (const phrase of ["verdict", "Strong", "Partial", "Weak", "Not in your files yet", "Evaluate fit", "legend", "Open in source", "Back to report", "Recent", "New check", "Copy summary", "Print", "Evaluate again", "Only indexed files are searched", "Evaluate anyway", "Keep editing", "must-haves", "nice-to-haves", "Double-checked", "checked a second time"]) {
      assert.ok(text.includes(phrase), phrase);
    }
  });

  it("explains interviews in the Fit Check section while they are on", () => {
    const text = allText(interviewHelp({ maxRequirements: 8, expiryDays: 30 }));
    for (const phrase of ["Choose what to talk about", "up to 8", "Start interview", "I don't have this", "Skip", "Finish", "Check your notes", "Only your own words are saved", "Review, approve and index", "does not use your notes before that", "Continue", "Delete", "Google Gemini", "30 days", "Evaluate again"]) {
      assert.ok(text.includes(phrase), phrase);
    }
  });

  it("explains resume bullets only while they ship enabled", () => {
    const text = allText(tailoringHelp("on"));
    for (const phrase of ["Draft resume bullets", "approved files only", "Sources", "Open in source", "Left out", "Copy", "Copy all", "this browser only", "Read each bullet before you use it", "Draft again"]) assert.ok(text.includes(phrase), phrase);
    assert.deepEqual(tailoringHelp("off"), []);
    assert.equal(allText(section("fit-check").blocks).includes(text), RESUME_TAILOR_DEFAULT === "on");
  });

  it("does not mention interviews while they are off", () => {
    assert.deepEqual(interviewHelp(null), []);
    for (const { blocks } of HELP_SECTIONS) assert.doesNotMatch(allText(blocks), /interview/i);
  });

  it("explains reviewing a draft with the on-screen labels", () => {
    const text = allText(section("review").blocks);
    for (const phrase of ["Attach selection", "Add passage", "Select in document", "Choose from list", "unassigned", "Add to …", "Exclude", "Exclude all remaining", "Heading or layout", "Excluded", "Checked against source", "Show source", "Whose work", "Arrow keys", "Cmd/Ctrl + S", "Cmd/Ctrl + Enter", "Remove experience", "Re-parse into a new draft", "Contribution", "Outcome", "Solo", "Team", "Not stated"]) {
      assert.ok(text.includes(phrase), phrase);
    }
  });

  it("explains the upload of a new version and batch processing in the Experience section", () => {
    const text = allText(section("experience").blocks);
    for (const phrase of ["Upload new version", "Process all", "Index all approved"]) assert.ok(text.includes(phrase), phrase);
  });

  it("explains what to do when something goes wrong", () => {
    const text = allText(section("troubleshooting").blocks);
    for (const phrase of ["selectable text", "Retry extract", "Retry parse", "Continue indexing", "no evidence", "Upload new version"]) {
      assert.ok(text.includes(phrase), phrase);
    }
  });

  it("explains the three appearance options, where they live, that they are saved per browser, and report details", () => {
    const text = allText(section("settings").blocks);
    for (const phrase of ["Auto", "Light", "Dark", "account menu", "this browser", "Show technical report details"]) assert.ok(text.includes(phrase), phrase);
    assert.match(text, /device's light or dark setting/);
  });

  it("never mentions signing out, which the application does not offer", () => {
    for (const { blocks } of HELP_SECTIONS) assert.doesNotMatch(allText(blocks), /sign(ing)? ?out|log ?out/i);
  });
});
