/**
 * The page's visual vocabulary (design D3): one colour, shape and label per kind of data object, read by the legend
 * and every figure so a treatment can never differ between figures. Colours are Tailwind utilities mapped to the
 * Porcelain & Cobalt tokens, so both themes work. Colour is never the only cue: each kind also has a shape and a
 * short tag shown on the object.
 */
export type ObjectKind =
  | "source-block"
  | "evidence-item"
  | "parent"
  | "child-chunk"
  | "embedding-vector"
  | "requirement"
  | "passage-handle"
  | "citation";

export type ObjectShape = "document-tab" | "rounded" | "frame" | "card" | "circle" | "pill" | "tag" | "quote";

export interface ObjectTreatment {
  kind: ObjectKind;
  label: string;
  /** Short tag drawn on or next to the object, such as "b3" or "E1". */
  tag: string;
  shape: ObjectShape;
  /** Fill/background utility. */
  wash: string;
  /** Border utility. */
  border: string;
  /** Text utility for the tag. */
  text: string;
  /** SVG fill and stroke as CSS variables, for figures drawn in SVG. */
  svgFill: string;
  svgStroke: string;
  description: string;
}

export const VOCABULARY: Record<ObjectKind, ObjectTreatment> = {
  "source-block": {
    kind: "source-block",
    label: "Source block",
    tag: "b",
    shape: "document-tab",
    wash: "bg-subtle",
    border: "border-hairline-strong",
    text: "text-ink-secondary",
    svgFill: "var(--subtle)",
    svgStroke: "var(--hairline-strong)",
    description: "A paragraph of the file, kept word for word, with a stable ID.",
  },
  "evidence-item": {
    kind: "evidence-item",
    label: "Evidence item",
    tag: "ev",
    shape: "rounded",
    wash: "bg-evidence-wash",
    border: "border-evidence-border",
    text: "text-evidence-text",
    svgFill: "var(--evidence-wash)",
    svgStroke: "var(--evidence-border)",
    description: "A reviewed claim with a kind (contribution, outcome …) and an exact source span.",
  },
  parent: {
    kind: "parent",
    label: "Parent",
    tag: "P",
    shape: "frame",
    wash: "bg-sand-wash",
    border: "border-sand-border",
    text: "text-sand-label",
    svgFill: "var(--sand-wash)",
    svgStroke: "var(--sand-border)",
    description: "One experience's source spans joined in document order: the context around its chunks.",
  },
  "child-chunk": {
    kind: "child-chunk",
    label: "Child chunk",
    tag: "c",
    shape: "card",
    wash: "bg-card",
    border: "border-cobalt",
    text: "text-cobalt",
    svgFill: "var(--card)",
    svgStroke: "var(--cobalt)",
    description: "A small span that is embedded and searched, and whose exact text is what gets cited.",
  },
  "embedding-vector": {
    kind: "embedding-vector",
    label: "Embedding vector",
    tag: "v",
    shape: "circle",
    wash: "bg-cobalt",
    border: "border-cobalt",
    text: "text-on-cobalt",
    svgFill: "var(--cobalt)",
    svgStroke: "var(--cobalt)",
    description: "1,536 numbers that place a chunk's meaning in space; similar meanings sit close together.",
  },
  requirement: {
    kind: "requirement",
    label: "Requirement",
    tag: "R",
    shape: "pill",
    wash: "bg-amber-wash",
    border: "border-amber-border",
    text: "text-amber-text",
    svgFill: "var(--amber-wash)",
    svgStroke: "var(--amber-border)",
    description: "One thing the job description asks for, with a category, key terms and a search query.",
  },
  "passage-handle": {
    kind: "passage-handle",
    label: "Passage handle",
    tag: "E",
    shape: "tag",
    wash: "bg-raised",
    border: "border-ink-secondary",
    text: "text-ink",
    svgFill: "var(--raised)",
    svgStroke: "var(--ink-secondary)",
    description: "A short name such as E1 that the judge must cite instead of quoting text itself.",
  },
  citation: {
    kind: "citation",
    label: "Citation",
    tag: "“”",
    shape: "quote",
    wash: "bg-green-wash",
    border: "border-green-border",
    text: "text-green",
    svgFill: "var(--green-wash)",
    svgStroke: "var(--green-border)",
    description: "A handle resolved back to file, revision and span; its quote is the chunk's exact text.",
  },
};

export const OBJECT_KINDS = Object.keys(VOCABULARY) as ObjectKind[];

/** The running example is always outlined in cobalt and tagged "example", in every figure. */
export const RUNNING_MARK = {
  ring: "ring-2 ring-cobalt ring-offset-2 ring-offset-card",
  svgStroke: "var(--cobalt)",
  tag: "example",
} as const;
