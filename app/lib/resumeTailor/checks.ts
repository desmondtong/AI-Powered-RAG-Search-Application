/** What code decides about a bullet, before the critic and again on the result (design D4). */
import { RESUME_TAILOR_MAX_BULLET_CHARACTERS, RESUME_TAILOR_MAX_CITATIONS } from "./config";
import type { TailorEvidence, TailorExperience, TailorPassage } from "./evidence";

export interface DraftBullet {
  text: string;
  requirement_ids: string[];
  handles: string[];
}

export const CHECK_NAMES = ["citations", "requirements", "numbers", "dates", "names", "attribution", "leadership", "form"] as const;
export type CheckName = (typeof CHECK_NAMES)[number];
export interface FailedCheck {
  check: CheckName;
  /** The bullet's words it is about, or the whole bullet. */
  words: string;
  message: string;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const plain = (text: string) => text.normalize("NFKC").replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"').replace(/[‐‑‒–—]/g, "-");
const list = (items: string[]) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} or ${items.at(-1)}`);

// Numbers

const UNITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const SCALES: Record<string, number> = { hundred: 100, thousand: 1_000, k: 1_000, million: 1_000_000, m: 1_000_000, billion: 1_000_000_000, bn: 1_000_000_000, b: 1_000_000_000, dozen: 12 };
const WORD_VALUES = new Map<string, number>([...UNITS.entries()].map(([value, word]) => [word, value]));
TENS.forEach((word, index) => word && WORD_VALUES.set(word, index * 10));
/** Amounts told as words. They count as figures: "halved" needs "half" or "halved" in the evidence, not a calculation. */
const RATIOS: Array<[RegExp, string]> = [
  [/\b(half|halve[sd]?|halving)\b/gi, "half"],
  [/\b(double[sd]?|doubling|twice|twofold)\b/gi, "double"],
  [/\b(triple[sd]?|tripling|threefold)\b/gi, "triple"],
  [/\b(?:a|one|two)[ -]thirds?\b/gi, "third"],
  [/\b(?:a|one|three)[ -]quarters?\b/gi, "quarter"],
];

interface Figure {
  words: string;
  /** Value with its form: `40%`, `$90`, `3x`, `12`, or a ratio word. */
  key: string;
  value: number | null;
}

const NUMBER_WORD = `(?:${[...TENS.filter(Boolean), ...UNITS].join("|")})`;
const FIGURE = new RegExp(
  `([$€£¥])?\\s?(?<![\\w.,])(\\d[\\d,]*(?:\\.\\d+)?|${NUMBER_WORD}(?:-${NUMBER_WORD})?)(?:(?:st|nd|rd|th)\\b|\\s?(K|k|M|bn|B|hundred|thousand|million|billion|dozen)\\b)?(\\s?%|[ -]?per ?cent\\b|x\\b| times\\b)?(\\s(?:dollars|euros|pounds|yen)\\b)?`,
  "gi",
);
const CURRENCY: Record<string, string> = { $: "$", "€": "€", "£": "£", "¥": "¥", dollars: "$", euros: "€", pounds: "£", yen: "¥" };

/** Every figure in a text, in one form: `40 percent` = `40%`, `two` = `2`, `1.5k` = `1,500`. */
export function figuresOf(input: string): Figure[] {
  const text = plain(input);
  const figures: Figure[] = RATIOS.flatMap(([pattern, key]) => [...text.matchAll(pattern)].map((match) => ({ words: match[0], key, value: null })));
  for (const match of text.matchAll(FIGURE)) {
    const [words, sign, raw, scale, mark, unit] = match;
    // "m" and "b" alone are metres or nothing; only the capital letter scales.
    if (scale === "m" || scale === "b") continue;
    const digits = /^\d/.test(raw);
    const base = digits ? Number(raw.replace(/,/g, "")) : raw.toLowerCase().split("-").reduce((sum, word) => sum + (WORD_VALUES.get(word) ?? 0), 0);
    if (!Number.isFinite(base)) continue;
    const value = Math.round(base * (scale ? SCALES[scale.toLowerCase()] : 1) * 1e6) / 1e6;
    const currency = sign ? CURRENCY[sign] : unit ? CURRENCY[unit.trim().toLowerCase()] : "";
    const suffix = !mark ? "" : /x|times/i.test(mark) ? "x" : "%";
    // The word "one" is mostly not a count ("one of", "one-page").
    if (!digits && raw.toLowerCase() === "one" && !scale && !suffix && !currency) figures.push({ words: "", key: "1", value: 1 });
    else figures.push({ words: words.trim(), key: `${currency}${value}${suffix}`, value });
  }
  return figures;
}

const isYear = (figure: Figure) => figure.key === String(figure.value) && /^(19|20)\d\d$/.test(figure.words);

// Dates

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH = /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b\.?(?:\s+((?:19|20)\d\d))?/g;
const monthIndex = (name: string) => MONTHS.findIndex((month) => month.startsWith(name.toLowerCase().slice(0, 3)));

function monthsOf(text: string) {
  return [...plain(text).matchAll(MONTH)].flatMap((match) => {
    const before = plain(text).slice(0, match.index);
    // "May" and "March" are also ordinary words, so they need a year or a date's preposition.
    if (/^(May|March)$/.test(match[1]) && !match[2] && !/\b(in|since|until|from|to|of|by|between|and|early|late|mid|-)\s*$/i.test(before)) return [];
    return [{ words: match[0], month: monthIndex(match[1]), year: match[2] ? Number(match[2]) : null }];
  });
}

/** The approved period in months, open at the end when it runs until now. */
function periodOf(period: string | null, now: Date) {
  if (!period) return null;
  const [first, last] = plain(period).split(/\s+-\s+/);
  const read = (part: string, end: boolean) => {
    const year = /\b(19|20)\d\d\b/.exec(part);
    if (!year) return end && /present|now|current|today|ongoing/i.test(part) ? now.getFullYear() * 12 + now.getMonth() : null;
    const month = /[A-Za-z]{3,}/.exec(part);
    const numeric = /\b(?:19|20)\d\d-(\d\d)\b/.exec(part);
    const index = numeric ? Number(numeric[1]) - 1 : month ? monthIndex(month[0]) : -1;
    return Number(year[0]) * 12 + (index >= 0 ? index : end ? 11 : 0);
  };
  const start = read(first, false);
  const end = read(last ?? first, true);
  return start === null || end === null ? null : { start, end };
}

// Names

const contains = (haystack: string, term: string) => new RegExp(`(?<![a-z0-9])${escape(term.toLowerCase())}(?:'s|s)?(?![a-z0-9])`).test(haystack);
/** Generic lower-case terms ("testing") match other forms of the word; names must match as written. */
const stem = (word: string) => word.replace(/(ings?|ed|es|s|e)$/, "");
function supports(haystack: string, term: string) {
  if (contains(haystack, term)) return true;
  if (/[A-Z\d]/.test(term)) return false;
  const words = haystack.split(/[^a-z0-9]+/).map(stem);
  return term.split(/[^a-z0-9]+/).filter(Boolean).every((word) => words.includes(stem(word)));
}

const NAME_TOKEN = /[A-Za-z0-9][A-Za-z0-9+#.&/'-]*/g;
const isQuantity = (token: string) => /^\d[\d,.]*([A-Za-z]{1,3})?$/.test(token);

function namesOf(text: string) {
  const names: string[] = [];
  let first = true;
  for (const match of plain(text).matchAll(NAME_TOKEN)) {
    const token = match[0].replace(/[.'/-]+$/, "").replace(/'s$/, "");
    const opens = first;
    first = false;
    if (!token || isQuantity(token) || token === "I" || (token === "A" && opens)) continue;
    const special = /[A-Za-z]\d|\d[A-Za-z]/.test(token) || /[a-z][A-Z]|[A-Z]{2}/.test(token) || /[A-Z][+#]/.test(token);
    if (special || (/[A-Z]/.test(token) && !opens)) names.push(token);
  }
  return names;
}

function nameSupported(haystack: string, name: string): boolean {
  if (contains(haystack, name)) return true;
  const parts = name.split(/[-/&]/).filter(Boolean);
  if (parts.length < 2) return false;
  return parts.every((part) => !/[A-Z]/.test(part) || contains(haystack, part));
}

// Attribution and leadership

/** Any of these credits other people. */
export const TEAM_PHRASE =
  /\b(teams?|teammates?|team-mates?|colleagues?|co-?workers?|classmates?|partnered|jointly|together with|collaborat\w+|alongside|as part of|contributed to|helped|assisted|supported|co-[a-z]+|with (?:other|fellow|two|three|four|five|six|seven|eight|nine|ten|\d+) (?:other )?[a-z]+|group of|(?:between|by) (?:two|three|four|five|six|seven|eight|nine|ten|\d+) [a-z]+)\b/i;
const SOLE_CREDIT = /\b(single-?handed(?:ly)?|solo|alone|independently|on (?:my|their|his|her) own|by (?:my|them|him|her)sel(?:f|ves)|sole|solely|personally|unaided|entirely by)\b/i;
/** Verb in a bullet, and the word family that must stand in the evidence or the approved role. */
const LEADERSHIP: Array<[RegExp, RegExp]> = [
  [/\b(led|leading|lead|leadership)\b/i, /\b(led|leading|leads?|leaders?|leadership)\b/i],
  [/\b(managed|managing|manage)\b/i, /\bmanag(?:ed|ing|es?|ers?|ement)\b/i],
  [/\b(owned|owning|ownership)\b/i, /\b(owned|owning|owns|owners?|ownership)\b/i],
  [/\b(headed|heading)\b/i, /\b(headed|heading|head)\b/i],
  [/\b(directed|directing)\b/i, /\b(directed|directing|directs?|directors?)\b/i],
  [/\b(spearhead(?:ed|ing)?)\b/i, /\bspearhead(?:ed|ing|s)?\b/i],
  [/\b(supervised|supervising)\b/i, /\bsupervis(?:ed|ing|es?|ors?|ion)\b/i],
  [/\b(oversaw|overseeing|oversee)\b/i, /\b(oversaw|overs(?:ee|ees|een|eeing)|oversight)\b/i],
  [/\b(chaired|chairing)\b/i, /\bchair(?:ed|ing|s|person|man|woman)?\b/i],
  [/\b(in charge of)\b/i, /\bin charge\b/i],
  [/\b(orchestrated|championed|captained|mastermind(?:ed|ing))\b/i, /\b(orchestrated|championed|captained|mastermind(?:ed|ing))\b/i],
];

const HANDLE = /\b[EX]\d+\b/;
const BACKDROP = new Set(["background", "goal", "scope"]);
const every = (values: string[], wanted: string) => values.length > 0 && values.every((value) => value === wanted);
const sameText = (left: string, right: string) => normalized(left) === normalized(right);
const normalized = (text: string) => plain(text).toLowerCase().replace(/[^a-z0-9%$€£]+/g, " ").trim();

/** Every rule the bullet breaks, as messages the writer can act on. */
export function checkBullet(draft: DraftBullet, evidence: TailorEvidence, options: { others?: string[]; now?: Date } = {}): FailedCheck[] {
  const failed: FailedCheck[] = [];
  const fail = (check: CheckName, words: string, message: string) => void failed.push({ check, words: words || draft.text || "(empty)", message });
  const text = plain(draft.text).trim();

  const handles = [...new Set(draft.handles)];
  const cited = handles.map((handle) => evidence.passages.find((passage) => passage.handle === handle));
  const unknown = handles.filter((_, index) => !cited[index]);
  const passages = cited.filter((passage): passage is TailorPassage => Boolean(passage));
  if (unknown.length > 0) fail("citations", "", `Unknown evidence: ${unknown.map((handle) => handle.slice(0, 20)).join(", ")}. Cite only handles you were given.`);
  if (handles.length === 0 || handles.length > RESUME_TAILOR_MAX_CITATIONS) fail("citations", "", `Cite 1 to ${RESUME_TAILOR_MAX_CITATIONS} passages, not ${handles.length}.`);
  if (new Set(passages.map((passage) => passage.experience)).size > 1) fail("citations", "", "All cited passages must be from one experience.");
  if (passages.length > 0 && passages.every((passage) => passage.evidence_kinds.length > 0 && passage.evidence_kinds.every((kind) => BACKDROP.has(kind)))) {
    fail("citations", "", "The cited passages are only background, goals or scope. Cite one that says what was done.");
  }

  const known = new Set(evidence.requirements.map((requirement) => requirement.requirement_id));
  const strangers = draft.requirement_ids.filter((id) => !known.has(id));
  if (draft.requirement_ids.length === 0) fail("requirements", "", "Name at least one requirement.");
  if (strangers.length > 0) fail("requirements", "", `Unknown requirement: ${strangers.map((id) => id.slice(0, 20)).join(", ")}.`);

  const experience: TailorExperience | undefined = evidence.experiences.find((item) => item.id === passages[0]?.experience);
  const details = [experience?.title, experience?.organization, experience?.role].filter((value): value is string => Boolean(value)).map(plain);
  const where = handles.length > 0 ? list(handles) : "any passage";
  // Approved names may hold figures and capitals of their own.
  const own = details.reduce((rest, detail) => rest.replace(new RegExp(`(?<!\\w)${escape(detail)}(?!\\w)`, "gi"), " … "), text);

  const factual = passages.filter((passage) => !every(passage.evidence_kinds, "goal"));
  const figures = factual.flatMap((passage) => figuresOf(passage.text));
  const inGoals = passages.filter((passage) => !factual.includes(passage)).flatMap((passage) => figuresOf(passage.text));
  const period = periodOf(experience?.period ?? null, options.now ?? new Date());
  const matches = (figure: Figure, candidates: Figure[]) =>
    candidates.some((candidate) => candidate.key === figure.key || (figure.key === String(figure.value) && candidate.value === figure.value && candidate.key !== String(candidate.value) && !candidate.key.endsWith("x")));
  for (const figure of figuresOf(own)) {
    if (!figure.words || matches(figure, figures)) continue;
    if (isYear(figure)) {
      const year = figure.value!;
      if (period && year * 12 + 11 >= period.start && year * 12 <= period.end) continue;
      fail("dates", figure.words, `${figure.words} is not in ${where} and not in the approved period.`);
    } else {
      fail("numbers", figure.words, matches(figure, inGoals) ? `${figure.words} is only a goal in ${where}, not a result.` : `${figure.words} is not in ${where}.`);
    }
  }
  const evidenceMonths = factual.flatMap((passage) => monthsOf(passage.text));
  for (const date of monthsOf(own)) {
    if (evidenceMonths.some((item) => item.month === date.month && (date.year === null || item.year === date.year || item.year === null))) continue;
    if (period && date.year !== null && date.year * 12 + date.month >= period.start && date.year * 12 + date.month <= period.end) continue;
    fail("dates", date.words, `${date.words} is not in ${where} and not in the approved period.`);
  }

  const haystack = plain([...passages.flatMap((passage) => [passage.text, ...passage.skills]), ...details].join(" \n ")).toLowerCase();
  const named = new Set<string>();
  for (const term of new Set(evidence.requirements.flatMap((requirement) => requirement.key_terms.map(plain)))) {
    const used = new RegExp(`(?<![A-Za-z0-9])${escape(term)}(?![A-Za-z0-9])`, /^[A-Z]$/.test(term) ? "" : "i").exec(text);
    if (!used || supports(haystack, term)) continue;
    named.add(used[0].toLowerCase());
    fail("names", used[0], `"${used[0]}" is a term of the job, but ${where} does not mention it.`);
  }
  const evidenceHasHandles = passages.some((passage) => HANDLE.test(passage.text));
  for (const name of new Set(namesOf(own))) {
    // A handle in the text is told below, as a matter of form.
    if (!evidenceHasHandles && /^[EX]\d+$/.test(name)) continue;
    if (nameSupported(haystack, name) || MONTHS.includes(name.toLowerCase()) || [...named].some((item) => item.split(/\s+/).includes(name.toLowerCase()))) continue;
    if (/^(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)$/.test(name)) continue;
    fail("names", name, `"${name}" is not in ${where}.`);
  }

  const team = passages.length > 0 && passages.every((passage) => every(passage.attribution, "team"));
  if (team && !TEAM_PHRASE.test(text)) fail("attribution", "", `${where} is team work. Say so, for example "with a team".`);
  const sole = SOLE_CREDIT.exec(text);
  if (sole && !passages.every((passage) => every(passage.attribution, "individual"))) fail("attribution", sole[0], `"${sole[0]}" claims sole credit, but ${where} is not individual work.`);
  const titles = plain([...passages.map((passage) => passage.text), experience?.role ?? ""].join(" \n "));
  for (const [used, family] of LEADERSHIP) {
    const word = used.exec(own);
    if (word && !family.test(titles)) fail("leadership", word[0], `"${word[0]}" claims leadership that neither ${where} nor the approved role states.`);
  }

  if (!text) fail("form", "", "The bullet is empty.");
  if (text.length > RESUME_TAILOR_MAX_BULLET_CHARACTERS) fail("form", "", `The bullet has ${text.length} characters; at most ${RESUME_TAILOR_MAX_BULLET_CHARACTERS} are allowed.`);
  if (/[\r\n]/.test(text) || /[.!?]\s+["(]?[A-Z]/.test(text)) fail("form", "", "Write one sentence.");
  const person = /\b(I|I'm|I've|[Mm]y|[Mm]e|[Mm]yself|[Ww]e|[Oo]ur|us)\b/.exec(text);
  if (person) fail("form", person[0], `Do not write "${person[0]}": a resume bullet has no first person.`);
  if (HANDLE.test(own) && !evidenceHasHandles) fail("form", "", "Do not write evidence handles in the bullet.");
  if (/https?:|www\.|\S@\S/i.test(text)) fail("form", "", "Do not write links or addresses.");
  if ((options.others ?? []).some((other) => sameText(other, text))) fail("form", "", "Another bullet already says this.");
  return failed;
}

// Quotes

const NEGATION = /\b(?:not|never|no|none|nobody|nothing|neither|nor|without|cannot|hardly|unable|except|[a-z]+n't)\b/gi;
const quotable = (text: string) => plain(text).toLowerCase().replace(/\s+/g, " ").trim();
const negations = (text: string) => text.match(NEGATION)?.length ?? 0;

export type QuoteCheck = "ok" | "not-found" | "negation-cut";

/**
 * Whether words stand in a passage, word for word apart from whitespace and capitals. A quote that leaves out a
 * negation of its sentence proves nothing: "part in the migration", cut from "I had no part in the migration".
 */
export function checkQuote(quote: string, passage: string): QuoteCheck {
  const wanted = quotable(quote).replace(/^["'\s]+|["'\s.,;:!?]+$/g, "");
  if (!wanted) return "not-found";
  const text = quotable(passage);
  let cut = false;
  for (const match of text.matchAll(new RegExp(`(?<![a-z0-9])${escape(wanted)}(?![a-z0-9])`, "g"))) {
    const start = match.index;
    const end = start + wanted.length;
    const before = [...text.slice(0, start).matchAll(/[.!?](?=\s)/g)].at(-1);
    const after = /[.!?](?=\s|$)/.exec(text.slice(end));
    const sentence = text.slice(before ? before.index + 1 : 0, after ? end + after.index : undefined);
    if (negations(sentence) <= negations(wanted)) return "ok";
    cut = true;
  }
  return cut ? "negation-cut" : "not-found";
}
