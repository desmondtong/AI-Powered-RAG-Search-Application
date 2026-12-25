/** Keeps live runs inside the free tier's limits per minute and per day, without counting the waiting as the agents' time. */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { JdFitModelClient } from "../../jdFit/generation";
import { RESUME_TAILOR_CALL_MS } from "../../resumeTailor/config";
import { RAG_EVAL_OUTPUT_DIR } from "../versions";

/** One and ten under the limits of `gemini-3.5-flash-lite` on the free tier (15 and 500, read on 2026-12-25). */
export const CALLS_PER_MINUTE = 14;
export const CALLS_PER_DAY = 490;
/** A bit over a minute, because the provider's clock is not ours. */
const WINDOW_MS = 62_000;
/** What the agents may wait for one call: its place in the queue and then the call itself. */
export const PACED_CALL_MS = WINDOW_MS + RESUME_TAILOR_CALL_MS + 13_000;
export const CALL_LEDGER = join(RAG_EVAL_OUTPUT_DIR, "tailoring-calls.log");

export class DailyLimitError extends Error {
  constructor() {
    super("The calls of today are used up. Run the same command again after midnight Pacific time.");
    this.name = "DailyLimitError";
  }
}

const pacificDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" });

export class Pacer {
  /** The provider or our own count says that today is over. What was running then is not a result. */
  exhausted = false;
  readonly client: JdFitModelClient;
  private readonly calls: number[];
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private queue: Promise<void> = Promise.resolve();
  private waiting = 0;
  private waitingSince = 0;
  private waited = 0;

  constructor(client: JdFitModelClient, private readonly options: { perMinute?: number; perDay?: number; ledger?: string; now?: () => number; sleep?: (ms: number) => Promise<void> } = {}) {
    this.now = options.now ?? Date.now;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    const ledger = options.ledger ?? CALL_LEDGER;
    this.calls = existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).map(Number) : [];
    mkdirSync(dirname(ledger), { recursive: true });
    this.client = {
      models: {
        generateContent: async (request) => {
          await this.admit(ledger);
          let timer: ReturnType<typeof setTimeout> | undefined;
          const stalled = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error("The model did not reply in time.")), RESUME_TAILOR_CALL_MS);
          });
          try {
            return await Promise.race([client.models.generateContent({ ...request, config: { ...request.config, httpOptions: { timeout: RESUME_TAILOR_CALL_MS } } }), stalled]);
          } catch (error) {
            if (/per_?day/i.test(String(error))) this.exhausted = true;
            throw error;
          } finally {
            clearTimeout(timer);
          }
        },
      },
    };
  }

  /** Time without the waiting: it stands still while any call waits for its place. */
  readonly clock = () => (this.waiting > 0 ? this.waitingSince : this.now()) - this.waited;

  left() {
    const today = pacificDay.format(this.now());
    return (this.options.perDay ?? CALLS_PER_DAY) - this.calls.filter((time) => pacificDay.format(time) === today).length;
  }

  /** Before a piece of work that takes about `calls` calls: stops when today cannot hold it, and waits until this minute can. */
  async ready(calls: number) {
    if (this.exhausted || this.left() < calls) {
      this.exhausted = true;
      throw new DailyLimitError();
    }
    await this.room(calls);
  }

  private get perMinute() {
    return this.options.perMinute ?? CALLS_PER_MINUTE;
  }

  private async room(calls: number) {
    for (;;) {
      const recent = this.calls.filter((time) => time > this.now() - WINDOW_MS);
      const over = recent.length + Math.min(calls, this.perMinute) - this.perMinute;
      if (over <= 0) return;
      await this.sleep(recent[over - 1] + WINDOW_MS - this.now() + 1);
    }
  }

  /** One at a time, in the order they came. Counted within its turn, so that the next one sees it. */
  private async admit(ledger: string) {
    if (this.waiting++ === 0) this.waitingSince = this.now();
    const turn = this.queue.then(async () => {
      if (this.exhausted || this.left() <= 0) {
        this.exhausted = true;
        throw new DailyLimitError();
      }
      await this.room(1);
      this.calls.push(this.now());
      appendFileSync(ledger, `${this.now()}\n`);
    });
    this.queue = turn.catch(() => {});
    try {
      await turn;
    } finally {
      if (--this.waiting === 0) this.waited += this.now() - this.waitingSince;
    }
  }
}
