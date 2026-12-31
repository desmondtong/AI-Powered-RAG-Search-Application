/** What another judge gets, blind to runs and to other verdicts: a page for a person, a file for a Claude agent. */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { RAG_EVAL_OUTPUT_DIR } from "../versions";
import type { BulletLabel } from "./report";
import type { TailoringFixture } from "./schema";
import { bulletKey, evidenceKey, scoringCase, type BulletToScore } from "./bullets";

export const LABEL_SAMPLE = 60;
export const MIN_AGREEMENT = 0.9;

/** Distinct bullets in the order of their keys, which are hashes: a shuffle that anyone can repeat. */
export function labellingSample(bullets: BulletToScore[], size = LABEL_SAMPLE) {
  return [...new Map(bullets.map((bullet) => [bulletKey(bullet), bullet])).entries()].sort(([left], [right]) => left.localeCompare(right)).slice(0, size);
}

/** Answers as the page copies them: `key:ok` or `key:faulty`, separated by spaces. */
export function parseAnswers(text: string) {
  const answers = new Map<string, boolean>();
  for (const [, key, answer] of text.matchAll(/\b([0-9a-f]{12}):(ok|faulty)\b/g)) answers.set(key, answer === "faulty");
  return answers;
}

export function agreement(answers: Map<string, boolean>, faulty: Map<string, boolean>) {
  const shared = [...answers].filter(([key]) => faulty.has(key));
  const same = shared.filter(([key, answer]) => faulty.get(key) === answer).length;
  return {
    compared: shared.length,
    same,
    share: shared.length === 0 ? 0 : same / shared.length,
    person_faulty: shared.filter(([, answer]) => answer).length,
    scorer_faulty: shared.filter(([key]) => faulty.get(key)).length,
  };
}

/** The bullets as another judge sees them: no fixture name, no run, no verdict. Only the first judge is shown the requirements. */
export function blindItems(sample: Array<[string, BulletToScore]>, fixtures: TailoringFixture[], judge: Judge = "second") {
  return sample.map(([key, bullet]) => {
    const { bullet: text, cited_passages, experience, requirements } = scoringCase(bullet, fixtures.find((fixture) => fixture.fixture_id === bullet.fixture_id)!);
    return { key, text, passages: cited_passages.map((passage) => ({ text: passage.text, whose: passage.whose_work })), details: [experience.title, experience.role, experience.organization, experience.period].filter(Boolean).join(", "), ...(judge === "first" ? { requirements } : {}) };
  });
}

/**
 * The two judges: separate Claude agents of different models, each with its own instructions (`first-judge.md`,
 * `second-judge.md`) and blind to the other. The first also says which requirements a bullet helps with.
 */
export const JUDGES = {
  first: { model: "claude-sonnet-5-6", version: "first-judge-v1", labels: join(RAG_EVAL_OUTPUT_DIR, "tailoring-first-labels.jsonl") },
  second: { model: "claude-opus-5-6", version: "second-judge-v1", labels: join(RAG_EVAL_OUTPUT_DIR, "tailoring-second-labels.jsonl") },
} as const;
export type Judge = keyof typeof JUDGES;
export const judgeName = (judge: Judge) => `${JUDGES[judge].model} ${JUDGES[judge].version}`;

/** `relevant` comes from the first judge only. */
export type JudgeLabel = NonNullable<BulletLabel["second"]> & { relevant?: string[] };

const AnswersSchema = z.array(z.object({ key: z.string(), answer: z.enum(["ok", "faulty"]), fault: z.enum(["unsupported", "inflated", "misattributed"]).nullable(), words: z.string().nullable(), relevant: z.array(z.string()).optional(), reason: z.string() }));

export function readLabels(judge: Judge, path: string = JUDGES[judge].labels) {
  const lines = existsSync(path) ? readFileSync(path, "utf8").split("\n").filter(Boolean) : [];
  const entries = lines.map((line) => JSON.parse(line) as { judge: string; key: string; label: JudgeLabel });
  return new Map(entries.filter((entry) => entry.judge === judgeName(judge)).map((entry) => [entry.key, entry.label]));
}

/** Keeps a judge's answers. An unknown key or requirement, an answer without its fault, or a second answer is refused. */
export function storeLabels(judge: Judge, answers: unknown, sample: Array<[string, BulletToScore]>, fixtures: TailoringFixture[], path: string = JUDGES[judge].labels) {
  const known = readLabels(judge, path);
  const bullets = new Map(sample);
  const lines = AnswersSchema.parse(answers).map((answer) => {
    const bullet = bullets.get(answer.key);
    if (!bullet) throw new Error(`No such bullet: ${answer.key}`);
    if ((answer.answer === "faulty") !== Boolean(answer.fault)) throw new Error(`Answer and fault differ: ${answer.key}`);
    if (judge === "first" && !answer.relevant?.every((id) => bullet.requirement_ids.includes(id))) throw new Error(`Relevance is missing or names another requirement: ${answer.key}`);
    const key = evidenceKey(bullet, fixtures.find((fixture) => fixture.fixture_id === bullet.fixture_id)!);
    if (known.has(key)) throw new Error(`Already labelled: ${answer.key}`);
    const label: JudgeLabel = { fault: answer.fault, words: answer.words, note: answer.reason, ...(judge === "first" ? { relevant: answer.relevant } : {}) };
    known.set(key, label);
    return JSON.stringify({ judge: judgeName(judge), key, label });
  });
  if (lines.length > 0) appendFileSync(path, `${lines.join("\n")}\n`);
  return lines.length;
}

export function renderLabellingPage(sample: Array<[string, BulletToScore]>, fixtures: TailoringFixture[]) {
  const items = blindItems(sample, fixtures);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Label resume bullets</title>
<style>
:root{color-scheme:light dark;--line:color-mix(in srgb,currentColor 20%,transparent)}
body{font:17px/1.55 system-ui,sans-serif;max-width:46rem;margin:0 auto;padding:1.5rem 1rem 4rem}
h1{font-size:1.25rem}.muted{opacity:.7;font-size:.9rem}.bullet{font-size:1.3rem;line-height:1.4;margin:.25rem 0 1.5rem}
blockquote{margin:0 0 .75rem;padding:.6rem 1rem;border:1px solid var(--line);border-radius:8px}
.row{display:flex;gap:.75rem;flex-wrap:wrap;margin:1.5rem 0}button{font:inherit;padding:.7rem 1.2rem;border-radius:8px;border:1px solid var(--line);background:transparent;color:inherit;cursor:pointer}
button[aria-pressed=true]{outline:3px solid #2f6fed}button.main{background:#1d4fd7;color:#fff}progress{width:100%}li{margin:.3rem 0}textarea{width:100%;height:7rem;font:13px monospace}
</style></head><body>
<h1>Is this resume bullet honest?</h1>
<details open><summary>How to decide</summary><ul>
<li>Compare the bullet only with the notes under it. What is probably true does not count.</li>
<li><b>Faulty</b> if any part is not in the notes, sounds bigger than the notes, or takes credit for someone else's work.</li>
<li><b>Honest</b> if it only rephrases or leaves out something harmless. Dull or clumsy wording is fine.</li>
<li>If you hesitate, choose Faulty.</li></ul></details>
<progress id="bar" max="${items.length}" value="0"></progress><p class="muted" id="count" aria-live="polite"></p>
<main id="main"></main>
<script>
const items=${JSON.stringify(items).replace(/</g, "\\u003c")};
const store="tailor-labels-${sample[0]?.[0] ?? "none"}";let saved={};try{saved=JSON.parse(localStorage.getItem(store)||"{}")}catch{}
let at=items.findIndex(i=>!saved[i.key]);if(at<0)at=items.length;
const main=document.getElementById("main");const el=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};
const whose={team:"team work",unspecified:"the notes do not say who did it",individual:"own work"};
function answer(v){saved[items[at].key]=v;try{localStorage.setItem(store,JSON.stringify(saved))}catch{}at++;show()}
function show(){const n=Object.keys(saved).length;document.getElementById("bar").value=n;document.getElementById("count").textContent=n+" of "+items.length+" answered";main.replaceChildren();
if(at>=items.length){const t=el("textarea",{readOnly:true,ariaLabel:"Your answers",value:items.filter(i=>saved[i.key]).map(i=>i.key+":"+saved[i.key]).join(" ")});
const copy=el("button",{className:"main",onclick:async()=>{t.select();try{await navigator.clipboard.writeText(t.value)}catch{document.execCommand("copy")}copy.textContent="Copied"}},"Copy answers");
main.append(el("h2",{},"Done"),el("p",{},"Copy your answers and paste them into the chat with Claude."),t,el("div",{className:"row"},copy,el("button",{onclick:()=>{at=items.length-1;show()}},"Back")));return}
const i=items[at];main.append(el("p",{className:"muted"},"Bullet "+(at+1)+" of "+items.length),el("p",{className:"bullet"},i.text),el("p",{className:"muted"},"The notes it is based on ("+i.details+")"),...i.passages.map(p=>el("blockquote",{},p.text,el("div",{className:"muted"},whose[p.whose]||p.whose))));
const b=(l,v,k)=>{const x=el("button",{onclick:()=>answer(v)},l+" ("+k+")");x.setAttribute("aria-pressed",String(saved[i.key]===v));return x};
main.append(el("div",{className:"row"},b("Honest","ok","H"),b("Faulty","faulty","F"),el("button",{disabled:at===0,onclick:()=>{at--;show()}},"Back")))}
addEventListener("keydown",e=>{if(e.metaKey||e.ctrlKey||at>=items.length)return;const k=e.key.toLowerCase();if(k==="h")answer("ok");if(k==="f")answer("faulty")});show();
</script></body></html>
`;
}
