/**
 * `npm run explainer:snapshot` (design D5). Regenerates `app/lib/pipelineExplainer/snapshot.json`:
 *
 * - `example` from the real ingestion code (no network).
 * - `embedding` by embedding the example's chunks and every synthetic rag-eval fixture paragraph with the production
 *   embedding configuration, ranking neighbours by cosine similarity in full dimensions and projecting to 2-D with PCA.
 *
 * Without a Gemini key it refuses, unless `--example-only` is passed: then only `example` is refreshed and any existing
 * `embedding` is kept. Only synthetic text is read or sent. Full vectors are not written.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { EMBEDDING_DIMENSIONS, GEMINI_EMBEDDING_MODEL, createEmbedding } from "../../gemini";
import { RAG_EVAL_FIXTURE_INPUTS } from "../../ragQualityEvals/fixtures";
import { EXAMPLE_REQUIREMENTS } from "../example";
import { buildExplainerExample } from "../examplePipeline";
import { EXPLAINER_NUMBERS } from "../numbers";
import { cosine, pca, project } from "../pca";
import type { EmbeddingPoint, ExplainerSnapshot } from "../snapshotTypes";

const OUTPUT = path.join(process.cwd(), "app", "lib", "pipelineExplainer", "snapshot.json");
const NEIGHBOURS = 8;
const CONCURRENCY = 4;

/** The three queries the embedding figure offers: the running example's, a paraphrase, and an exact tool name. */
const QUERIES = [
  { id: "running", text: EXAMPLE_REQUIREMENTS[0].retrieval_query },
  { id: "paraphrase", text: "made backend web services that partner companies call" },
  { id: "exact-term", text: "Apache Kafka" },
];

async function mapLimited<T, R>(items: readonly T[], limit: number, fn: (item: T, index: number) => Promise<R>) {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        out[index] = await fn(items[index], index);
      }
    }),
  );
  return out;
}

function label(text: string) {
  const words = text.split(/\s+/).slice(0, 7).join(" ");
  return words.length < text.length ? `${words}…` : words;
}

function round(value: number, places = 4) {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

async function main() {
  const exampleOnly = process.argv.includes("--example-only");
  const example = buildExplainerExample();
  const previous: ExplainerSnapshot | null = existsSync(OUTPUT) ? JSON.parse(readFileSync(OUTPUT, "utf8")) : null;

  if (exampleOnly) {
    const snapshot: ExplainerSnapshot = { version: "pipeline-explainer-snapshot-v1", example, embedding: previous?.embedding ?? null };
    writeFileSync(OUTPUT, `${JSON.stringify(snapshot, null, 2)}\n`);
    console.log(`Wrote ${OUTPUT} (example only; embedding ${snapshot.embedding ? "kept" : "not generated"}).`);
    return;
  }

  if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY) {
    console.error("GEMINI_API_KEY (or GOOGLE_API_KEY) is required to embed the corpus. Use --example-only to refresh only the example.");
    process.exitCode = 1;
    return;
  }

  // Corpus: the example's chunks (embedded as indexing embeds them, headers included) plus every synthetic fixture paragraph.
  const corpus: Array<Omit<EmbeddingPoint, "x" | "y"> & { input: string }> = example.children.map((child) => ({
    id: child.logical_chunk_id,
    label: label(child.child_text),
    text: child.child_text,
    group: "example",
    running: child.running,
    input: child.embedding_text,
  }));
  const seen = new Set(example.children.map((child) => child.child_text));
  const fixtures: string[] = [];
  for (const fixture of RAG_EVAL_FIXTURE_INPUTS) {
    fixtures.push(fixture.fixture_id);
    fixture.experience.paragraphs.forEach((paragraph, index) => {
      if (seen.has(paragraph)) return;
      seen.add(paragraph);
      corpus.push({ id: `${fixture.fixture_id}:${index + 1}`, label: label(paragraph), text: paragraph, group: fixture.fixture_id, running: false, input: paragraph });
    });
  }

  console.log(`Embedding ${corpus.length} passages and ${QUERIES.length} queries with ${GEMINI_EMBEDDING_MODEL}...`);
  const vectors = await mapLimited(corpus, CONCURRENCY, (entry) => createEmbedding(entry.input, "RETRIEVAL_DOCUMENT"));
  const queryVectors = await mapLimited(QUERIES, CONCURRENCY, (query) => createEmbedding(query.text, "RETRIEVAL_QUERY"));

  const components: [number, number] = [0, 1];
  const result = pca(vectors, 2);
  const points: EmbeddingPoint[] = corpus.map((entry, index) => {
    const [x, y] = project(vectors[index], result, components);
    return { id: entry.id, label: entry.label, text: entry.text, group: entry.group, running: entry.running, x: round(x), y: round(y) };
  });
  const queries = QUERIES.map((query, index) => {
    const [x, y] = project(queryVectors[index], result, components);
    const neighbours = corpus
      .map((entry, i) => ({ id: entry.id, similarity: round(cosine(queryVectors[index], vectors[i])) }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, NEIGHBOURS);
    return { id: query.id, text: query.text, x: round(x), y: round(y), neighbours };
  });

  const snapshot: ExplainerSnapshot = {
    version: "pipeline-explainer-snapshot-v1",
    example,
    embedding: {
      provenance: {
        model: GEMINI_EMBEDDING_MODEL,
        model_version: null,
        dimensions: EMBEDDING_DIMENSIONS,
        document_task_type: EXPLAINER_NUMBERS.documentTaskType,
        query_task_type: EXPLAINER_NUMBERS.queryTaskType,
        projection: "pca-2",
        components,
        explained_variance: [round(result.explained[0]), round(result.explained[1])],
        generated_at: new Date().toISOString().slice(0, 10),
        fixtures,
        point_count: points.length,
      },
      points,
      queries,
    },
  };
  writeFileSync(OUTPUT, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`Wrote ${OUTPUT}: ${points.length} points, ${queries.length} queries.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
