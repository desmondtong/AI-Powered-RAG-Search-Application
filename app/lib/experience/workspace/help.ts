/**
 * Help page content (add-account-settings-and-help, design Decision 6). One section per user-facing feature, in
 * page order. Help describes only behaviour the application has; add a section here when a feature ships.
 *
 * The Experience section is built from `HOW_IT_WORKS`, so the six stage sentences have one source shared with the
 * Fit Check empty state.
 */
import { RESUME_TAILOR_DEFAULT } from "../../resumeTailor/config";
import { FIT_LABEL_DISPLAY } from "../../jdFit/ui";
import { ACTION_LABELS, ADD_PASSAGE, BATCH, FIT_CHECK, HOW_IT_WORKS, INTERVIEW, NAV, RAIL, REVIEW, SETTINGS_PAGE, TAILORING } from "./copy";
import { ATTRIBUTION_LABELS, EVIDENCE_KIND_LABELS } from "./labels";

export type HelpBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "steps"; items: readonly string[] }
  | { kind: "terms"; items: ReadonlyArray<{ term: string; description: string }> }
  | { kind: "link"; href: string; text: string };

export interface HelpSection {
  /** Stable anchor: `/help#<id>`. */
  id: string;
  title: string;
  blocks: readonly HelpBlock[];
}

export const HELP_PAGE = {
  title: "Help",
  onThisPage: "On this page",
} as const;

/** In the Fit Check section while tailoring ships enabled. */
export function tailoringHelp(shipped: "on" | "off"): readonly HelpBlock[] {
  if (shipped === "off") return [];
  return [
    {
      kind: "paragraph",
      text: "A report with Strong or Partial requirements can also give you resume bullets. One AI agent drafts them from your approved files only, and a second one checks every claim against those files.",
    },
    {
      kind: "steps",
      items: [
        `Under the report's summary, select ${TAILORING.draft}. ${TAILORING.cancel} stops it, and the report stays as it is.`,
        "Read each bullet before you use it, because the check can miss something. Open Sources under a bullet to see the quoted passages, and Open in source to see one in its file.",
        `Select ${TAILORING.copy} for one bullet or ${TAILORING.copyAll} for all of them, grouped by experience.`,
        "Open Left out to see the drafts that did not pass, with the words that were objected to and why. They cannot be copied.",
      ],
    },
    {
      kind: "paragraph",
      text: `Bullets are kept with the report under Recent, in this browser only. ${TAILORING.again} replaces them once the new ones are ready.`,
    },
  ];
}

/** Closes the Fit Check section while interviews are on. Null offer: interviews are off, and Help does not mention them. */
export function interviewHelp(offer: { maxRequirements: number; expiryDays: number } | null): readonly HelpBlock[] {
  if (!offer) return [];
  return [
    {
      kind: "paragraph",
      text: "If you have done something your files don't show, an interview can help you write it down. It asks about gaps in a report, one question at a time, and turns your answers into a notes file.",
    },
    {
      kind: "steps",
      items: [
        `Under a report's summary, select ${INTERVIEW.offerAction}. Weak and missing requirements are already chosen, you can add partial ones, and one interview covers up to ${offer.maxRequirements}. Then select ${INTERVIEW.start}.`,
        `Answer in your own words and select ${INTERVIEW.send}. Or select ${INTERVIEW.noExperience}, which closes the requirement for good, ${INTERVIEW.skip} to go on to the next one, or ${INTERVIEW.finish} to stop asking.`,
        `Check your notes: edit them, leave some out or restore them, and say which job or project each belongs to. Then select ${INTERVIEW.save}. Only your own words are saved, never the questions.`,
        "Review, approve and index the notes file like an uploaded one. A fit check does not use your notes before that.",
        `When the notes are indexed, open the finished interview and select ${INTERVIEW.again} to check the same job description.`,
      ],
    },
    {
      kind: "paragraph",
      text: `Fit Check lists your interviews under ${INTERVIEW.listTitle}. Select Continue to resume one at the waiting question, on any device, or ${INTERVIEW.delete} to remove its questions and answers. Notes you already saved stay in Experience.`,
    },
    {
      kind: "paragraph",
      text: `Your answers are sent to Google Gemini to write the next question. An interview is kept in your workspace until you delete it, or until ${offer.expiryDays} days after your last answer.`,
    },
  ];
}

export const HELP_SECTIONS: readonly HelpSection[] = [
  {
    id: "fit-check",
    title: NAV.fitCheck,
    blocks: [
      {
        kind: "paragraph",
        text: "Fit Check compares a job description with your indexed experience files and cites every match to your own text. Only indexed files are searched: a file still in review is not, and the line under the box says how many are not indexed yet.",
      },
      {
        kind: "steps",
        items: [
          "Open Fit Check and paste the full job description. If the text is very short, such as a job title, Fit Check asks first: Evaluate anyway runs it, Keep editing lets you paste more.",
          `Select ${FIT_CHECK.evaluate}, or press Cmd/Ctrl + Enter on a keyboard. It usually takes 20 to 40 seconds, and ${FIT_CHECK.cancel} stops it.`,
          "Read the verdict first: how many must-haves and nice-to-haves your files cover, and the biggest gap.",
          "Select a fit in the legend under the requirement bar to show only that group; select it again to show every group.",
          "Read each requirement with the quoted evidence behind it, then the reason. Select a gap to jump to its requirement.",
          `Open ${FIT_CHECK.doubleChecked} on a requirement to see what was looked up when its rating was checked a second time, and whether the rating changed.`,
          "Select Open in source on a citation to see the quoted sentence highlighted in its experience file, then Back to report to return.",
          `Select ${FIT_CHECK.newCheck} to start again with an empty job description.`,
          `Reopen an earlier check from the Recent menu. Recent checks are kept in this browser only, and opening one sends no new request.`,
          `Select ${FIT_CHECK.copySummary} to copy the verdict and gaps as plain text, or ${FIT_CHECK.print} for a printable report.`,
        ],
      },
      {
        kind: "terms",
        items: Object.values(FIT_LABEL_DISPLAY).map(({ text, definition }) => ({ term: text, description: definition })),
      },
      {
        kind: "paragraph",
        text: "Ratings below Strong, and Strong ones that depend on linked conditions, are checked a second time by an agent that searches your files again. It can raise, lower or confirm a rating. Long job descriptions have more of these than one check covers, so the must-haves go first.",
      },
      { kind: "paragraph", text: FIT_CHECK.gapsNote },
      { kind: "paragraph", text: "If you change the job description after a report, the report is marked out of date until you select Evaluate again." },
      ...tailoringHelp(RESUME_TAILOR_DEFAULT),
    ],
  },
  {
    id: "experience",
    title: NAV.experience,
    blocks: [
      {
        kind: "paragraph",
        text: "Each experience file moves through six stages before Fit Check can search it.",
      },
      { kind: "terms", items: HOW_IT_WORKS.map((stage) => ({ term: stage.name, description: stage.description })) },
      {
        kind: "paragraph",
        text: `Upload two or more files at once and select ${BATCH.processAll} to extract and parse them one after another. When two or more files are approved, Index all approved indexes them in turn.`,
      },
      {
        kind: "paragraph",
        text: `To bring in an updated CV, choose ${ACTION_LABELS["upload-version"]} from the file's menu. The file keeps its place in the list, and the version that is searchable now stays searchable until the new one is indexed.`,
      },
    ],
  },
  {
    id: "review",
    title: "Reviewing a draft",
    blocks: [
      {
        kind: "paragraph",
        text: "A draft shows your file beside the experiences found in it; on a phone they are the Document and Experiences tabs, and Show source on an evidence item opens its paragraph in place. Nothing becomes searchable until you approve and index it.",
      },
      {
        kind: "steps",
        items: [
          `Select text in the document, then ${REVIEW.attachSelection}, to add it as a source passage for a field or evidence item, or choose ${REVIEW.attachToNewItem} an experience to start a new evidence item from it, which is how an experience with no evidence gets its first. On a touch screen, select text and use the bar that appears under it.`,
          `Or select ${ADD_PASSAGE.label} on an evidence item: ${ADD_PASSAGE.select} lets you pick the sentence in the document, and ${ADD_PASSAGE.choose} picks a paragraph or sentence from a list, by keyboard if you like.`,
          `Resolve each ${REVIEW.unassigned} paragraph: ${REVIEW.addTo} puts it on an experience (or a new one), and ${REVIEW.exclude} leaves it out. When the rest is contact details or filler, Exclude all remaining above the document leaves them all out at once, and Undo brings them back.`,
          `Open each experience card, check its fields and evidence, then tick ${RAIL.markChecked}. The approval checklist asks before you approve with unchecked experiences, so nothing is approved unread by accident.`,
          "Open the extraction warnings, read them, then tick the acknowledgement in the checklist.",
          "Approve when the checklist shows no blockers, then index the approved version.",
        ],
      },
      {
        kind: "terms",
        items: [
          { term: "Unassigned", description: "Text that no experience uses yet. Add it to one or exclude it." },
          { term: REVIEW.structural, description: "A heading or layout line kept for context. It never becomes evidence, so it offers Exclude only." },
          { term: "Excluded", description: "Text you chose to leave out, such as contact details. Undo brings it back." },
        ],
      },
      {
        kind: "terms",
        items: [
          { term: "Arrow keys", description: "Move between highlighted passages in the document; Tab reaches them as one stop." },
          { term: "Cmd/Ctrl + S", description: "Saves the draft." },
          { term: "Cmd/Ctrl + Enter", description: "Approves when the checklist allows it." },
        ],
      },
      {
        kind: "terms",
        items: Object.values(EVIDENCE_KIND_LABELS).map(({ label, hint }) => ({ term: label, description: hint })),
      },
      {
        kind: "paragraph",
        text: `Whose work says who did it: ${Object.values(ATTRIBUTION_LABELS).join(", ")}.`,
      },
      {
        kind: "paragraph",
        text: `If the parse is wrong, fix fields in place, select ${RAIL.removeExperience} on an experience that should not exist (Undo restores it), or choose ${ACTION_LABELS.reparse} from the file's menu to start over.`,
      },
    ],
  },
  {
    id: "troubleshooting",
    title: "When something goes wrong",
    blocks: [
      {
        kind: "terms",
        items: [
          {
            term: "A PDF shows no text",
            description: "Scanned PDFs are pictures of text. Export the file again as a PDF with selectable text, or upload the DOCX instead.",
          },
          {
            term: "Extraction or parsing failed",
            description: `Open the file and select ${ACTION_LABELS["retry-extract"]} or ${ACTION_LABELS["retry-parse"]}. Nothing you approved earlier is lost.`,
          },
          {
            term: "Indexing stopped",
            description: `Indexing stops if you leave the page. Open the file and select ${ACTION_LABELS["continue-indexing"]} to finish; the version searchable before stays searchable meanwhile.`,
          },
          {
            term: "A report finds no evidence",
            description: "Check that at least one file is indexed, and that the job description is the full posting rather than a title. Every requirement then shows Not in your files yet only when your files really do not mention it.",
          },
          {
            term: "An updated CV",
            description: `Use ${ACTION_LABELS["upload-version"]} on the existing file rather than uploading it again, so you do not end up with two copies.`,
          },
        ],
      },
    ],
  },
  {
    id: "settings",
    title: SETTINGS_PAGE.title,
    blocks: [
      {
        kind: "paragraph",
        text: "Change the appearance from the account menu, the round avatar at the right end of the top bar, or on Settings, which the same menu opens.",
      },
      {
        kind: "terms",
        items: [
          { term: SETTINGS_PAGE.options.auto.label, description: "Follows your device's light or dark setting. This is the default." },
          { term: SETTINGS_PAGE.options.light.label, description: SETTINGS_PAGE.options.light.description },
          { term: SETTINGS_PAGE.options.dark.label, description: SETTINGS_PAGE.options.dark.description },
        ],
      },
      {
        kind: "paragraph",
        text: "Your choice applies at once and is saved in this browser only, so another browser or device starts on Auto.",
      },
      {
        kind: "paragraph",
        text: `${SETTINGS_PAGE.reportDetailsLabel} adds the model, prompt versions and retrieval counts under each Fit Check report. It is off by default.`,
      },
    ],
  },
  {
    id: "matching",
    title: NAV.matching,
    blocks: [
      {
        kind: "paragraph",
        text: "A step-by-step explainer shows how a job description is split into requirements, how your indexed passages are found for each one, and how the model is held to citing them.",
      },
      { kind: "link", href: "/how-it-works", text: "Open the explainer" },
    ],
  },
];
