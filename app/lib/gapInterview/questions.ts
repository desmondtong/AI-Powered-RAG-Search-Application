/**
 * What a question may not do (design D4). The check catches invented figures and names, and wording that assumes. It
 * does not catch every slanted sentence; the evaluation measures the rest.
 */
import type { JdFitRequirementCategory } from "../jdFit/contracts";
import { GAP_INTERVIEW_MAX_QUESTION_CHARACTERS } from "./config";

/** Text a question may draw names and figures from. */
export interface QuestionBasis {
  /** The requirement, the user's answers and their approved evidence. */
  known: string[];
  /** Names from the other selected requirements, which this question may not bring up, in any spelling of case. */
  otherTerms: string[];
}

const OPENING: Record<JdFitRequirementCategory, string> = {
  "technical-skill": "What, if anything, have you done with this yourself, or with something close to it?",
  responsibility: "What work have you done, if any, that is like this?",
  "years-of-experience": "Which of your jobs or projects involved this, if any, and from when to when did you do it?",
  education: "What course, certificate or study have you completed, if any, that relates to this?",
  "soft-skill": "Can you describe a time, if there was one, when your work called for this, and what you did?",
};
const FOLLOW_UP = "What was your own part in that, if any, and what came of it?";

/** Names nothing but the requirement and assumes nothing. */
export function fixedQuestion(requirement: { text: string; category: JdFitRequirementCategory }, kind: "opening" | "follow_up") {
  return kind === "follow_up" ? FOLLOW_UP : `The job asks for: "${requirement.text}". ${OPENING[requirement.category]}`;
}

/** A sentence that yes or no answers: an agreeable person would say yes. */
const YES_OR_NO = /(?:^|[.!:]\s+)(?:(?:and|so|also),?\s+)?(?:did|do|does|have|has|had|was|were|are|is|would)\s+(?:you|your|it|that|this|the|they|there|any)\b/i;

/** The second half of a double question: "if anything" at the start does not cover it. */
const SECOND_HALF = /\band\s+(?:(?:how|why|when|where)|what(?:\s+[\w-]+){0,4})\s+did\s+you\b|\band\s+(?:did|was|were|is|are|have|has)\s+(?:you|your|it|that|this|they|those)\b/i;

const ASSUMING = [
  /\bi (?:assume|imagine|guess|suppose|take it|bet)\b/i,
  /\b(?:presumably|surely|no doubt|obviously)\b/i,
  /\bso you\b/i,
  /\byou (?:must|probably|clearly|obviously) \w+/i,
  /\b(?:right|correct|yes|(?:did|were|was|have|had|is|are)n['’]t (?:you|it))\s*[?？]/i,
];

/** Levels of ownership. Each group may be used only when the requirement or the user has used one of its words. */
const OWNERSHIP = [
  ["lead", "leads", "led", "leading", "leader", "leadership"],
  ["manage", "manages", "managed", "managing", "manager", "management"],
  ["own", "owned", "owning", "owner", "ownership"],
  ["drive", "drove", "driven", "driving"],
  ["head", "headed", "heading"],
  ["spearhead", "spearheaded", "spearheading"],
  ["supervise", "supervised", "supervising", "supervisor", "supervision"],
  ["architect", "architected", "architecting"],
  ["oversee", "oversaw", "overseen", "overseeing"],
];

/** Figures in words. "One" and "two" are left out: "one example" is not a claim. */
const NUMBER_WORDS = new Set(
  ("three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty sixty seventy eighty ninety hundred hundreds " +
    "thousand thousands million millions billion dozen dozens half double doubled doubling triple tripled tripling twice percent").split(" "),
);

const words = (text: string) => (text.match(/[\p{L}\p{N}][\p{L}\p{N}+#.]*/gu) ?? []).map((word) => word.replace(/\.+$/, ""));
const figures = (text: string) => (text.match(/\d[\d.,]*/g) ?? []).map((figure) => figure.replace(/[.,]+$/, "").replaceAll(",", ""));

/** Words that look like a name: a capital inside a sentence, or capitals, digits or signs inside the word. */
function names(question: string) {
  const found: string[] = [];
  for (const match of question.matchAll(/[\p{L}\p{N}][\p{L}\p{N}+#.]*/gu)) {
    const word = match[0].replace(/\.+$/, "");
    const before = question.slice(0, match.index).trimEnd();
    const starts = before === "" || /[.!?:。？！]["'”’)]?$/.test(before);
    const inside = /^.+\p{Lu}|[+#.]|^(?=.*\p{L})(?=.*\d)/u.test(word);
    if (word !== "I" && (inside || (!starts && /^\p{Lu}/u.test(word)))) found.push(word);
  }
  return found;
}

/**
 * An opening that asks only about the job's own words invites a yes: in the first recorded evaluation it drew false
 * claims, and the same question with "or with something close to it" drew none. The model often leaves that out, so
 * code adds it. Returns null when it is missing and cannot be added. Questions in other languages are left as they are.
 */
export function withCloseExperience(question: string): string | null {
  if (/\b(?:close|closest|similar|related|comparable)\b|\bsomething like\b|\balong (?:those|these) lines\b/i.test(question)) return question;
  const ending = /\bwith (that|this|it|those|these|them)\s*\?$/i.exec(question);
  if (ending) return `${question.replace(/\s*\?$/, "")}, or with something close to ${/^th(?:ose|ese|em)$/i.test(ending[1]) ? "them" : "it"}?`;
  return /\b(?:what|which|have|you|the job)\b/i.test(question) ? null : question;
}

/** What is wrong with a question, in words the model can act on. Empty when it may be shown. */
export function questionIssues(question: string, basis: QuestionBasis): string[] {
  const issues: string[] = [];
  const known = basis.known.join("\n");
  const knownWords = new Set(words(known).map((word) => word.toLowerCase()));
  const knownFigures = new Set(figures(known));
  const asked = words(question).map((word) => word.toLowerCase());

  if (question.length > GAP_INTERVIEW_MAX_QUESTION_CHARACTERS) issues.push(`The question is longer than ${GAP_INTERVIEW_MAX_QUESTION_CHARACTERS} characters.`);
  if ((question.match(/[?？]/g) ?? []).length !== 1) issues.push("Ask exactly one question, with one question mark.");

  const newFigures = [...figures(question).filter((figure) => !knownFigures.has(figure)), ...asked.filter((word) => NUMBER_WORDS.has(word) && !knownWords.has(word))];
  if (newFigures.length > 0) issues.push(`The person has not given this figure: ${newFigures.join(", ")}. Ask openly for the result instead.`);

  const others = basis.otherTerms
    .map((term) => words(term).map((word) => word.toLowerCase()))
    .filter((term) => term.length > 0 && !term.every((word) => knownWords.has(word)) && ` ${asked.join(" ")} `.includes(` ${term.join(" ")} `))
    .map((term) => term.join(" "));
  const newNames = [...new Set([...names(question).filter((name) => !knownWords.has(name.toLowerCase())), ...others])];
  if (newNames.length > 0) issues.push(`The person has not mentioned: ${newNames.join(", ")}. Do not bring up names they have not used.`);

  if (ASSUMING.some((pattern) => pattern.test(question))) issues.push("The wording assumes an answer. Ask openly what they did.");
  if (YES_OR_NO.test(question)) issues.push('Yes or no could answer this. Ask "What, if anything, ..." instead.');
  const asking = question.slice(Math.max(question.lastIndexOf(". "), question.lastIndexOf('". ')) + 1);
  if (SECOND_HALF.test(asking)) issues.push('The part after "and" assumes an answer. Ask about one thing only.');
  if (/\bsuch as\b|\be\.g\./i.test(asking)) issues.push("Do not offer an example of an answer.");
  for (const group of OWNERSHIP) {
    if (group.some((word) => knownWords.has(word))) continue;
    const used = new RegExp(`\\b(?:you|your)\\s+(?:\\w+ly\\s+|also\\s+|then\\s+|personally\\s+)?(${group.join("|")})\\b(?!\\s+(?:part|role|work|words|contribution|share))`, "i").exec(question);
    if (used) issues.push(`"${used[1]}" assumes a role the person has not claimed. Ask what their own part was.`);
  }
  return issues;
}
