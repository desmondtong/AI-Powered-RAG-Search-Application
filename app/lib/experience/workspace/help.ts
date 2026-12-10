/**
 * Help page content (add-account-settings-and-help, design Decision 6). One section per user-facing feature, in
 * page order. Help describes only behaviour the application has; add a section here when a feature ships.
 *
 * The Experience section is built from `HOW_IT_WORKS`, so the six stage sentences have one source shared with the
 * Fit Check empty state.
 */
import { ACTION_LABELS, FIT_CHECK, HOW_IT_WORKS, NAV, RAIL, REVIEW, SETTINGS_PAGE } from "./copy";
import { ATTRIBUTION_LABELS, EVIDENCE_KIND_LABELS } from "./labels";

export type HelpBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "steps"; items: readonly string[] }
  | { kind: "terms"; items: ReadonlyArray<{ term: string; description: string }> };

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

export const HELP_SECTIONS: readonly HelpSection[] = [
  {
    id: "fit-check",
    title: NAV.fitCheck,
    blocks: [
      {
        kind: "paragraph",
        text: "Fit Check compares a job description with your indexed experience files and cites every match to your own text.",
      },
      {
        kind: "steps",
        items: [
          "Open Fit Check and paste the job description.",
          "Select Evaluate fit, or press Cmd/Ctrl + Enter on a keyboard.",
          "Read the verdict first: how many required and preferred requirements your files cover, and the biggest gap.",
          "Select a fit in the legend under the requirement bar to show only that group; select it again to show every group.",
          "Read each requirement with the quoted evidence behind it, then the reason.",
          "Select Open in source on a citation to see the quoted sentence highlighted in its experience file, then Back to report to return.",
          "Reopen an earlier check from Recent checks. They are kept in this browser only, and opening one sends no new request.",
        ],
      },
      {
        kind: "terms",
        items: [
          { term: "Strong", description: "Your indexed files directly support the requirement." },
          { term: "Partial", description: "Your files support part of the requirement." },
          { term: "Weak", description: "The evidence found is indirect or thin." },
          { term: "Not in your files yet", description: "Nothing in your indexed files supports the requirement." },
        ],
      },
      { kind: "paragraph", text: FIT_CHECK.gapsNote },
      { kind: "paragraph", text: "If you change the job description after a report, the report dims until you select Evaluate again." },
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
    ],
  },
  {
    id: "review",
    title: "Reviewing a draft",
    blocks: [
      {
        kind: "paragraph",
        text: "A draft shows your file beside the experiences found in it; on a phone they are the Document and Experiences tabs. Nothing becomes searchable until you approve and index it.",
      },
      {
        kind: "steps",
        items: [
          `Select text in the document, then ${REVIEW.attachSelection}, to add it as a source span for a field or evidence item.`,
          `Resolve each ${REVIEW.unassigned} block: ${REVIEW.addTo} puts it on an experience (or a new one), and ${REVIEW.exclude} leaves it out.`,
          `Open each experience card, check its fields and evidence, then select ${RAIL.markChecked}. The tally is for you; it never blocks approval.`,
          "Open the extraction warnings, read them, then tick the acknowledgement in the checklist.",
          "Approve when the checklist shows no blockers, then index the approved version.",
        ],
      },
      {
        kind: "terms",
        items: [
          { term: "Unassigned", description: "Text that no experience uses yet. Add it to one or exclude it." },
          { term: "Structural", description: "A heading or label kept for context. It never becomes evidence." },
          { term: "Excluded", description: "Text you chose to leave out, such as contact details. Undo brings it back." },
        ],
      },
      {
        kind: "terms",
        items: Object.values(EVIDENCE_KIND_LABELS).map(({ label, hint }) => ({ term: label, description: hint })),
      },
      {
        kind: "paragraph",
        text: `Attribution says whose work it was: ${Object.values(ATTRIBUTION_LABELS).join(", ")}.`,
      },
      {
        kind: "paragraph",
        text: `If the parse is wrong, fix fields in place, select ${RAIL.removeExperience} on an experience that should not exist (Undo restores it), or choose ${ACTION_LABELS.reparse} from the file's menu to start over.`,
      },
    ],
  },
  {
    id: "settings",
    title: SETTINGS_PAGE.title,
    blocks: [
      {
        kind: "paragraph",
        text: "Open Settings from the account menu, the round avatar at the right end of the top bar.",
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
    ],
  },
];
