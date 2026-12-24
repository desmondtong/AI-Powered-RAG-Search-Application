import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { interviewStartRequest, interviewChoices } from "../jdFit/ui";
import { parseStartRequest, type InterviewView, type NotesPayload } from "./contracts";
import { confirmedNotes, experienceName, interviewsToList, noteDrafts, noteGroups, noteProblem, questionProgress, stillUnclear } from "./ui";

const view = (overrides: Partial<InterviewView> = {}): InterviewView => ({
  interview_id: "i1",
  path: "/interview/i1",
  job_title: "Engineer",
  updated_at: "2026-12-24T10:00:00.000Z",
  stage: "asking",
  pending: { id: "q2", type: "question", payload: { requirement_id: "R4", text: "What?" } },
  requirements: ["R1", "R4", "R2"].map((requirement_id) => ({ requirement_id, text: requirement_id, importance: "required" as const, outcome: "open" as const, questions_asked: 0 })),
  exchanges: [],
  notes_source_id: null,
  ...overrides,
});

const payload: NotesPayload = {
  proposed: [
    { answer_id: "q1", requirement_id: "R1", text: "I ran it.", included: true, left_out_because: null, unclear: false, context: { experience_id: "e1" } },
    { answer_id: "q2", requirement_id: "R4", text: "Yes, for two years", included: true, left_out_because: null, unclear: true, context: null },
    { answer_id: "q3", requirement_id: "R2", text: "We had a chatbot.", included: false, left_out_because: "no_experience", unclear: false, context: { name: "Side project" } },
  ],
  experiences: [{ experience_id: "e1", title: "Dispatch", role: "Engineer", organization: null }],
  error: null,
};
const titles = { name: "Other", none: "None" };

describe("Interview pages", () => {
  it("counts progress in the interview's own order", () => {
    assert.equal(questionProgress(view())?.label, "Requirement 2 of 3");
    assert.equal(questionProgress(view({ pending: null })), null);
  });

  it("lists what needs something, and only the newest finished interview that saved notes", () => {
    const listed = interviewsToList([
      view(),
      view({ interview_id: "i2", stage: "checking_notes" }),
      view({ interview_id: "i3", stage: "awaiting_review", notes_source_id: "s3" }),
      view({ interview_id: "i4", stage: "finished" }),
      view({ interview_id: "i5", stage: "finished", notes_source_id: "s5" }),
      view({ interview_id: "i6", stage: "finished", notes_source_id: "s6" }),
    ]);
    assert.deepEqual(listed.map((item) => [item.view.interview_id, item.action, item.href]), [
      ["i1", "Continue", "/interview/i1"],
      ["i2", "Continue", "/interview/i2"],
      ["i3", "Review notes", "/experience/s3"],
      ["i5", "Open", "/interview/i5"],
    ]);
  });

  it("groups the notes by job, then typed names, then the rest", () => {
    assert.deepEqual(noteGroups(noteDrafts(payload), payload.experiences, titles).map((group) => [group.title, group.notes.map((note) => note.answer_id)]), [
      ["Dispatch · Engineer", ["q1"]],
      ["Other", ["q3"]],
      ["None", ["q2"]],
    ]);
  });

  it("names a job once when its title is its role", () => {
    assert.equal(experienceName({ experience_id: "X1", title: "Engineer", role: "Engineer", organization: "Northwind" }), "Engineer · Northwind");
  });

  it("sends the included notes only, with their job", () => {
    const drafts = noteDrafts(payload).map((draft) => (draft.answer_id === "q2" ? { ...draft, text: " I used it for two years. ", choice: "name", name: " Shop " } : draft));
    assert.deepEqual(confirmedNotes(drafts), [
      { answer_id: "q1", text: "I ran it.", context: { experience_id: "e1" } },
      { answer_id: "q2", text: "I used it for two years.", context: { name: "Shop" } },
    ]);
  });

  it("marks an unclear note until it is changed, and names what stops a save", () => {
    const [first, second, third] = noteDrafts(payload);
    assert.equal(stillUnclear(second), true);
    assert.equal(stillUnclear({ ...second, text: "I used it for two years." }), false);
    assert.equal(noteProblem(first), null);
    assert.match(noteProblem({ ...first, text: " " })!, /leave this one out/);
    assert.match(noteProblem({ ...first, text: "a".repeat(2_001) })!, /2,000 characters.*2,001/);
    assert.match(noteProblem({ ...first, choice: "name" })!, /Type the name/);
    assert.equal(noteProblem({ ...third, text: "" }), null, "a note that is left out stops nothing");
  });

  it("starts with a request the server accepts", () => {
    const requirement = { requirement_id: "R1", text: "Kafka", importance: "required" as const, retrieval_query: "kafka", category: "technical-skill" as const, key_terms: ["Kafka"], years: null, linked_conditions: true };
    const choices = interviewChoices({ requirements: [requirement], assessments: [{ requirement_id: "R1", fit: "missing", rationale: "", citations: [], downgraded: false }] }, 8)!;
    const limits = { requirements: 8, questionsPerRequirement: 3, questions: 20 };
    assert.equal(parseStartRequest(JSON.parse(JSON.stringify(interviewStartRequest("ref", "Engineer", choices))), limits).requirements.length, 1);
  });
});
