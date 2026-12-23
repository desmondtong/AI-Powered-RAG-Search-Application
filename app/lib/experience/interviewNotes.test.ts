import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DemoQuotaError } from "../workspace";
import { testWorkspace } from "../workspace/testing";
import { ExperienceApiError } from "./apiRoutes";
import { extractTextForExperienceSource } from "./apiService";
import {
  assertInterviewNotesRetained,
  buildInterviewNotes,
  interviewNotesContextLine,
  interviewNotesParagraphs,
  saveInterviewNotesSource,
  type InterviewNotes,
} from "./interviewNotes";

const startedAt = new Date("2026-12-24T09:30:45.000Z");
const HEADING = "Interview notes, 24 December 2026, 09:30 UTC";
const notes = (...answers: string[]): InterviewNotes => ({ startedAt, sections: [{ context: null, answers }] });

const hasCode = (code: string) => (error: unknown) => error instanceof ExperienceApiError && error.code === code;

/** Reserves by hash, as the database does, and refuses a new source once `limit` live ones exist. */
class FakeStorageClient {
  readonly rows = new Map<string, Record<string, unknown>>();
  readonly objects = new Map<string, Buffer>();
  calls = 0;
  constructor(public limit = Infinity) {}

  storage = {
    from: () => ({
      upload: async (path: string, body: Buffer) => {
        this.calls += 1;
        if (this.objects.has(path)) return { data: null, error: { statusCode: 409, message: "The resource already exists" } };
        this.objects.set(path, body);
        return { data: { path }, error: null };
      },
    }),
  };

  async rpc(name: string, args: Record<string, unknown>) {
    this.calls += 1;
    const hash = String(args.p_original_byte_sha256);
    if (name === "reserve_experience_source" && !this.rows.has(hash)) {
      if (this.rows.size >= this.limit) return { data: null, error: { message: "demo-quota-reached:sources" } };
      this.rows.set(hash, {
        id: `source-${this.rows.size + 1}`,
        original_byte_sha256: hash,
        original_file_name: args.p_original_file_name,
        original_file_type: args.p_original_file_type,
        original_file_size: args.p_original_file_size,
        storage_bucket: args.p_storage_bucket,
        storage_path: args.p_storage_path,
        status: "uploaded",
        storage_uploaded_at: null,
      });
    }
    return { data: this.rows.get(hash), error: null };
  }
}

describe("interview notes file", () => {
  it("holds the heading, a context line without dates, and one paragraph per line", () => {
    const job = { title: "Payments rebuild", role: "Engineer", organization: "Acme", period: "2019 to 2023" };
    const file = buildInterviewNotes({
      startedAt,
      sections: [
        { context: job, answers: ["I ran Kafka.\nI wrote the consumers.\r\n\n", "I was on call."] },
        { context: { name: "  Side project " }, answers: ["I used Go."] },
        { context: { name: "Nothing said" }, answers: [" \n "] },
      ],
    });
    assert.deepEqual(file.paragraphs, [HEADING, "Payments rebuild, Engineer, Acme", "I ran Kafka.", "I wrote the consumers.", "I was on call.", "Side project", "I used Go."]);
    assert.equal(file.fileName, "Interview notes 2026-12-24 0930 UTC.docx");
  });

  it("leaves out missing and repeated parts of the context line", () => {
    assert.equal(interviewNotesContextLine({ title: "Engineer", role: "Engineer", organization: null }), "Engineer");
  });

  it("removes only what XML cannot hold", () => {
    assert.deepEqual(interviewNotesParagraphs("a\u0000b\u0007c\td\u2028e \ud800f 🚀"), ["abc d", "e f 🚀"]);
  });

  it("retains accented letters, quotes, angle brackets, ampersands and line breaks", async () => {
    const file = buildInterviewNotes(notes('Zoë’s "café" & <b>R&amp;D</b> — it\'s 5 < 6 > 4\n第二行  two spaces 🚀'));
    assert.deepEqual(file.paragraphs.slice(1), ['Zoë’s "café" & <b>R&amp;D</b> — it\'s 5 < 6 > 4', "第二行  two spaces 🚀"]);
    await assertInterviewNotesRetained(file);
  });

  it("keeps a 2,000-character answer in one block", async () => {
    const answer = "I tuned queries. ".repeat(200).slice(0, 1999) + "x";
    assert.equal(answer.length, 2000);
    const file = buildInterviewNotes(notes(answer));
    assert.equal(file.paragraphs[1], answer);
    await assertInterviewNotesRetained(file);
  });

  it("gives equal bytes for equal notes, and different bytes for another interview", () => {
    const bytes = buildInterviewNotes(notes("Same words.")).bytes;
    assert.deepEqual(bytes, buildInterviewNotes(notes("Same words.")).bytes);
    assert.notDeepEqual(bytes, buildInterviewNotes({ ...notes("Same words."), startedAt: new Date("2026-12-25T09:30:00.000Z") }).bytes);
  });
});

describe("saving interview notes", () => {
  it("stores the notes once, however often they are saved", async () => {
    const client = new FakeStorageClient();
    const first = await saveInterviewNotesSource(notes("I ran Kafka."), testWorkspace(client));
    const second = await saveInterviewNotesSource(notes("I ran Kafka."), testWorkspace(client));
    assert.equal(first.source.id, second.source.id);
    assert.equal(first.source.status, "uploaded");
    assert.equal(first.source.file_name, "Interview notes 2026-12-24 0930 UTC.docx");
    assert.equal(client.rows.size, 1);
    assert.equal(client.objects.size, 1);
  });

  it("stores nothing when extraction gives different text", async () => {
    const client = new FakeStorageClient();
    const changed: typeof extractTextForExperienceSource = async (buffer, descriptor) => {
      const result = await extractTextForExperienceSource(buffer, descriptor);
      return { ...result, segments: result.segments.map((segment) => ({ ...segment, text: segment.text.replace("Kafka", "Kafka®") })) };
    };
    await assert.rejects(saveInterviewNotesSource(notes("I ran Kafka."), testWorkspace(client), changed), hasCode("notes-not-retained"));
    await assert.rejects(saveInterviewNotesSource(notes("x".repeat(2001)), testWorkspace(client)), hasCode("notes-not-retained"));
    assert.equal(client.calls, 0);
  });

  it("refuses notes without any words", async () => {
    const client = new FakeStorageClient();
    await assert.rejects(saveInterviewNotesSource(notes("", " \n"), testWorkspace(client)), hasCode("notes-empty"));
    assert.equal(client.calls, 0);
  });

  it("names the file limit of a full demo workspace, stores nothing, and saves after a file is deleted", async () => {
    const client = new FakeStorageClient(0);
    const workspace = { ...testWorkspace(client), mode: "demo" as const };
    await assert.rejects(saveInterviewNotesSource(notes("I ran Kafka."), workspace), (error) => error instanceof DemoQuotaError && /file/i.test(error.message));
    assert.equal(client.objects.size, 0);
    client.limit = 1;
    assert.equal((await saveInterviewNotesSource(notes("I ran Kafka."), workspace)).source.status, "uploaded");
  });
});
