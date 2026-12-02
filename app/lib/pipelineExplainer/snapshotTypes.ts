/**
 * Shape of `snapshot.json`, the committed data behind the "How it works" figures (design D5). `example` is produced
 * by the real ingestion code and needs no network; `embedding` needs a Gemini key and is `null` until the owner runs
 * `npm run explainer:snapshot` with one.
 */
export interface ExplainerExample {
  file_name: string;
  blocks: Array<{ block_id: string; text: string }>;
  quote_resolutions: Array<{
    id: string;
    block_id: string;
    quote: string;
    resolution: string;
    start: number;
    end: number;
    /** The resolved span's text, always taken from the block. */
    text: string;
  }>;
  parents: Array<{
    logical_parent_id: string;
    parent_text: string;
    spans: Array<{ block_id: string; start: number; end: number }>;
  }>;
  children: Array<{
    logical_chunk_id: string;
    block_id: string;
    start: number;
    end: number;
    child_text: string;
    embedding_text: string;
    headers: string[];
    evidence_kinds: string[];
    /** True for the running example sentence. */
    running: boolean;
  }>;
  chunking: { child_target: number; child_max: number; parent_max: number };
}

export interface EmbeddingPoint {
  id: string;
  /** Short display text: the first words of the passage. */
  label: string;
  text: string;
  x: number;
  y: number;
  /** "example" for the running example's chunks, otherwise the synthetic fixture it came from. */
  group: string;
  running: boolean;
}

export interface EmbeddingQuery {
  id: string;
  text: string;
  x: number;
  y: number;
  /** Top passages by cosine similarity in the full embedding space, best first. */
  neighbours: Array<{ id: string; similarity: number }>;
}

export interface ExplainerEmbedding {
  provenance: {
    model: string;
    model_version: string | null;
    dimensions: number;
    document_task_type: string;
    query_task_type: string;
    projection: string;
    components: [number, number];
    explained_variance: [number, number];
    generated_at: string;
    fixtures: string[];
    point_count: number;
  };
  points: EmbeddingPoint[];
  queries: EmbeddingQuery[];
}

export interface ExplainerSnapshot {
  version: "pipeline-explainer-snapshot-v1";
  example: ExplainerExample;
  embedding: ExplainerEmbedding | null;
}
