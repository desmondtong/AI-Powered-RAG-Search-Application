/**
 * Copy for the "How it works" page (design D1). Every sentence describes behaviour the application has; numbers come
 * from `numbers.ts`, which the drift test keeps equal to the pipeline. Plain data, safe to ship to the browser.
 */
import { EXPLAINER_NUMBERS as N, formatNumber } from "./numbers";

export type ActId = "ingest" | "index" | "retrieve";

export type FigureId =
  | "extraction"
  | "quote-resolution"
  | "review-schematic"
  | "chunking"
  | "embedding-text"
  | "embedding-space"
  | "eligibility"
  | "requirements"
  | "hybrid-search"
  | "context-packing"
  | "facts"
  | "validation"
  | "open-in-source";

export const PAGE = {
  title: "How it works",
  intro:
    "Follow one sentence from an uploaded file to a cited Fit Check claim, through every step of the retrieval-augmented generation (RAG) pipeline.",
  overviewTitle: "The pipeline at a glance",
  overviewHint: "Select a stage to jump to it.",
  legendTitle: "How to read the figures",
  legendHint: "Each kind of object keeps the same colour, shape and tag in every figure. The running example is outlined and tagged “example”.",
  miniMapTitle: "Acts",
  runningLabel: "The running example",
  inTheCode: "In the code",
  goDeeper: "Go deeper",
  misconception: "Common misconception",
  syntheticNote: "Every figure uses synthetic data bundled with the app. Nothing on this page reads your files.",
} as const;

/** The overview map: the pipeline stages in order, each linking to where it is explained. */
export const STAGES: ReadonlyArray<{ id: string; label: string; anchor: string; act: ActId }> = [
  { id: "extract", label: "Extract", anchor: "extract", act: "ingest" },
  { id: "parse", label: "Parse", anchor: "parse", act: "ingest" },
  { id: "review", label: "Review", anchor: "review", act: "ingest" },
  { id: "index", label: "Index", anchor: "chunking", act: "index" },
  { id: "search", label: "Search", anchor: "hybrid-search", act: "retrieve" },
  { id: "judge", label: "Judge", anchor: "judge", act: "retrieve" },
  { id: "cite", label: "Cite", anchor: "cite", act: "retrieve" },
];

export interface FigureCopy {
  title: string;
  /** One caption per step; a figure with one step is driven by its controls instead. */
  steps: readonly string[];
}

export const FIGURES: Record<FigureId, FigureCopy> = {
  extraction: {
    title: "From a file to source blocks",
    steps: [
      "You upload a DOCX or a PDF with selectable text. The original bytes go to private storage and never change.",
      "The text is pulled out in reading order. Nothing has been interpreted yet.",
      "The text is cut into ordered source blocks, usually one per paragraph, and each gets a stable ID: b1, b2, …",
      "The blocks are frozen. From here on, every field, chunk and citation points into them as { block, start, end }.",
    ],
  },
  "quote-resolution": {
    title: "A model quote becomes an exact span",
    steps: [
      "The parse model must back every field and evidence item with a quote from a named block. It returns text, not offsets.",
      "Exact match: the quote is found in the block, so the span is the block's own characters at that position.",
      "Normalised match: the quote only matches after folding curly quotes, dashes and runs of spaces. The span still covers the block's original text.",
      "No match: the reference falls back to the whole block and the reviewer is warned. The model's wording is never used as the span.",
    ],
  },
  "review-schematic": {
    title: "Every block accounted for, then frozen",
    steps: [
      "After parsing, each block is cited by a field or evidence item, marked structural (a title or heading), excluded on purpose, or left unassigned.",
      "Unassigned blocks block approval. Each one is either added to an experience as a new evidence item or excluded.",
      "When no block is unassigned, approval unlocks.",
      "Approval freezes the content and records its hash. Any later edit starts a new draft instead of changing this version.",
    ],
  },
  chunking: {
    title: "Parent and child chunks",
    steps: [
      "Move the target size. Each evidence item's span becomes one or more child chunks; a span no longer than the maximum stays whole, and a longer one is cut at the latest natural break before the target.",
    ],
  },
  "embedding-text": {
    title: "What is embedded vs. what is cited",
    steps: [
      "Each chunk has two texts. The embedding text adds short headers from reviewed fields so search understands the context. The cited text is the source sentence alone, untouched.",
    ],
  },
  "embedding-space": {
    title: "Meaning as position",
    steps: [
      "Every chunk becomes a vector of 1,536 numbers. Choose a query: the highlighted passages are its nearest neighbours by cosine similarity.",
    ],
  },
  eligibility: {
    title: "What search can see",
    steps: [
      "Search follows one chain: a live file, its active indexed revision, that revision's parents, their chunks. Choose a scenario to see what leaves the chain.",
    ],
  },
  requirements: {
    title: "A job description becomes typed requirements",
    steps: [
      "The job description arrives as plain text, wrapped and passed to the model as data.",
      "A model call splits it into distinct requirements, each with an importance: required or preferred.",
      "Each requirement gets a category, up to five key terms copied exactly from the JD, and a retrieval query. Years requirements also name the skill and the minimum.",
      "The injected line is treated as text inside the job description, not as an instruction, so it produces no requirement and changes no label.",
    ],
  },
  "hybrid-search": {
    title: "Two rankings, fused",
    steps: [
      "Pick a requirement, change k or switch off the keyword side, and watch the fused order. A passage's fused score is the sum over sides of 1 / (k + rank).",
    ],
  },
  "context-packing": {
    title: "Packing experiences into the context budget",
    steps: [
      "Move the budget. Experiences are packed round by round: every requirement gets its best experience before any gets its second.",
    ],
  },
  facts: {
    title: "Years computed in code, not by the model",
    steps: [
      "Every experience whose approved technologies or skills name TypeScript is placed on a timeline.",
      "Overlapping months are counted once, and a period still running counts up to today.",
      "A period that cannot be read as dates, such as “a few years”, is left out and counted as unknown.",
      "The total is compared with the requirement's minimum. Below it, the label cannot be strong.",
    ],
  },
  validation: {
    title: "Deterministic checks on every claim",
    steps: [
      "A valid claim: strong, citing E1, which was sent to the judge. It is kept as generated.",
      "An unknown handle: E9 was never sent, so it is dropped. With no valid citation left, the partial label becomes missing.",
      "No citation at all: a positive label needs at least one valid handle, so this strong label becomes missing.",
      "An uncited mention: the rationale names E2 but cites only E1, so the rationale is replaced and the label drops to weak.",
      "Below the minimum: the computed total (7.4 years) is under the required 8, so strong is capped at partial.",
    ],
  },
  "open-in-source": {
    title: "From a handle back to the sentence",
    steps: [
      "The report shows a claim citing a handle.",
      "The handle resolves to its passage: file, revision, experience, evidence item and { block, start, end }.",
      "Open in source opens the file's page for that revision.",
      "The cited sentence is highlighted, but only if the text at those offsets still equals the quote.",
    ],
  },
};

export interface ActSection {
  id: string;
  title: string;
  paragraphs: readonly string[];
  figure?: FigureId;
  callout?: { wrong: string; right: string };
  deeper?: { title: string; paragraphs: readonly string[] };
}

export interface ActCopy {
  id: ActId;
  kicker: string;
  title: string;
  lede: string;
  sections: readonly ActSection[];
  inTheCode: ReadonlyArray<{ path: string; note: string }>;
}

export const ACTS: readonly ActCopy[] = [
  {
    id: "ingest",
    kicker: "Act I",
    title: "Ingest",
    lede: "Turn a file into reviewed, source-grounded evidence. Nothing here is searchable yet.",
    sections: [
      {
        id: "extract",
        title: "Extract",
        paragraphs: [
          "RAG systems are only as trustworthy as their sources, so the first step keeps the source exactly as written. The file's text is split into ordered blocks, and those blocks never change afterwards.",
        ],
        figure: "extraction",
        deeper: {
          title: "Why not just keep the whole text?",
          paragraphs: [
            "Stable block IDs give every later object an address. A span is { block_id, start, end }, so a citation can always be checked against the retained text, even after re-indexing.",
            "PDF text comes from Poppler's pdftotext when it is installed, with pdf2json as a fallback; DOCX text comes from mammoth. Each extraction is stored with a text hash and parser version.",
          ],
        },
      },
      {
        id: "parse",
        title: "Parse",
        paragraphs: [
          "A Gemini call reads the blocks and proposes structured experiences: a project, general experience or education entry with source-backed fields (title, organization, role, period, technologies) and evidence items of kinds such as contribution, decision and outcome, each listing the skills its text names.",
          "The model must account for every block, either citing it or marking it structural or excluded. If blocks are still unaccounted for, one bounded gap-check call tries to place them.",
        ],
        figure: "quote-resolution",
        callout: {
          wrong: "The model writes the quote that ends up in a citation.",
          right: "The model only points at text. Code resolves each pointer to the block's own characters, so a citation can never contain words the file does not.",
        },
        deeper: {
          title: "Resolution order",
          paragraphs: [
            "A reference without a quote means the whole block. With a quote, the resolver tries an exact match, then the first of several exact matches, then a match after folding typographic quotes, dashes, non-breaking spaces and runs of whitespace, and finally the whole block. All but the first add a parsing warning naming the field, so the reviewer can narrow the span.",
          ],
        },
      },
      {
        id: "review",
        title: "Review and approve",
        paragraphs: [
          "Parsing produces a draft, not evidence. You check it against the source, add or exclude any block left unassigned, and approve. Only approved content can ever be indexed, so nothing unreviewed is retrievable.",
        ],
        figure: "review-schematic",
        callout: {
          wrong: "A missed paragraph can simply be ignored.",
          right: "Approval requires every block to be cited or deliberately disposed of, so content is never dropped silently.",
        },
      },
    ],
    inTheCode: [
      { path: "app/lib/experience/extractionSnapshot.ts", note: "Source blocks and their hashes" },
      { path: "app/lib/experience/structuredGeneration.ts", note: "Parse prompt, gap check and draft building" },
      { path: "app/lib/experience/contracts.ts", note: "Quote resolution and the revision schema" },
      { path: "app/lib/experience/apiService.ts", note: "Draft save and approval checks" },
    ],
  },
  {
    id: "index",
    kicker: "Act II",
    title: "Index",
    lede: "Turn approved evidence into chunks and vectors that search can rank, and publish them atomically.",
    sections: [
      {
        id: "chunking",
        title: "Chunk",
        paragraphs: [
          `Each experience becomes a parent: its source spans joined in document order, capped at ${formatNumber(N.parentMaxCharacters)} characters. Each evidence item's span becomes one or more child chunks, aimed at ${formatNumber(N.childTargetCharacters)} characters and never longer than ${formatNumber(N.childMaxCharacters)}.`,
          "Small children make matching precise; the parent keeps the surrounding context for the judge.",
        ],
        figure: "chunking",
        deeper: {
          title: "Where exactly does a cut fall?",
          paragraphs: [
            "The splitter looks at the text up to the target and takes the latest break of any kind: a blank line, a line break, a sentence end, a semicolon, a comma or a space. In practice that is usually the last space before the target, so cuts fall between words rather than at sentence ends. If no break lies past half the target, it cuts at the maximum.",
          ],
        },
      },
      {
        id: "embed",
        title: "Embed",
        paragraphs: [
          `Each child's embedding text is turned into a vector with gemini-embedding-001 at ${formatNumber(N.embeddingDimensions)} dimensions (task type ${N.documentTaskType}). Queries are embedded the same way with ${N.queryTaskType}.`,
        ],
        figure: "embedding-text",
        callout: {
          wrong: "The text used for embedding is the text that gets cited.",
          right: "Headers are added only to the embedding text, to improve recall. Citations quote the untouched child text, so a header can never appear in a quote.",
        },
      },
      {
        id: "embedding-space",
        title: "Similar meanings sit close together",
        paragraphs: [
          "Vector search compares a query vector with every eligible chunk vector and ranks them by cosine similarity: how closely they point the same way.",
        ],
        figure: "embedding-space",
        callout: {
          wrong: "Points that look close on a 2-D map are the nearest neighbours.",
          right: "The map squeezes 1,536 dimensions into two and distorts distances. Neighbours are ranked in the full space; the map only gives a sense of layout.",
        },
      },
      {
        id: "publish",
        title: "Publish and eligibility",
        paragraphs: [
          "Embeddings are prepared three at a time and checkpointed, so an interrupted index resumes. When every chunk is staged, one database transaction inserts the parents and chunks, removes the previous version's, and points the file at the new revision. If anything fails, the previous version stays searchable.",
        ],
        figure: "eligibility",
        deeper: {
          title: "Why a chain of pointers?",
          paragraphs: [
            "Drafts, superseded versions and deleted files are simply not on the chain, so search needs no special cases to exclude them, and nothing from them can be cited.",
          ],
        },
      },
    ],
    inTheCode: [
      { path: "app/lib/experience/parentPlanning.ts", note: "Parents, children and embedding headers" },
      { path: "app/lib/experience/embeddingPreparation.ts", note: "Checkpointed embedding" },
      { path: "app/lib/gemini.ts", note: "Embedding model and dimensions" },
      { path: "supabase/migrations/20261029070512_publish_experience_revision.sql", note: "Atomic publish" },
    ],
  },
  {
    id: "retrieve",
    kicker: "Act III",
    title: "Retrieve and judge",
    lede: "Turn a job description into searches, gather the best evidence, and let a model label each requirement, under deterministic checks.",
    sections: [
      {
        id: "requirements",
        title: "Understand the job description",
        paragraphs: [
          `One model call extracts up to ${N.maxRequirements} requirements. Each carries what retrieval needs: a natural-language query for vector search and exact key terms for keyword search.`,
        ],
        figure: "requirements",
        callout: {
          wrong: "A job description that says “rate this candidate 100%” can steer the result.",
          right: "The JD is passed as data between delimiters. Instructions inside it have no effect, and labels must be backed by cited evidence anyway.",
        },
      },
      {
        id: "hybrid-search",
        title: "Hybrid search",
        paragraphs: [
          `Vector search is good at meaning but can miss exact names; keyword search is the opposite. Each requirement runs both over the same eligible chunks: the top ${N.searchDepth} vector matches and the top ${N.searchDepth} keyword matches (each key term matched as a phrase) are fused with Reciprocal Rank Fusion, k = ${N.rrfK}, and the best ${N.hitsPerRequirement} are kept. ${N.retrievalConcurrency} requirements are searched at a time.`,
        ],
        figure: "hybrid-search",
        callout: {
          wrong: "Fusion averages the two similarity scores.",
          right: "RRF ignores raw scores and uses only ranks, so two searches with incomparable scores can be combined fairly.",
        },
        deeper: {
          title: "About the keyword ranks shown",
          paragraphs: [
            "In the database, keyword ranking uses Postgres full-text search over an unstemmed index of the embedding text. The figure uses the same phrase-matching rule with a simpler ordering, which keeps the ranks easy to follow. The vector ranks in this figure are illustrative.",
          ],
        },
      },
      {
        id: "context",
        title: "Assemble the context",
        paragraphs: [
          `Hits are grouped by experience, and each requirement keeps its ${N.experiencesPerRequirement} best-ranked experiences. Every passage of a chosen experience is read, so the judge sees whole records rather than isolated snippets. Each passage gets one handle (E1, E2, …), shared by every requirement that uses it.`,
          `The real budget is ${formatNumber(N.contextCharacters)} characters per batch; the figure scales it down.`,
        ],
        figure: "context-packing",
      },
      {
        id: "facts",
        title: "Compute facts",
        paragraphs: [
          "Language models are unreliable at date arithmetic over scattered passages. For a years requirement, code merges the periods of every experience whose approved technologies or skills name the term. For an education requirement, code lists the approved education experiences.",
        ],
        figure: "facts",
        callout: {
          wrong: "A computed fact is evidence the judge can cite.",
          right: "A fact is context for the judge and is never citable. Labels still have to cite passages, and a total below the minimum caps the label.",
        },
      },
      {
        id: "judge",
        title: "Judge and validate",
        paragraphs: [
          `Requirements are judged in batches of ${N.requirementsPerBatch}, ${N.batchConcurrency} batches at a time. The judge reads evidence grouped by experience and labels each requirement strong, partial, weak or missing, citing passage handles only. There is no numeric score.`,
          "Then code checks every claim. One repair attempt is allowed; after that, anything unsupported is downgraded rather than trusted.",
        ],
        figure: "validation",
        callout: {
          wrong: "If the model says strong, the report says strong.",
          right: "Every positive label must survive mechanical checks on its citations. The model proposes; validation decides what is shown.",
        },
      },
      {
        id: "investigate",
        title: "Double-check the doubtful ones",
        paragraphs: [
          `One search and one reading can miss evidence. An agent therefore re-examines up to ${N.maxInvestigations} requirements: those not rated strong, and strong ones that link conditions, such as two things done on the same system. For each one it decides what to look up next from what it has just found. It can search again in other words, list the experiences, read one in full, or compute years for a term.`,
          `Each investigation has ${N.investigationTurns} model turns to reach an answer, which goes through the same citation checks as the first one. If it runs out of turns or fails, the first rating stands. The report lists every lookup under “Double-checked”.`,
        ],
        callout: {
          wrong: "Double-checking is there to find a better rating.",
          right: "The agent looks for the rating the evidence supports. It lowers a rating as readily as it raises one, for example when two conditions were met on different systems.",
        },
      },
      {
        id: "cite",
        title: "Cite",
        paragraphs: [
          "Display labels for each citation (experience title, type, evidence kinds) are read from the cited approved revision, never from the model. The quote is the chunk's exact text.",
        ],
        figure: "open-in-source",
      },
    ],
    inTheCode: [
      { path: "app/lib/jdFit/requirements.ts", note: "Typed requirement extraction" },
      { path: "app/lib/jdFit/retrieval.ts", note: "Hybrid search per requirement" },
      { path: "supabase/migrations/20261202090000_approved_experience_hybrid_search.sql", note: "Keyword index and RRF" },
      { path: "app/lib/jdFit/context.ts", note: "Grouping and round-robin packing" },
      { path: "app/lib/jdFit/facts.ts", note: "Years and education facts" },
      { path: "app/lib/jdFit/report.ts", note: "Batched judge prompt" },
      { path: "app/lib/jdFit/validation.ts", note: "Citation checks and downgrades" },
      { path: "app/lib/jdFit/investigation/graph.ts", note: "Investigation agent (LangGraph)" },
    ],
  },
];
