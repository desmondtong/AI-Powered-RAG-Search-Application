import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { ExperienceApiError } from "../experience/apiRoutes";
import type { InterviewNotes } from "../experience/interviewNotes";
import { makeHit } from "../jdFit/testFixtures";
import { WorkspaceRequestError, type WorkspaceContext } from "../workspace";
import { gapInterviewLimits, gapInterviewTtlSeconds, gapInterviewsEnabled } from "./config";
import { InterviewError, answerInterview, deleteInterview, listInterviews, readInterview, saveInterviewNotes, startInterview, type InterviewView, type NotesPayload } from "./index";
import { interviewRoutes } from "./http";
import { fixedQuestion } from "./questions";
import { interviewBench, requirement } from "./testing";

const kafka = requirement(1, "Experience with Kafka", { key_terms: ["Kafka"] });
const chatbot = requirement(2, "Built a support chatbot");
const teaching = requirement(3, "Has taught classes", { importance: "preferred", category: "soft-skill" });
const start = (requirements: unknown[] = [kafka, chatbot], extra = {}) => ({ caller_ref: "check-1", job_title: "Engineer", requirements, ...extra });

const open = (id: string, question = "What have you done with this, or with anything close to it?") => ({ action: "move_on", question_about: id, question });
const read = (kind: string, extra: Record<string, unknown>) => ({ answer_kind: kind, keep: [], stand_alone: [], experience: null, question_about: null, question: null, ...extra });
const code = (expected: string) => (error: unknown) => (error instanceof InterviewError || error instanceof WorkspaceRequestError) && error.code === expected;
const notesOf = (view: InterviewView) => view.pending!.payload as NotesPayload;
const outcomes = (view: InterviewView) => view.requirements.map((item) => item.outcome);
const answer = (question_id: string, text: string) => ({ question_id, action: "answer", text });

/** One requirement, one good answer: the shortest way to the notes check. */
async function toNotes(bench = interviewBench(), extra = {}) {
  const deps = bench.dependencies([open("R1"), read("experience", { action: "finish", keep: ["q1"], stand_alone: ["q1"] })], extra);
  const first = await startInterview(start([kafka]), bench.workspace, deps);
  return { bench, deps, view: await answerInterview(first.interview_id, answer("q1", "I ran Kafka at Acme."), bench.workspace, deps) };
}

describe("settings and requests", () => {
  it("has the documented defaults and ignores bad values", () => {
    assert.deepEqual(gapInterviewLimits(false, {}), { requirements: 8, questionsPerRequirement: 3, questions: 20 });
    assert.equal(gapInterviewLimits(true, {}).questions, 10);
    assert.deepEqual(gapInterviewLimits(false, { GAP_INTERVIEW_MAX_REQUIREMENTS: "0", GAP_INTERVIEW_QUESTIONS_PER_REQUIREMENT: "x", GAP_INTERVIEW_MAX_QUESTIONS: "5" }), { requirements: 8, questionsPerRequirement: 3, questions: 5 });
    assert.equal(gapInterviewTtlSeconds({}), 2_592_000);
    assert.deepEqual([undefined, "", "off", "true", " ON "].map((value) => gapInterviewsEnabled({ GAP_INTERVIEWER: value })), [false, false, false, false, true]);
  });

  it("refuses strong, unknown, repeated and too many requirements without a model call or a conversation", async () => {
    const bench = interviewBench();
    const deps = bench.dependencies();
    const refused = async (body: unknown, expected: string) => assert.rejects(startInterview(body, bench.workspace, deps), code(expected));
    await refused(start([requirement(1, "SQL", { label: "strong" })]), "requirement-not-a-gap");
    await refused(start(Array.from({ length: 9 }, (_, index) => requirement(index + 1, "x"))), "too-many-requirements");
    await refused(start([kafka, kafka]), "invalid-request");
    await refused(start([]), "invalid-request");
    await refused({ ...start(), jd_text: "the whole job" }, "invalid-request");
    await refused(start([{ ...kafka, rationale: "x" }]), "invalid-request");
    assert.deepEqual([Object.keys(bench.store.data.threads).length, deps.scripted.prompts.length], [0, 0]);
  });
});

describe("interview", () => {
  it("asks about must-haves first, one question at a time, and knows what the files say", async () => {
    const bench = interviewBench();
    const deps = bench.dependencies([open("R2")], {
      search: async () => [makeHit({ chunkRowId: "c", text: "Wrote help articles.", logicalExperienceId: "exp-1", revisionId: "rev" })],
      readActiveContent: async () => [{ source_id: "s", revision_id: "rev", approved_content_hash: "h", approved_json: { experiences: [{ logical_id: "exp-1", title: { value: "Help centre" }, role: { value: "Writer" }, organization: { value: "Acme" } }] } }],
    });
    const view = await startInterview(start([teaching, chatbot]), bench.workspace, deps);
    assert.deepEqual([view.stage, view.pending?.id, (view.pending?.payload as { requirement_id: string }).requirement_id], ["asking", "q1", "R2"]);
    assert.deepEqual(view.requirements.map((item) => [item.requirement_id, item.outcome, item.questions_asked]), [["R2", "open", 1], ["R3", "open", 0]]);
    const prompt = deps.scripted.prompts[0].data as { next_requirement: { passages_from_files: unknown }; experiences: unknown };
    assert.deepEqual(prompt.next_requirement.passages_from_files, [{ experience: "X1", text: "Wrote help articles." }]);
    assert.deepEqual(prompt.experiences, [{ id: "X1", name: "Help centre, Writer, Acme" }]);
    await readInterview(view.interview_id, bench.workspace, deps);
    assert.equal(deps.scripted.prompts.length, 1);
  });

  it("starts without the files when they cannot be read", async () => {
    const bench = interviewBench();
    const broken = async () => { throw new Error("database text"); };
    const view = await startInterview(start(), bench.workspace, bench.dependencies([open("R1")], { search: broken, readActiveContent: broken }));
    assert.equal(view.stage, "asking");
    assert.ok(bench.logs.length === 2 && !bench.logs.join().includes("database text"));
  });

  it("follows up, moves on, and saves the confirmed words only", async () => {
    const bench = interviewBench();
    const deps = bench.dependencies([
      open("R1"),
      read("unclear", { action: "follow_up", keep: ["q1"], question_about: "R1", question: "What did you do with it yourself?" }),
      read("experience", { action: "move_on", keep: ["q2"], stand_alone: ["q2"], question_about: "R2", question: "What have you done with chatbots, if anything?" }),
    ]);
    const { interview_id: id } = await startInterview(start(), bench.workspace, deps);
    await answerInterview(id, answer("q1", "I worked on that a bit"), bench.workspace, deps);
    await answerInterview(id, answer("q2", "I wrote the consumers.\nLag fell."), bench.workspace, deps);
    const checking = await answerInterview(id, { question_id: "q3", action: "finish" }, bench.workspace, deps);
    assert.deepEqual([checking.stage, outcomes(checking)], ["checking_notes", ["answered", "skipped"]]);
    assert.deepEqual(notesOf(checking).proposed.map((note) => [note.answer_id, note.included, note.left_out_because, note.unclear]), [["q1", false, "not_useful", true], ["q2", true, null, false]]);
    const item = { answer_id: "q2", text: "I wrote the consumers.\nLag fell by half.", context: { name: "Acme" } };
    const saved = await saveInterviewNotes(id, { question_id: checking.pending!.id, items: [item] }, bench.workspace, deps);
    assert.deepEqual(bench.files.get(saved.notes_source_id!)!.paragraphs, ["Interview notes, 24 December 2026, 09:30 UTC", "Acme", "I wrote the consumers.", "Lag fell by half."]);
    assert.equal(saved.stage, "awaiting_review");
  });

  it("carries out skip, no experience and finish without asking the model's opinion", async () => {
    const bench = interviewBench();
    const deps = bench.dependencies([open("R1"), open("R2"), open("R3")]);
    const { interview_id: id } = await startInterview(start([kafka, chatbot, teaching]), bench.workspace, deps);
    const second = await answerInterview(id, { question_id: "q1", action: "skip" }, bench.workspace, deps);
    assert.deepEqual([outcomes(second), second.pending?.id], [["skipped", "open", "open"], "q2"]);
    await answerInterview(id, { question_id: "q2", action: "no_experience" }, bench.workspace, deps);
    const done = await answerInterview(id, { question_id: "q3", action: "skip" }, bench.workspace, deps);
    assert.deepEqual([done.stage, outcomes(done), done.notes_source_id, bench.saved.length], ["finished", ["skipped", "no_experience", "skipped"], null, 0]);
    assert.equal(deps.scripted.prompts.length, 3);
  });

  it("records what was not reached when finished early", async () => {
    const bench = interviewBench();
    const deps = bench.dependencies([open("R1"), read("experience", { action: "move_on", keep: ["q1"], question_about: "R2", question: "What have you done with chatbots, if anything?" })]);
    const { interview_id: id } = await startInterview(start([kafka, chatbot, teaching]), bench.workspace, deps);
    await answerInterview(id, answer("q1", "I ran it."), bench.workspace, deps);
    assert.deepEqual(outcomes(await answerInterview(id, { question_id: "q2", action: "finish" }, bench.workspace, deps)), ["answered", "skipped", "not_reached"]);
  });

  it("goes to the notes when the person asks to stop, without saving that sentence", async () => {
    const bench = interviewBench();
    const deps = bench.dependencies([open("R1"), read("wants_to_stop", { action: "finish" })]);
    const { interview_id: id } = await startInterview(start(), bench.workspace, deps);
    const view = await answerInterview(id, answer("q1", "Please stop here"), bench.workspace, deps);
    assert.deepEqual([view.stage, view.pending, outcomes(view)], ["finished", null, ["skipped", "not_reached"]]);
  });

  it("leaves out what was said before a no, lets the user restore it, and never offers the no itself", async () => {
    for (const byButton of [false, true]) {
      const bench = interviewBench();
      const deps = bench.dependencies([
        open("R2"),
        read("experience", { action: "follow_up", keep: ["q1"], stand_alone: ["q1"], question_about: "R2", question: "What was your own part in that?" }),
        read("no_experience", { action: "finish", keep: ["q1"] }),
      ]);
      const { interview_id: id } = await startInterview(start([chatbot]), bench.workspace, deps);
      await answerInterview(id, answer("q1", "We brought in a chatbot last year."), bench.workspace, deps);
      const view = await answerInterview(id, byButton ? { question_id: "q2", action: "no_experience" } : answer("q2", "None, another team did it."), bench.workspace, deps);
      assert.deepEqual([view.stage, outcomes(view)], ["checking_notes", ["no_experience"]]);
      assert.deepEqual(notesOf(view).proposed.map((note) => [note.answer_id, note.included, note.left_out_because]), [["q1", false, "no_experience"]]);
      const the_no = { answer_id: "q2", text: "None, another team did it.", context: null };
      await assert.rejects(saveInterviewNotes(id, { question_id: view.pending!.id, items: [the_no] }, bench.workspace, deps), code("invalid-request"));
      const restored = { answer_id: "q1", text: "We brought in a chatbot last year.", context: null };
      const saved = await saveInterviewNotes(id, { question_id: view.pending!.id, items: [restored] }, bench.workspace, deps);
      assert.equal(bench.files.get(saved.notes_source_id!)!.paragraphs.length, 2);
    }
  });

  it("holds both question limits whatever the model wants", async () => {
    const more = read("unclear", { action: "follow_up", question_about: "R1", question: "What else did you do with it?" });
    const bench = interviewBench();
    const deps = bench.dependencies([open("R1"), more, more, more, ...Array(20).fill(more)], { limits: { requirements: 8, questionsPerRequirement: 2, questions: 3 } });
    let view = await startInterview(start([kafka, chatbot, teaching]), bench.workspace, deps);
    const asked: string[] = [];
    while (view.pending?.type === "question") {
      asked.push(view.pending.payload.requirement_id);
      view = await answerInterview(view.interview_id, answer(view.pending.id, `answer ${asked.length}`), bench.workspace, deps);
    }
    assert.deepEqual([asked, outcomes(view), notesOf(view).proposed.length], [["R1", "R1", "R2"], ["answered", "answered", "not_reached"], 3]);
  });

  it("keeps the answer and goes on with fixed questions when the model fails", async () => {
    const bench = interviewBench();
    const deps = bench.dependencies([]);
    const first = await startInterview(start(), bench.workspace, deps);
    assert.equal((first.pending?.payload as { text: string }).text, fixedQuestion(kafka as never, "opening"));
    await answerInterview(first.interview_id, answer("q1", "I ran it."), bench.workspace, deps);
    const view = await answerInterview(first.interview_id, answer("q2", "I built one."), bench.workspace, deps);
    assert.deepEqual(notesOf(view).proposed.map((note) => [note.text, note.included, note.unclear]), [["I ran it.", true, true], ["I built one.", true, true]]);
  });

  it("does not ask the fixed follow-up twice about one requirement", async () => {
    const bad = read("unclear", { action: "follow_up", question_about: "R1", question: "Did that save 40%?" });
    const bench = interviewBench();
    const deps = bench.dependencies([open("R1"), bad, bad, bad, bad]);
    const { interview_id: id } = await startInterview(start(), bench.workspace, deps);
    const second = await answerInterview(id, answer("q1", "a"), bench.workspace, deps);
    const third = await answerInterview(id, answer("q2", "b"), bench.workspace, deps);
    assert.deepEqual([second, third].map((view) => (view.pending?.payload as { requirement_id: string }).requirement_id), ["R1", "R2"]);
  });

  it("refuses an empty or overlong answer before anything is stored", async () => {
    const bench = interviewBench();
    const deps = bench.dependencies([open("R1")]);
    const { interview_id: id } = await startInterview(start(), bench.workspace, deps);
    await assert.rejects(answerInterview(id, answer("q1", "x".repeat(2_001)), bench.workspace, deps), (error: InterviewError) => error.code === "answer-too-long" && /2,000/.test(error.message));
    await assert.rejects(answerInterview(id, answer("q1", " \n"), bench.workspace, deps), code("invalid-request"));
    assert.equal((await readInterview(id, bench.workspace, deps)).pending?.id, "q1");
    assert.equal(deps.scripted.prompts.length, 1);
  });

  it("sends nothing to a tracing service", async () => {
    process.env.LANGCHAIN_TRACING_V2 = "true";
    const bench = interviewBench();
    await startInterview(start(), bench.workspace, bench.dependencies([open("R1")]));
    assert.equal(process.env.LANGCHAIN_TRACING_V2, undefined);
  });
});

describe("saving notes", () => {
  it("stores one file when the server is lost at any database call, before or after the file was stored", async () => {
    const plain = await toNotes();
    const item = { answer_id: "q1", text: "I ran Kafka at Acme.", context: null };
    const from = plain.bench.store.calls.length;
    await saveInterviewNotes(plain.view.interview_id, { question_id: "notes-1", items: [item] }, plain.bench.workspace, plain.deps);
    const calls = plain.bench.store.calls.length - from;
    let storedTwice = 0;
    for (let lost = 1; lost <= calls; lost += 1) {
      const { bench, deps, view } = await toNotes();
      let count = 0;
      bench.store.before = () => { if (++count >= lost) throw new Error("connection lost"); };
      await saveInterviewNotes(view.interview_id, { question_id: "notes-1", items: [item] }, bench.workspace, deps).catch(() => undefined);
      bench.store.before = () => undefined;
      bench.store.now = () => Date.now() + 121_000;
      const again = await saveInterviewNotes(view.interview_id, { question_id: "notes-1", items: [item] }, bench.workspace, deps);
      assert.deepEqual([again.stage, bench.files.size], ["awaiting_review", 1], `lost at call ${lost}`);
      storedTwice += Number(bench.saved.length === 2);
    }
    assert.ok(storedTwice > 0, "a loss between storing the file and recording it was covered");
  });

  it("returns to the notes with the reason when the file is refused, keeping the edits", async () => {
    let full = true;
    const bench = interviewBench();
    const { deps, view } = await toNotes(bench, {
      saveNotes: async (notes: InterviewNotes) => {
        if (full) throw new ExperienceApiError("demo-quota-reached", "This workspace is full.", 429);
        return bench.dependencies().saveNotes(notes);
      },
    });
    const items = [{ answer_id: "q1", text: "I ran Kafka at Acme for a year.", context: { name: "Acme" } }];
    const refused = await saveInterviewNotes(view.interview_id, { question_id: "notes-1", items }, bench.workspace, deps);
    assert.deepEqual([refused.stage, refused.pending?.id, notesOf(refused).error?.code], ["checking_notes", "notes-2", "demo-quota-reached"]);
    assert.deepEqual([notesOf(refused).proposed[0].text, notesOf(refused).proposed[0].context], [items[0].text, items[0].context]);
    full = false;
    assert.equal((await saveInterviewNotes(view.interview_id, { question_id: "notes-2", items }, bench.workspace, deps)).stage, "awaiting_review");
  });

  it("ends without a file when everything is left out, and refuses unknown answers and jobs", async () => {
    const { bench, deps, view } = await toNotes();
    const save = (items: unknown[], question_id = "notes-1") => saveInterviewNotes(view.interview_id, { question_id, items }, bench.workspace, deps);
    await assert.rejects(save([{ answer_id: "q9", text: "x", context: null }]), code("invalid-request"));
    await assert.rejects(save([{ answer_id: "q1", text: "x", context: { experience_id: "X9" } }]), code("invalid-request"));
    await assert.rejects(save([{ answer_id: "q1", text: " ", context: null }]), code("invalid-request"));
    await assert.rejects(answerInterview(view.interview_id, answer("notes-1", "x"), bench.workspace, deps), code("question-changed"));
    const ended = await save([]);
    assert.deepEqual([ended.stage, ended.notes_source_id, bench.files.size], ["finished", null, 0]);
  });
});

describe("interface for other features", () => {
  it("derives the stage from the notes file", async () => {
    const { bench, deps, view } = await toNotes();
    const saved = await saveInterviewNotes(view.interview_id, { question_id: "notes-1", items: [{ answer_id: "q1", text: "I ran it.", context: null }] }, bench.workspace, deps);
    const file = bench.files.get(saved.notes_source_id!)!;
    const stage = async () => (await readInterview(view.interview_id, bench.workspace, deps)).stage;
    for (const status of ["extracted", "draft", "failed", "approved"]) {
      file.status = status;
      assert.equal(await stage(), "awaiting_review", status);
    }
    file.active_revision_id = "rev";
    assert.equal(await stage(), "finished");
    Object.assign(file, { active_revision_id: null, deleted: true });
    assert.equal(await stage(), "finished");
  });

  it("returns the same interview for a repeated start and uses quota once", async () => {
    const bench = interviewBench({ mode: "demo", quota: 1 });
    const deps = bench.dependencies([open("R1")]);
    const first = await startInterview(start(), bench.workspace, deps);
    const again = await startInterview(start(), bench.workspace, deps);
    assert.deepEqual([again, bench.quota.used, deps.scripted.prompts.length], [first, 1, 1]);
    await assert.rejects(startInterview(start(undefined, { caller_ref: "check-2" }), bench.workspace, deps), code("demo-quota-reached"));
    assert.equal(deps.scripted.prompts.length, 1);
  });

  it("goes to the notes when the demo's model turns are used up", async () => {
    const bench = interviewBench({ mode: "demo" });
    bench.store.modelTurns = 1;
    const deps = bench.dependencies([open("R1")]);
    const { interview_id: id } = await startInterview(start(), bench.workspace, deps);
    const view = await answerInterview(id, answer("q1", "I ran it."), bench.workspace, deps);
    assert.deepEqual([view.stage, outcomes(view), deps.scripted.prompts.length], ["checking_notes", ["answered", "not_reached"], 1]);
  });

  it("lists and deletes interviews, keeping the notes file, and hides them from other workspaces", async () => {
    const { bench, deps, view } = await toNotes();
    const id = view.interview_id;
    const other: WorkspaceContext = { ...bench.workspace, workspaceId: "b0000000-0000-4000-8000-00000000000b" };
    await assert.rejects(readInterview(id, other, deps), code("interview-not-found"));
    assert.deepEqual(await listInterviews(other, deps), []);
    await saveInterviewNotes(id, { question_id: "notes-1", items: [{ answer_id: "q1", text: "I ran it.", context: null }] }, bench.workspace, deps);
    const open2 = await startInterview(start([kafka], { caller_ref: "check-2" }), bench.workspace, bench.dependencies([open("R1")]));
    assert.deepEqual((await listInterviews(bench.workspace, deps)).map((item) => [item.interview_id, item.stage]), [[open2.interview_id, "asking"], [id, "awaiting_review"]]);
    await deleteInterview(id, bench.workspace, deps);
    await assert.rejects(readInterview(id, bench.workspace, deps), code("interview-not-found"));
    await assert.rejects(deleteInterview(id, bench.workspace, deps), code("interview-not-found"));
    assert.equal(bench.files.size, 1);
  });

  it("asks nothing once interviews are off, and still saves and deletes", async () => {
    const bench = interviewBench();
    const deps = bench.dependencies([open("R1"), open("R2")]);
    const off = { ...deps, enabled: false };
    const { interview_id: id } = await startInterview(start(), bench.workspace, deps);
    await assert.rejects(startInterview(start(undefined, { caller_ref: "check-2" }), bench.workspace, off), code("interviews-off"));
    assert.equal((await startInterview(start(), bench.workspace, off)).interview_id, id);
    const view = await answerInterview(id, answer("q1", "I ran it."), bench.workspace, off);
    assert.deepEqual([view.stage, deps.scripted.prompts.length], ["checking_notes", 1]);
    const saved = await saveInterviewNotes(id, { question_id: view.pending!.id, items: [{ answer_id: "q1", text: "I ran it.", context: null }] }, bench.workspace, off);
    assert.equal(saved.stage, "awaiting_review");
  });

  it("works through a reply whose server was lost when the interview is next opened", async () => {
    const bench = interviewBench();
    const deps = bench.dependencies([open("R1"), read("experience", { action: "move_on", keep: ["q1"], question_about: "R2", question: "What have you done with chatbots, if anything?" })]);
    const { interview_id: id } = await startInterview(start(), bench.workspace, deps);
    bench.store.before = (name) => { if (name !== "read_agent_thread" && name !== "begin_agent_turn") throw new Error("connection lost"); };
    await assert.rejects(answerInterview(id, answer("q1", "I ran it."), bench.workspace, deps), /connection lost/);
    bench.store.before = () => undefined;
    Object.assign(bench.store.data.threads[id], { lease_expires_at: new Date(0).toISOString() });
    const view = await readInterview(id, bench.workspace, deps);
    assert.deepEqual([view.pending?.id, view.exchanges.map((item) => item.text)], ["q2", ["I ran it."]]);
  });

  it("keeps the answers of another version readable and savable, but not continuable", async () => {
    const { bench, deps, view } = await toNotes();
    bench.store.data.threads[view.interview_id].format_version = 99;
    const old = await readInterview(view.interview_id, bench.workspace, deps);
    assert.deepEqual([old.stage, notesOf(old).proposed[0].text], ["checking_notes", "I ran Kafka at Acme."]);
    await assert.rejects(answerInterview(view.interview_id, answer("q1", "more"), bench.workspace, deps), code("cannot-continue"));
    const items = [{ answer_id: "q1", text: "I ran Kafka at Acme.", context: null }];
    for (let time = 0; time < 2; time += 1) {
      const saved = await saveInterviewNotes(view.interview_id, { question_id: old.pending!.id, items }, bench.workspace, deps);
      assert.deepEqual([saved.stage, saved.pending, bench.files.size], ["awaiting_review", null, 1]);
    }
  });
});

describe("interview routes", () => {
  const env = { ...process.env };
  const error = console.error;
  afterEach(() => {
    process.env = { ...env };
    console.error = error;
  });
  const request = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
    new Request("http://localhost:3000/api/interviews", { method, headers: { origin: "http://localhost:3000", "sec-fetch-site": "same-origin", ...headers }, ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }) });
  const at = (id: string) => ({ params: Promise.resolve({ id }) });
  const result = async (response: Response) => [response.status, ((await response.json()) as { error?: { code: string } }).error?.code];

  it("runs a whole interview over HTTP", async () => {
    const bench = interviewBench();
    const routes = interviewRoutes({ workspace: bench.workspace, dependencies: bench.dependencies([open("R1"), read("experience", { action: "finish", keep: ["q1"] })]) });
    const started = await routes.start(request("POST", start([kafka])));
    assert.equal(started.status, 201);
    const { interview } = (await started.json()) as { interview: InterviewView };
    const id = interview.interview_id;
    const answered = (await (await routes.answer(request("POST", answer("q1", "I ran it.")), at(id))).json()) as { interview: InterviewView };
    assert.equal(answered.interview.stage, "checking_notes");
    const notes = await routes.saveNotes(request("POST", { question_id: "notes-1", items: [{ answer_id: "q1", text: "I ran it.", context: null }] }), at(id));
    assert.equal(((await notes.json()) as { interview: InterviewView }).interview.stage, "awaiting_review");
    assert.equal(((await (await routes.list(request("GET"))).json()) as { interviews: unknown[] }).interviews.length, 1);
    assert.equal((await routes.remove(request("DELETE"), at(id))).status, 204);
    assert.deepEqual(await result(await routes.read(request("GET"), at(id))), [404, "interview-not-found"]);
  });

  it("answers every refusal with its status and code", async () => {
    const bench = interviewBench({ mode: "demo", quota: 2 });
    const deps = bench.dependencies([open("R1"), open("R1")]);
    const routes = interviewRoutes({ workspace: bench.workspace, dependencies: deps });
    const id = ((await (await routes.start(request("POST", start()))).json()) as { interview: InterviewView }).interview.interview_id;
    const post = (body: unknown, target = id, headers = {}) => routes.answer(request("POST", body, headers), at(target)).then(result);
    const begin = (body: unknown, over = routes) => over.start(request("POST", body)).then(result);
    assert.deepEqual(await begin("{oops"), [400, "invalid-request"]);
    assert.deepEqual(await begin(start([requirement(1, "x", { label: "strong" })], { caller_ref: "a" })), [400, "requirement-not-a-gap"]);
    assert.deepEqual(await begin(start(Array.from({ length: 9 }, (_, index) => requirement(index + 1, "x")))), [400, "too-many-requirements"]);
    assert.deepEqual(await begin(start(undefined, { caller_ref: "b" }), interviewRoutes({ workspace: bench.workspace, dependencies: { ...deps, enabled: false } })), [403, "interviews-off"]);
    assert.deepEqual(await post(answer("q1", "x".repeat(2_001))), [413, "answer-too-long"]);
    assert.deepEqual(await post(answer("q7", "x")), [409, "question-changed"]);
    assert.deepEqual(await post(answer("q1", "x"), "not-a-uuid"), [404, "interview-not-found"]);
    assert.deepEqual(await post(answer("q1", "x"), id, { origin: "https://evil.example" }), [403, "cross-origin-rejected"]);
    assert.deepEqual(await result(await routes.read(request("GET", undefined, { "sec-fetch-site": "cross-site" }), at(id))), [403, "cross-origin-rejected"]);
    const limited = { ...bench.workspace, client: { ...bench.workspace.client, rpc: async (name: string, args: Record<string, unknown>) => (name === "create_agent_thread" ? { data: null, error: { message: "agent-thread-limit" } } : bench.workspace.client.rpc(name, args)) } } as unknown as WorkspaceContext;
    assert.deepEqual(await begin(start(undefined, { caller_ref: "c" }), interviewRoutes({ workspace: limited, dependencies: deps })), [409, "too-many-interviews"]);
    assert.deepEqual(await begin(start(undefined, { caller_ref: "d" })), [429, "demo-quota-reached"]);
    bench.store.data.threads[id].format_version = 99;
    assert.deepEqual(await post(answer("q1", "x")), [409, "cannot-continue"]);
  });

  it("never reads the workspace from a body, and fails closed in the demo", async () => {
    const bench = interviewBench();
    const routes = interviewRoutes({ workspace: bench.workspace, dependencies: bench.dependencies([open("R1")]) });
    assert.deepEqual(await routes.start(request("POST", { ...start(), workspace_id: "b0000000-0000-4000-8000-00000000000b" })).then(result), [400, "invalid-request"]);
    process.env.PUBLIC_DEMO = "true";
    console.error = () => undefined;
    const demo = interviewRoutes();
    for (const response of [await demo.list(request("GET")), await demo.start(request("POST", start())), await demo.read(request("GET"), at("a0000000-0000-4000-8000-000000000001"))]) {
      assert.deepEqual(await result(response), [401, "demo-session-missing"]);
    }
  });

  it("logs and returns no question, answer or database text when something breaks", async () => {
    const lines: string[] = [];
    console.error = (...parts: unknown[]) => void lines.push(parts.join(" "));
    const bench = interviewBench();
    const deps = bench.dependencies([open("R1", "What about my secret question?"), new Error("secret"), new Error("secret")], { log: undefined });
    const routes = interviewRoutes({ workspace: bench.workspace, dependencies: deps });
    const { interview } = (await (await routes.start(request("POST", start()))).json()) as { interview: InterviewView };
    await routes.answer(request("POST", answer("q1", "my secret answer")), at(interview.interview_id));
    bench.store.before = () => { throw new TypeError("secret row"); };
    const broken = await routes.answer(request("POST", answer("q2", "my secret answer")), at(interview.interview_id));
    assert.equal(broken.status, 500);
    assert.ok(!(await broken.text()).includes("secret"));
    assert.ok(lines.length >= 2 && !lines.join().includes("secret"), lines.join("\n"));
  });
});
