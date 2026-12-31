/** Finished pieces of a run that takes more than a day. They belong to one configuration and commit and are never mixed. */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { RAG_EVAL_OUTPUT_DIR } from "../versions";

export interface Saved<T> {
  read(name: string): T | null;
  write(name: string, value: T): void;
}

export class PartialRun {
  readonly started_at: string;
  private readonly directory: string;

  constructor(label: string, identity: unknown, root = join(RAG_EVAL_OUTPUT_DIR, "partial")) {
    if (!/^[\w.-]+$/.test(label)) throw new Error("A run that may take several days needs a plain --label.");
    this.directory = join(root, label);
    const file = join(this.directory, "run.json");
    const asked = JSON.parse(JSON.stringify(identity)) as unknown;
    if (!existsSync(file)) {
      mkdirSync(this.directory, { recursive: true });
      writeFileSync(file, `${JSON.stringify({ started_at: new Date().toISOString(), identity: asked }, null, 2)}\n`);
    }
    const known = JSON.parse(readFileSync(file, "utf8")) as { started_at: string; identity: unknown };
    if (!isDeepStrictEqual(known.identity, asked)) throw new Error(`${this.directory} holds a run of another commit or configuration. Use another --label.`);
    this.started_at = known.started_at;
  }

  part<T>(prefix: string): Saved<T> {
    const path = (name: string) => join(this.directory, `${prefix}-${name}.json`);
    return {
      read: (name) => (existsSync(path(name)) ? (JSON.parse(readFileSync(path(name), "utf8")) as T) : null),
      write: (name, value) => writeFileSync(path(name), `${JSON.stringify(value)}\n`),
    };
  }

  /** Pieces kept so far. */
  size() {
    return readdirSync(this.directory).length - 1;
  }

  /** Once the run is written in full. */
  remove() {
    rmSync(this.directory, { recursive: true });
  }
}
