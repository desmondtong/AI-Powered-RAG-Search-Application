/**
 * The JD Fit Check copy deck. Components and tests read strings from here so copy changes stay in one place.
 *
 * Every stage-facing string has one of four jobs (tighten-workspace-copy-and-feedback, design Decision 1):
 * - label: names a state. Always shown.
 * - instruction: the next step. Shown only while there is one.
 * - fact: the one state-specific fact worth stating.
 * - explanation: how the product works. Shown only on the Help page and in the Fit Check empty state, never in a
 *   stage helper, row or subtitle. `EXPLANATIONS` lists them so tests can enforce that.
 */

export const PRODUCT_NAME = "JD Fit Check";

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

export const NAV = {
  fitCheck: "Fit Check",
  experience: "Experience",
  howItWorks: "How it works",
  help: "Help",
  /** Help's last section, the way to the RAG explainer now that it is no longer a top-bar destination (F16, F25). */
  matching: "How the matching works",
} as const;

export const ACCOUNT_MENU = {
  /** Accessible name of the avatar when no signed-in identity is available (local runs). */
  anonymousLabel: "Account",
  signedInLabel: (email: string) => `Account: ${email}`,
  settings: "Settings",
  /** Owner service only: the Demo activity page (add-demo-analytics). */
  activity: "Demo activity",
} as const;

/** The owner's Demo activity page (add-demo-analytics, design D9). */
export const ACTIVITY_PAGE = {
  title: "Demo activity",
  rangeLabel: "Range",
  range: (days: number) => `${days} days`,
  rangeCaption: (days: number) => `Last ${days} days. Reload to refresh.`,
  totalsTitle: "Totals",
  totals: {
    visitors: "Visitors",
    fitCheckVisitors: "Tried a fit check",
    ownFileVisitors: "Used their own file",
    signinRefusals: "Turned away",
  },
  sourcesTitle: "Visits by source",
  sourceColumns: { source: "Source", visitors: "Visitors", fitCheck: "Fit check", ownFile: "Own file", latest: "Latest visit" },
  funnelTitle: "Progress",
  funnel: {
    opened: "Opened the demo",
    fit_check: "Ran a fit check",
    uploaded: "Uploaded a file",
    indexed: "Indexed a file",
    fit_check_after_index: "Fit check after an index",
  },
  healthTitle: "Health",
  health: {
    signinRefusals: "Refused sign-ins",
    quotaRefusals: "Quota refusals",
    capRefusals: "Daily-cap refusals",
    errors: "Server errors",
    modelCalls: "Model calls today",
    storage: "Demo storage",
  },
  ofLimit: (used: string, limit: string) => `${used} of ${limit}`,
  latestTitle: "Latest visits",
  latestColumns: {
    time: "Time",
    source: "Source",
    device: "Device",
    os: "System",
    browser: "Browser",
    country: "Country",
    network: "Network",
    step: "Furthest step",
  },
  steps: {
    opened: "Opened",
    fit_check: "Fit check",
    uploaded: "Uploaded",
    parsed: "Parsed",
    indexed: "Indexed",
    fit_check_after_index: "Fit check after index",
  },
  testBadge: "Test",
  empty: (days: number) => `No demo visits in the last ${days} days.`,
  testReminder: "Open the demo with ?ref=test (or any ref starting with test) to keep your own checks out of these figures.",
  attributionPrefix: "IP geolocation by ",
  attributionName: "DB-IP",
  attributionHref: "https://db-ip.com",
  attributionSuffix: ", licensed under CC BY 4.0.",
  loadFailed: "Demo activity could not be loaded. Reload to try again.",
} as const;

export const SETTINGS_PAGE = {
  title: "Settings",
  appearanceTitle: "Appearance",
  appearanceHint: "Saved in this browser only.",
  options: {
    auto: { label: "Auto", description: "Match your device's light or dark setting." },
    light: { label: "Light", description: "Always use the light theme." },
    dark: { label: "Dark", description: "Always use the dark theme." },
  },
  fitCheckTitle: "Fit Check",
  reportDetailsLabel: "Show technical report details",
  reportDetailsHint: "Adds the model, prompt versions and retrieval counts under each report. Saved in this browser only.",
} as const;

export function indexedPill(count: number): string {
  return count === 0 ? "No files indexed" : `${plural(count, "file", "files")} indexed`;
}

/** The phone pill (F5): "3 indexed" in words rather than an icon and a bare number. */
export function indexedShort(count: number): string {
  return count === 0 ? "None indexed" : `${count} indexed`;
}

export const STAGE_NAMES = ["Upload", "Extract", "Parse", "Review", "Approve", "Index"] as const;
export type StageName = (typeof STAGE_NAMES)[number];

/** Explanations: one sentence per stage. Rendered only by the Help page's Experience section and the Fit Check empty state. */
export const HOW_IT_WORKS: ReadonlyArray<{ name: StageName; description: string }> = [
  { name: "Upload", description: "Your file is kept privately and nothing is searchable yet." },
  { name: "Extract", description: "Text is pulled out and frozen as the source of every citation." },
  { name: "Parse", description: "Projects and evidence are proposed, each tied to a sentence in the text." },
  { name: "Review", description: "You check and fix the proposal, keeping only what the file says." },
  { name: "Approve", description: "The reviewed version is frozen; indexing it is a separate step you start." },
  { name: "Index", description: "Its passages are prepared for search and the file becomes searchable in Fit Check, replacing any earlier indexed version." },
];

export const EXPERIENCE_PAGE = {
  title: "Experience",
  howItWorks: "How review works",
  empty: "No experience files yet. Upload one to get started.",
  loadError: "Your experience files could not be loaded.",
} as const;

export const DROP_ZONE = {
  title: "Upload experience file",
  body: "Drop DOCX or selectable-text PDF files here, or browse. Max 10 MB each.",
  /** Touch screens cannot drop files, so the compact chooser only states the formats. */
  bodyTouch: "DOCX or selectable-text PDF, max 10 MB each.",
  browse: "Browse files",
  uploading: "Uploading…",
  accept: ".pdf,.docx",
  tooLarge: "This file is larger than 10 MB. Upload a smaller or split document.",
  batchTitle: "Uploads",
  batchState: { waiting: "Waiting", uploading: "Uploading…", done: "Uploaded", failed: "Not uploaded" },
  batchDone: (uploaded: number, total: number) =>
    uploaded === total
      ? `Uploaded ${total} files. Choose Process all to extract and parse them.`
      : `Uploaded ${uploaded} of ${total} files. Choose Process all to extract and parse the uploaded ones.`,
} as const;

/** "3 experiences · 12 evidence" for an indexed row. */
export function contentCounts(experiences: number, evidence: number): string {
  return `${experiences} ${experiences === 1 ? "experience" : "experiences"} · ${evidence} evidence`;
}

/** "Process all" and "Index all approved" on the Experience list (design D8, F17). */
export const BATCH = {
  processAll: "Process all",
  indexAll: (count: number) => `Index all ${count} approved`,
  processTitle: "Processing",
  indexTitle: "Indexing",
  stop: "Stop",
  stopping: "Stopping after this step…",
  state: {
    waiting: "Waiting",
    extracting: "Extracting…",
    parsing: "Finding projects…",
    indexing: "Indexing…",
    done: "Done",
    failed: "Stopped with an error",
    "not-started": "Not started",
  },
  processDone: (done: number, total: number) => `Processed ${done} of ${total} files. Review each draft next.`,
  indexDone: (done: number, total: number) => `Indexed ${done} of ${total} files.`,
  leaveTitle: "Leave while files are processing?",
  leaveBody: "The file running now finishes its step; the rest wait for you to come back.",
  leave: "Leave",
} as const;

export const ACTION_LABELS = {
  "start-processing": "Start processing",
  "continue-processing": "Continue processing",
  "retry-extract": "Retry extract",
  "retry-parse": "Retry parse",
  "start-review": "Start review",
  "continue-review": "Continue review",
  "index-now": "Index now",
  "continue-indexing": "Continue indexing",
  "retry-index": "Retry indexing",
  "edit-approved": "Edit as new version",
  reparse: "Re-parse into a new draft",
  "download-original": "Download original",
  "inspect-json": "Inspect accepted JSON",
  delete: "Delete",
  "retry-delete": "Retry cleanup",
  "upload-different": "Upload a different file",
  "upload-version": "Upload new version",
  open: "Open",
  refresh: "Refresh state",
} as const;

export type ActionId = keyof typeof ACTION_LABELS;

/** While a new file version goes through the pipeline, the indexed version keeps answering searches (F2). */
export function keptSearchableNote(version: number) {
  return `Version ${version} stays searchable until this version is indexed.`;
}

export const NEW_VERSION = {
  uploading: "Uploading new version…",
  sameFile: "This is already the current file.",
  duplicate: (fileName: string) => `This file is already uploaded as ${fileName}.`,
  openDuplicate: "Open it",
  failed: "The new version could not be uploaded. Check your connection and try again.",
} as const;

/** The Edit control's description: the version note lives here, never in the button label. */
export function editApprovedNote(nextVersion: number) {
  return `Starts a draft for version ${nextVersion}. Your searchable version stays unchanged until the new draft is approved and indexed.`;
}

/** One stage's copy. The keys carry the class: a helper is either an instruction or a fact, never both. */
export interface StageCopy {
  label: string;
  instruction?: string;
  fact?: string;
}

const LEAVE = "You can leave this page.";
const REVIEW_INSTRUCTION = "Check each experience against the source, then approve.";

function draftFact(experiences: number, evidence: number, warnings: number, unassigned: number) {
  const found = `We found ${plural(experiences, "experience", "experiences")} and ${plural(evidence, "evidence item", "evidence items")}`;
  const toCheck = [
    warnings > 0 ? plural(warnings, "extraction warning", "extraction warnings") : null,
    unassigned > 0 ? plural(unassigned, "unassigned block", "unassigned blocks") : null,
  ].filter(Boolean);
  return toCheck.length > 0 ? `${found}, with ${toCheck.join(" and ")} to check.` : `${found}.`;
}

/** Per-state stage copy (design Decision 2). `version` is the approved version number shown in labels. */
export const STAGE_COPY = {
  uploaded: { label: "Uploaded", instruction: "Start processing to read the text." },
  extracting: { label: "Extracting text", instruction: LEAVE },
  extracted: { label: "Text extracted", instruction: "Continue processing to find the projects in it." },
  parsing: { label: "Finding projects and evidence", instruction: LEAVE },
  /** `draftName` is null for a file's first draft: no version exists yet, so none is named. */
  draftNew: (draftName: string | null, counts: { experiences: number; evidence: number; warnings: number; unassigned: number } | null): StageCopy => {
    const label = draftName ? `${draftName} · ready for review` : "Ready for review";
    return counts
      ? { label, fact: draftFact(counts.experiences, counts.evidence, counts.warnings, counts.unassigned) }
      : { label, instruction: REVIEW_INSTRUCTION };
  },
  draftStarted: (draftName: string | null): StageCopy => ({ label: draftName ? `${draftName} · in review` : "In review", instruction: REVIEW_INSTRUCTION }),
  indexedWithDraft: (version: number): StageCopy => ({
    label: `Indexed · version ${version} · new draft in review`,
    fact: "The indexed version stays searchable until the new draft is approved and indexed.",
  }),
  approved: (version: number): StageCopy => ({
    label: `Version ${version} approved · not indexed`,
    instruction: "Index now to make it searchable in Fit Check.",
  }),
  indexing: (version: number | null): StageCopy => ({
    label: version === null ? "Indexing" : `Indexing version ${version}`,
    instruction: "Indexing stopped part-way; continue indexing to finish.",
  }),
  /** `approvedAt` is the searchable version's approval time: stable, unlike the source's last update. */
  indexed: (version: number, onPage: { experiences: number; evidence: number; approvedAt: string | null } | null): StageCopy => ({
    label: `Indexed · version ${version}`,
    fact: onPage
      ? `${plural(onPage.experiences, "experience", "experiences")} and ${plural(onPage.evidence, "evidence item", "evidence items")}${
          onPage.approvedAt ? `, approved ${onPage.approvedAt}` : ""
        }.`
      : undefined,
  }),
  failed: (stage: string): StageCopy => ({ label: `${stage} failed` }),
  cleanupPending: { label: "Deleted · cleanup pending", instruction: "Retry cleanup to remove the stored original." },
  unavailable: { label: "Unavailable", fact: "This file can't be worked on right now." },
} as const;

/** The review instruction, also used as the file page's guidance while the review workspace is open. */
export const REVIEW_GUIDANCE = REVIEW_INSTRUCTION;

/** Explanation sentences that must never appear in a stage helper, row or subtitle. */
export const EXPLANATIONS: readonly string[] = [
  ...HOW_IT_WORKS.map((stage) => stage.description),
  "Indexing prepares embeddings",
  "cites exact sentence spans",
  "Nothing is searchable until you approve",
  "Each one moves through six stages",
];

export const PROCESSING = {
  extracting: "Step 1 of 2 · extracting",
  parsing: "Step 2 of 2 · parsing",
  leave: LEAVE,
  alreadyRunning: "This stage is already running elsewhere. Showing its latest state.",
} as const;

/** Transient outcome notices (design Decision 5). Success and information only; errors stay on the page. */
export const NOTICES = {
  draftSaved: "Draft saved.",
  approved: (version: number | null) => (version === null ? "Version approved." : `Version ${version} approved.`),
  searchable: (version: number | null) =>
    version === null ? "The file is searchable in Fit Check." : `Version ${version} is searchable in Fit Check.`,
  /** The searchable notice's action: the only shortcut from an indexing outcome to Fit Check. */
  tryJd: "Try a job description",
  draftCreated: (version: number) => `Draft for version ${version} created.`,
  experienceRemoved: "Experience removed.",
  evidenceRemoved: "Evidence removed.",
  spanRemoved: "Passage removed.",
  excludedMany: (count: number) => `Excluded ${plural(count, "paragraph", "paragraphs")}.`,
  undo: "Undo",
  uploaded: (fileName: string) => `Uploaded ${fileName}.`,
  deleted: (fileName: string) => `Deleted ${fileName}.`,
  deletedPending: (fileName: string) => `Deleted ${fileName}; the stored original is still to be removed.`,
} as const;

export const GATE = {
  title: "Before you can approve",
  warnings: (count: number) => `I've read the ${plural(count, "extraction warning", "extraction warnings")}`,
  unassignedBlocks: (count: number) => `${plural(count, "paragraph", "paragraphs")} not used yet`,
  unassignedHint: "Add each one to an experience or exclude it.",
  missingSpans: (count: number) =>
    `${plural(count, "evidence item", "evidence items")} ${count === 1 ? "needs" : "need"} a source passage`,
  fieldErrors: (count: number) => `${count} fields need fixing`,
  nothingToIndex: "Nothing to index: keep at least one evidence item",
  footer: (version: number) => `Approving freezes version ${version}. Indexing is a separate step you start yourself.`,
  approveLocked: (remaining: number) => `Approve · ${plural(remaining, "item", "items")} left`,
  saveAndApprove: "Save & approve",
  approve: "Approve",
  saving: "Saving…",
  approving: "Approving…",
  staleVersion: "This draft changed since you opened it. Reload the current draft before approving.",
  reload: "Reload draft",
  goToFirst: "Go to the first one",
  showWhere: "Show where",
  // One headline per review state (round-3 re-critique F3): blocked, unchecked or ready.
  nothingBlocks: (unchecked: number) => `Nothing blocks approval · ${plural(unchecked, "experience", "experiences")} not checked yet`,
  noBlockersBody: "Check each experience against its source, then approve.",
  readyToApprove: "Ready to approve · every experience checked",
  readyBody: "Each experience is checked against its source.",
  howToReview: "How to review",
  showWarnings: (count: number) => `Read the ${plural(count, "warning", "warnings")}`,
  readFirst: "Open the warnings to tick this.",
  checkedTally: (checked: number, total: number) => `${checked} of ${total} checked`,
  left: (count: number) => `${count} left`,
  progressLabel: "Review progress",
  confirmUncheckedTitle: (count: number) => `Approve without checking ${plural(count, "experience", "experiences")}?`,
  confirmUncheckedBody: "Checking each experience against its source is how you know the draft says what your file says. You can still approve now.",
  approveAnyway: "Approve anyway",
  keepReviewing: "Keep reviewing",
  approveHint: "Cmd/Ctrl + Enter",
} as const;

/** Skip links and shortcut hints in review (F15). */
export const SKIP = {
  label: "Skip links",
  experiences: "Skip to experiences",
  checklist: "Skip to checklist",
  saveHint: "Cmd/Ctrl + S",
} as const;

export const RAIL = {
  collapseAll: "Collapse all",
  expandAll: "Expand all",
  checked: "Checked",
  markChecked: "Checked against source",
  removeExperience: "Remove experience",
  type: "Type",
  newExperience: "New experience…",
  needsSpan: (count: number) => `${count} ${count === 1 ? "needs" : "need"} a passage`,
  errors: (count: number) => `${count} error${count === 1 ? "" : "s"}`,
  sameAsSource: "Same as its source",
  removed: (title: string) => `Removed ${title}`,
  undoRemoval: "Undo",
  confirmRemoveTitle: (title: string, evidence: number) => `Remove ${title} and its ${plural(evidence, "evidence item", "evidence items")}?`,
  confirmRemoveBody: "You can undo this until you save the draft.",
  confirmRemove: "Remove",
  keep: "Keep it",
} as const;

export const REVIEW_TABS = {
  label: "Review sections",
  readLabel: "Approved version sections",
  document: "Document",
  experiences: "Experiences",
  checklist: "Checklist",
} as const;

/** The keyboard passage picker (design D3, F3). */
/** One "Add passage" menu per evidence item (F20). */
export const ADD_PASSAGE = {
  label: "Add passage",
  select: "Select in document",
  choose: "Choose from list",
} as const;

export const PICKER = {
  title: "Choose a source passage",
  description: (item: string) => `For: ${item}`,
  filter: "Filter paragraphs",
  keys: "Up and Down move, Right shows sentences, Enter attaches.",
  treeLabel: "Paragraphs and sentences",
  paragraph: (number: number) => `Paragraph ${number}`,
  sentence: (number: number) => `Sentence ${number}`,
  attachParagraph: "Attach paragraph",
  attachSentence: "Attach sentence",
  cancel: "Cancel",
  noMatch: "No paragraph matches this filter.",
} as const;

export const MISSING_SPAN = {
  body: "No source passage. Add the sentence in the document that says this, or remove the item.",
  remove: "Remove",
} as const;

export const REVIEW = {
  saveDraft: "Save draft",
  saving: "Saving…",
  unsaved: "Unsaved changes",
  saved: "All changes saved",
  documentTitle: "Source document",
  railTitle: "Experiences",
  unassigned: "unassigned",
  attachSelection: "Attach selection",
  selectWithinBlock: "Select text within one paragraph. Add further passages one paragraph at a time.",
  attachToItem: "Add to evidence item",
  attachToNewItem: "Or start a new evidence item in",
  noAttachTargets: "There are no experiences to attach this to.",
  addSpan: "Add passage",
  showSource: "Show source",
  hideSource: "Hide source",
  selectFirst: "Select text in one paragraph of the document first.",
  selectionBar: "Selected text",
  attachTo: "Attach to …",
  removePassage: (label: string) => `Remove passage from ${label}`,
  sourcePassages: "Source passages",
  selectionHint: "Select the sentence in the document that supports this item, then choose Add passage.",
  cancel: "Cancel",
  noSpan: "(no passage)",
  sourceLink: (blockLabel: string) => `Source: ${blockLabel}`,
  fromSource: (blockNumber: number) => `from source, paragraph ${blockNumber}`,
  noDraft: "There is no draft to review for this file.",
  structural: "Heading or layout",
  excluded: "excluded",
  addTo: "Add to …",
  exclude: "Exclude",
  excludeAll: (count: number) => `Exclude all remaining (${count})`,
  undoExclusion: "Undo exclusion",
  addToTitle: (blockLabel: string) => `Add ${blockLabel} to an experience`,
  addToExperience: "Experience",
  addToKind: "Type",
  addToAttribution: "Whose work",
  addToStatus: "Status",
  kind: "Type",
  attribution: "Whose work",
  status: "Status",
  editItem: "Edit",
  doneItem: "Done",
  technicalDetails: "Technical details",
  showAcceptedJson: "Show accepted JSON",
  addToConfirm: "Add evidence",
  skills: "Skills",
  noSkills: "None listed",
  notSearchable: "not searchable",
  notSearchableFact: (count: number) => `${count} ${count === 1 ? "paragraph is" : "paragraphs are"} not searchable.`,
} as const;

/** Card title when an experience has no title of its own. */
export const UNTITLED_EXPERIENCE = {
  project: "Untitled project",
  "general-experience": "General experience",
  education: "Untitled education",
} as const;

export function indexingProgress(prepared: number, total: number) {
  return `Making it searchable · ${prepared} of ${total} passages ready`;
}

export const INDEXING = {
  keepOpen: "Keep this page open until it finishes.",
  stalled: "Indexing stopped making progress. Choose Continue indexing to try again.",
  starting: "Making it searchable · preparing passages",
  progressLabel: "Passages ready",
} as const;

export function conflictCopy(input: { latest: number | null; notIndexed: number | null; searchable: number | null }) {
  const latest = input.latest === null ? "a newer version" : `version ${input.latest}`;
  const notIndexed = input.notIndexed === null ? "the version you started" : `version ${input.notIndexed}`;
  const searchable =
    input.searchable === null
      ? "No version is searchable in Fit Check yet."
      : `Version ${input.searchable} is still the one Fit Check searches.`;
  return {
    title: "A newer approved version exists.",
    body: `${capitalise(latest)} was approved after this indexing started, so ${notIndexed} was not indexed. The state below has been refreshed. ${searchable}`,
    searchableNow: input.searchable === null ? "Searchable now · none" : `Searchable now · version ${input.searchable}`,
    latestApproved: input.latest === null ? "Latest approved · unknown" : `Latest approved · version ${input.latest}`,
    notIndexedFact: input.notIndexed === null ? "Not indexed · superseded" : `Not indexed · version ${input.notIndexed} (superseded)`,
    indexLatest: input.latest === null ? "Index latest version" : `Index version ${input.latest}`,
    lookFirst: input.latest === null ? "Look at the latest version first" : `Look at version ${input.latest} first`,
  };
}

export const CONFLICT = {
  refreshFailed: (message: string) => `The state could not be refreshed: ${message} Indexing stays stopped until a refresh succeeds.`,
  refresh: "Refresh state",
} as const;

export const DELETE_CONFIRM = {
  title: (fileName: string) => `Delete ${fileName}?`,
  body: "The file stops being searchable in Fit Check immediately. Its review history and the original upload are removed.",
  confirm: "Delete file",
  retryTitle: "Retry storage cleanup?",
  retryBody: "The file is already not searchable. This retries removing the stored original.",
  retryConfirm: "Retry cleanup",
  cancel: "Cancel",
} as const;

/** The in-page confirmation shown when an in-app link is activated while the draft has unsaved edits. */
export const LEAVE_GUARD = {
  title: "Leave without saving?",
  body: "This draft has unsaved changes.",
  leave: "Leave without saving",
  save: "Save and leave",
  stay: "Stay",
  saving: "Saving…",
  indexingTitle: "Leave while indexing?",
  indexingBody: "Indexing stops when you leave. Come back and choose Continue indexing to finish.",
  indexingLeave: "Leave",
} as const;

export const SEARCHABLE_PANEL = {
  title: "Searchable now",
  body: (version: number) => `Version ${version} is searchable in Fit Check.`,
  action: "Try a job description",
  dismiss: "Dismiss",
} as const;

export const FAILURE = {
  fallback: "Something went wrong in this stage.",
  details: "Details",
  code: (code: string) => `Error code: ${code}`,
  copy: "Copy code",
  copied: "Copied",
} as const;

export const CITATION = {
  differentVersion:
    "This citation comes from a version whose text isn't shown here, so it can't be highlighted. The quoted text is:",
  highlighted: "Cited passage highlighted below.",
  citedFor: "Cited for",
  backToReport: "Back to report",
  backToFitCheck: "Back to Fit Check",
} as const;

export const FIT_CHECK = {
  title: "Fit Check",
  emptyTitle: "Fit Check needs at least one indexed experience file",
  emptyBody:
    "Upload a DOCX or PDF that describes your projects. You'll review what we find in it, approve it, and index it. About ten minutes the first time. After that, paste any job description here.",
  emptyAction: "Upload experience file",
  gapsNote:
    "A gap means your indexed files don't say it, not that you can't do it. If you have done it and it belongs in a file you already indexed, such as your CV, update that file, open it here and choose Upload new version. If it's a different document, upload it as a new file.",
  diagnosticsSummary: "Report details · model, prompt versions, retrieval counts",
  recent: (count: number) => `Recent (${count})`,
  recentTitle: "Recent checks",
  recentNote: "Kept in this browser only.",
  recentClear: "Clear all",
  recentClearConfirm: (count: number) => `Clear all ${count} recent ${count === 1 ? "check" : "checks"}?`,
  recentClearBody: "They are removed from this browser. Reports are not stored anywhere else.",
  recentRemove: "Remove check",
  recentRemoved: "Check removed.",
  newCheck: "New check",
  edit: "Edit",
  staleNote: "This report is for the previous job description. Evaluate again to update it.",
  evaluate: "Evaluate fit",
  evaluating: "Evaluating…",
  usualWait: "Usually 20–40 seconds",
  cancel: "Cancel",
  copySummary: "Copy summary",
  copied: "Summary copied.",
  copyFailed: "Could not copy. Select the report text instead.",
  print: "Print",
  meaningsTitle: "What these mean",
  doubleChecked: "Double-checked",
  gapsLinkHint: "Go to requirement",
  evaluateAgain: "Evaluate again",
  howItWorks: "How Fit Check works",
  shortTitle: "This looks like a title, not a full job description",
  shortBody: "A full description gives a more useful report.",
  evaluateAnyway: "Evaluate anyway",
  keepEditing: "Keep editing",
  stillHere: "Your job description is still here.",
} as const;

/** Resume bullets drafted from a report. */
export const TAILORING = {
  title: "Resume bullets",
  offerBody: "Two AI agents work on this: one drafts bullets from your approved files, the other checks every claim against them. Only bullets that pass are shown as ready.",
  draft: "Draft resume bullets",
  again: "Draft again",
  drafting: "Drafting and checking bullets…",
  usualWait: "Usually 10 to 30 seconds. You can keep reading the report.",
  cancel: "Cancel",
  cancelled: "Drafting cancelled.",
  retry: "Try again",
  failedTitle: "No bullets were drafted",
  keptTitle: "Drafting again failed. Your earlier bullets are still here.",
  readFirst: "Read each bullet before you use it. AI wrote them, and the check can miss something.",
  keptNote: "Kept in this browser only.",
  partial: "Time ran out, so some bullets were not finished.",
  nothing: "There is nothing to draft from. The passages this report cites are no longer in your active files. Evaluate the job description again.",
  noneReady: "No bullet passed the check this time.",
  stale: (count: number) =>
    count === 1
      ? "1 passage in this report comes from a file that has changed since, so it was not used. Evaluate again to include the new version."
      : `${count} passages in this report come from files that have changed since, so they were not used. Evaluate again to include the new versions.`,
  answers: "Answers:",
  sources: (count: number) => `Sources (${count})`,
  uncoveredTitle: "Not covered by a bullet",
  leftOut: (count: number) => `Left out (${count})`,
  leftOutNote: "These drafts did not pass the check. Do not use them as they are.",
  copy: "Copy",
  copyBullet: (text: string) => `Copy bullet: ${text}`,
  copyAll: "Copy all",
  copied: "Bullet copied.",
  copiedAll: (count: number) => `${count} ${count === 1 ? "bullet" : "bullets"} copied.`,
  copyFailed: "Could not copy. Select the text instead.",
  untitled: "Other experience",
} as const;

/** Interviews about gaps: the offer on a report, the list on Fit Check, the interview page and the notes check. */
export const INTERVIEW = {
  offerTitle: "Have you done some of these?",
  offerBody: "Your files don't fully show every requirement. Answer a few questions about the gaps, and your answers become notes you can add to your files.",
  offerAction: "Choose what to talk about",
  chooseTitle: "What should the interview cover?",
  chooseNote: "Your answers are processed by an external AI model (Google Gemini), so leave out anything confidential.",
  chosen: (count: number, max: number) => `Choose up to ${max}. ${count} chosen.`,
  start: "Start interview",
  starting: "Preparing the first question…",
  cancel: "Cancel",
  listTitle: "Your interviews",
  listFailed: "Your interviews could not be loaded.",
  untitled: "Untitled job",
  delete: "Delete",
  deleteTitle: "Delete this interview?",
  deleteBody: "Its questions and answers are removed for good. Notes you already saved from it stay in Experience.",
  deleteFailed: "The interview could not be deleted. Try again.",
  deleted: "Interview deleted.",
  title: "Interview",
  ownWords: "Only your own words are saved. A gap is fine: if you don't have something, say so and we move on.",
  exchange: "Exchange so far",
  earlier: (count: number) => `Earlier requirements · ${count} ${count === 1 ? "answer" : "answers"}`,
  answerLabel: "Your answer",
  send: "Send answer",
  noExperience: "I don't have this",
  skip: "Skip",
  finish: "Finish",
  waiting: "Preparing the next question…",
  replies: { no_experience: "I don't have this.", skip: "Skipped.", finish: "Finished the interview." },
  sendFailed: "Your text is still here. Trying again never records it twice.",
  retry: "Try again",
  alreadyAnswered: "This question was already answered, perhaps in another tab. This is where the interview is now.",
  textKept: "What you typed is still in the box.",
  dropTitle: "Continue without what you typed?",
  dropBody: "The text in the box has not been sent.",
  drop: "Continue without it",
  keepWriting: "Keep writing",
  leaveTitle: "Leave without sending?",
  leaveBody: "What you typed has not been sent. The interview itself is saved, and you can continue it from Fit Check.",
  leaveNotesTitle: "Leave without saving your notes?",
  leaveNotesBody: "Your changes here are not saved. Your answers are, and you can come back to them from Fit Check.",
  leave: "Leave",
  notFoundTitle: "Interview not found",
  notFoundBody: "It may have been deleted, or it expired.",
  toFitCheck: "Go to Fit Check",
  failedTitle: "This interview can't be continued",
  failedBody: "The app has changed since it was saved, and there are no answers to keep. You can delete it from Fit Check and start another.",
  notesTitle: "Check your notes",
  notesBody: "These are your answers in your own words. Edit them, leave some out, and say which job or project each belongs to. Nothing is saved until you choose Save notes.",
  about: "About",
  noGroup: "No job or project named",
  otherGroup: "Other jobs or projects",
  noteLabel: "Note",
  contextLabel: "Job or project",
  contextNone: "Not named",
  contextOther: "Another one…",
  nameLabel: "Name of the job or project",
  leaveOut: "Leave out",
  restore: "Restore",
  leftOut: { no_experience: "Left out, because you later said you don't have this.", not_useful: "Left out, because it did not seem to say what you did.", you: "Left out." },
  unclear: "This may be unclear without its question. Complete it, or leave it out.",
  asked: "The question was:",
  outcomesTitle: "Not in your notes",
  outcomes: { no_experience: "You don't have this", skipped: "Skipped", not_reached: "Not asked about", open: "Not finished", answered: "Answered" },
  save: "Save notes",
  saveNothing: "Finish without saving",
  saving: "Saving…",
  saved: "Notes saved.",
  saveNext: "Next, the notes are read like an uploaded file, and you review and approve them. Fit Check uses them once they are indexed.",
  fixFirst: "Some notes need a change before you can save.",
  reviewTitle: "Your notes are saved",
  reviewBody: "Fit Check uses them once you have reviewed, approved and indexed them.",
  openNotes: "Open the notes file",
  finishedTitle: "This interview is finished",
  finishedWithNotes: "Your notes went through review, so Fit Check now searches them unless you deleted the file. Evaluate the same job description again to see what changed.",
  again: "Evaluate again",
  finishedWithout: "No notes were saved, so nothing changed in your files.",
  againFilled: "The job description from your interview is filled in. Evaluate it when you are ready.",
  againGone: "This browser no longer has the job description from that interview. Paste it again to evaluate it with your new notes.",
} as const;

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "just now", "5 min ago", "3 h ago", "2 days ago", then the date; for recent-check entries (D5). */
export function formatRelativeTime(value: string | null | undefined, now: number = Date.now()): string {
  if (!value) return "";
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return value;
  const minutes = Math.round((now - time) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return new Date(time).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** "Nov 14, 2026, 3:05 PM" in the viewer's locale and zone; falls back to the raw value. */
export function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export function formatFileSize(bytes: number | undefined): string {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function fileTypeLabel(fileType: string | undefined, fileName: string): string {
  const extension = fileName.split(".").pop()?.toUpperCase();
  if (extension === "DOCX" || extension === "PDF") return extension;
  if (fileType?.includes("pdf")) return "PDF";
  if (fileType?.includes("word")) return "DOCX";
  return extension ?? "File";
}

/** Public demo service only (add-public-demo-workspaces, design D9). The owner service renders none of this. */
export const DEMO = {
  bannerLabel: "Demo",
  banner:
    "You're in a private demo workspace that only you can see. It starts with a fictional sample profile. We keep anonymous usage stats (device, country, network), never your IP address.",
  expires: (when: string) => `It is deleted ${when}.`,
  expiredNotice: "Your previous demo workspace expired, so you have a new one with the sample profile.",
  dismiss: "Dismiss",
  visitor: "Demo visitor",
  uploadNotice: "Don't upload confidential documents: files are processed by an external AI model (Google Gemini).",
  /** Replace the drop zone's 10 MB limit, which the demo lowers to 2 MB. */
  body: "Drop DOCX or selectable-text PDF files here, or browse. Max 2 MB each.",
  bodyTouch: "DOCX or selectable-text PDF, max 2 MB each.",
  sampleFile: "Use a sample file",
  sampleFileName: "upload-sample.docx",
  sampleFailed: "The sample file could not be loaded. Try again.",
} as const;
