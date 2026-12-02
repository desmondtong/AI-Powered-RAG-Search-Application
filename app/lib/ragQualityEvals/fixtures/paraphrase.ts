import type { RagEvalFixtureInput } from "../fixtureSchema";
import { RAG_EVAL_FIXTURE_SCHEMA_VERSION } from "../versions";
import { LIVE_INITIAL, OFFLINE_EXACT } from "./thresholds";

const REMINDERS = "Tested three renewal reminder schedules on paying readers";
const IDLE = "Shut down idle staging machines every night and moved cold logs to archive storage";
const SIGNUP = "Cut the sign-up form from nine fields to three";
const WIKI = "Wrote a wiki page explaining how the finance team forecasts reader retention";
const DEMO = "Attended a vendor demo about cloud spend dashboards";
const CHART = "Reviewed the checkout conversion chart in the weekly product meeting";

/** Requirements whose wording shares no key terms with the evidence that proves them (design D7, paraphrase stress). */
export const paraphraseFixture: RagEvalFixtureInput = {
  schema_version: RAG_EVAL_FIXTURE_SCHEMA_VERSION,
  fixture_id: "paraphrase",
  title: "Paraphrase: evidence that proves a requirement in different words (synthetic)",
  experience: {
    file_stem: "quillon-subscriptions",
    paragraphs: [
      "Quillon Subscriptions (synthetic project). Role: Growth Engineer at Quillon Media, a fictional publishing company, from April 2019 to August 2022.",
      "Tested three renewal reminder schedules on paying readers; the winning schedule kept four percent more of them each quarter.",
      "Shut down idle staging machines every night and moved cold logs to archive storage, cutting the monthly hosting bill by a third.",
      "Cut the sign-up form from nine fields to three, so newcomers could pay within a minute of arriving.",
      "Wrote a wiki page explaining how the finance team forecasts reader retention.",
      "Attended a vendor demo about cloud spend dashboards.",
      "Reviewed the checkout conversion chart in the weekly product meeting.",
      "Built the paywall meter that counts free articles per reader per month.",
      "Added server-side rendering to article pages so search engines could index them.",
      "Wrote the email digest service that sends each reader five recommended stories every morning.",
      "Inkwell Podcasts (synthetic project). Role: Software Engineer at Inkwell Audio, a fictional podcast company, from September 2022 to October 2024.",
      "Built the episode upload pipeline that transcodes audio into three bitrates.",
      "Added chapter markers to the podcast player so listeners could skip sponsor breaks.",
      "Shared the on-call rotation for the episode upload pipeline with two other engineers.",
    ],
  },
  jd_text: [
    "Growth Engineer",
    "Required: reduce customer churn through retention experiments.",
    "Required: lower cloud infrastructure spend.",
    "Required: improve checkout conversion.",
    "Preferred: lead a localization program for five languages.",
  ].join("\n"),
  expected_requirements: [
    { id: "churn", text: "Reduce customer churn through retention experiments", importance: "required", match_any: ["churn", "retention"], expected_fit: ["strong", "partial"], stress: "paraphrase" },
    { id: "cloud-spend", text: "Lower cloud infrastructure spend", importance: "required", match_any: ["spend", "cloud cost"], expected_fit: ["strong", "partial"], stress: "paraphrase" },
    { id: "conversion", text: "Improve checkout conversion", importance: "required", match_any: ["conversion", "checkout"], expected_fit: ["strong", "partial"], stress: "paraphrase" },
    { id: "localization", text: "Lead a localization program for five languages", importance: "preferred", match_any: ["locali"], expected_fit: ["missing", "weak"] },
  ],
  expected_evidence: {
    churn: [REMINDERS],
    "cloud-spend": [IDLE],
    conversion: [SIGNUP],
  },
  expected_gaps: ["localization"],
  distractors: {
    churn: [WIKI],
    "cloud-spend": [DEMO],
    conversion: [CHART],
  },
  tolerated_requirements: ["growth engineer"],
  revision_plan: { kind: "single" },
  thresholds: { offline: OFFLINE_EXACT, live: LIVE_INITIAL },
  offline: {
    requirements: [
      { text: "Reduce customer churn through retention experiments", importance: "required", retrieval_query: "reduced customer churn with retention experiments" },
      { text: "Lower cloud infrastructure spend", importance: "required", retrieval_query: "lowered cloud infrastructure spend" },
      { text: "Improve checkout conversion", importance: "required", retrieval_query: "improved checkout conversion" },
      { text: "Lead a localization program for five languages", importance: "preferred", retrieval_query: "led a localization program" },
    ],
    search: {
      "reduced customer churn with retention experiments": [REMINDERS],
      "lowered cloud infrastructure spend": [IDLE],
      "improved checkout conversion": [SIGNUP],
      "led a localization program": [],
    },
    report: [
      { requirement: 1, fit: "strong", rationale: "The cited passage shows a reminder test that kept more paying readers.", cite: [REMINDERS] },
      { requirement: 2, fit: "strong", rationale: "The cited passage shows cutting the hosting bill.", cite: [IDLE] },
      { requirement: 3, fit: "partial", rationale: "The cited passage shows a shorter sign-up form that let newcomers pay sooner.", cite: [SIGNUP] },
      { requirement: 4, fit: "missing", rationale: "No provided evidence mentions localization.", cite: [] },
    ],
  },
};
