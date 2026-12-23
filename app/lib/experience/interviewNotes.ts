/**
 * Interview notes (interviewer design D1): a DOCX built by code from text the user confirmed, stored through the normal
 * upload service. It holds a fixed heading, one context line per job or project, and the user's words. Questions and
 * any other model text never enter it, because every paragraph of a source can be cited.
 */
import { assertDemoFileSize, type WorkspaceContext } from "../workspace";
import { ExperienceApiError } from "./apiRoutes";
import { extractTextForExperienceSource, uploadExperienceSourceFromFile } from "./apiService";
import { buildMinimalDocx } from "./docxWriter";
import { buildExperienceExtractionSnapshot } from "./extractionSnapshot";
import { validateExperienceExtractedText, validateExperienceSourceFile } from "./extractionValidation";
import { hashExperienceSourceBytes } from "./sourceStorage";

const DOCX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** What an answer belongs to: an approved experience the user picked, or a name they typed. */
export type InterviewNotesContext = { title: string; role?: string | null; organization?: string | null } | { name: string };

export interface InterviewNotes {
  /** When the interview started. It is part of the heading, so two interviews never share a file. */
  startedAt: Date;
  sections: Array<{ context: InterviewNotesContext | null; answers: string[] }>;
}

export interface InterviewNotesFile {
  fileName: string;
  bytes: Buffer;
  /** The file's paragraphs in order, equal to the source blocks extraction will retain. */
  paragraphs: string[];
}

/** `2026-12-24 09:30`, in UTC so the same interview always gives the same bytes. */
function utcMinute(date: Date) {
  return date.toISOString().slice(0, 16).replace("T", " ");
}

/** `Interview notes, 24 December 2026, 09:30 UTC`: the form the parse coverage fixture shows is read as a heading. */
export function interviewNotesHeading(startedAt: Date) {
  const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(startedAt);
  return `Interview notes, ${day}, ${utcMinute(startedAt).slice(-5)} UTC`;
}

export function interviewNotesFileName(startedAt: Date) {
  return `Interview notes ${utcMinute(startedAt).replace(":", "")} UTC.docx`;
}

/**
 * Confirmed text as paragraphs: one per non-empty line, without control characters and unpaired surrogates, which XML
 * cannot hold. Everything else is kept as typed.
 */
export function interviewNotesParagraphs(text: string): string[] {
  return text
    .replace(/\r\n?|[\u2028\u2029\u0085\v\f]/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\ufffe\uffff]/g, "")
    .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/** The job or project in one line. An experience's dates are left out: they would count for every skill in the answer. */
export function interviewNotesContextLine(context: InterviewNotesContext): string {
  const parts = "name" in context ? [context.name] : [context.title, context.role, context.organization];
  const lines = parts.map((part) => interviewNotesParagraphs(part ?? "").join(" ")).filter(Boolean);
  return [...new Set(lines)].join(", ");
}

/** Builds the file. Equal notes give equal bytes, so saving twice reaches the same source. */
export function buildInterviewNotes(notes: InterviewNotes): InterviewNotesFile {
  const paragraphs = [interviewNotesHeading(notes.startedAt)];
  for (const section of notes.sections) {
    const answers = section.answers.flatMap(interviewNotesParagraphs);
    if (answers.length === 0) continue;
    const context = section.context && interviewNotesContextLine(section.context);
    paragraphs.push(...(context ? [context] : []), ...answers);
  }
  if (paragraphs.length === 1) {
    throw new ExperienceApiError("notes-empty", "There is nothing to save in these notes.", 400);
  }
  return { fileName: interviewNotesFileName(notes.startedAt), bytes: buildMinimalDocx(paragraphs), paragraphs };
}

/** Runs the file through the extraction an upload gets and refuses it unless every block equals its paragraph. */
export async function assertInterviewNotesRetained(file: InterviewNotesFile, extract = extractTextForExperienceSource): Promise<void> {
  let blocks: string[];
  try {
    const descriptor = validateExperienceSourceFile({ bytes: file.bytes, fileName: file.fileName, fileType: DOCX_MIME_TYPE });
    const extracted = await extract(file.bytes, descriptor);
    validateExperienceExtractedText({ text: extracted.segments.map((segment) => segment.text).join("\n\n"), sourceKind: descriptor.kind });
    blocks = buildExperienceExtractionSnapshot({
      sourceId: "interview-notes",
      originalFileName: file.fileName,
      originalFileType: DOCX_MIME_TYPE,
      byteSha256: hashExperienceSourceBytes(file.bytes),
      segments: extracted.segments,
    }).blocks.map((block) => block.text);
  } catch {
    blocks = [];
  }
  if (blocks.length !== file.paragraphs.length || blocks.some((block, index) => block !== file.paragraphs[index])) {
    throw new ExperienceApiError("notes-not-retained", "The notes could not be saved exactly as you wrote them, so nothing was saved.", 422);
  }
}

/** Saves confirmed notes as a source in the `uploaded` state. Safe to repeat: the same notes return the same source. */
export async function saveInterviewNotesSource(notes: InterviewNotes, workspace: WorkspaceContext, extract = extractTextForExperienceSource) {
  const built = buildInterviewNotes(notes);
  await assertInterviewNotesRetained(built, extract);
  const file = new File([new Uint8Array(built.bytes)], built.fileName, { type: DOCX_MIME_TYPE });
  assertDemoFileSize(file, workspace);
  return { ...(await uploadExperienceSourceFromFile(file, workspace)), paragraphs: built.paragraphs };
}
