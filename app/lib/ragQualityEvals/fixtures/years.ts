import type { RagEvalFixtureInput } from "../fixtureSchema";
import { RAG_EVAL_FIXTURE_SCHEMA_VERSION } from "../versions";
import { LIVE_INITIAL, OFFLINE_EXACT } from "./thresholds";

const CARD = "Wrote the Kotlin card-controls screen";
const TRIP = "Rebuilt the Kotlin driver app trip screen around coroutines";
const SHARED = "Leads the Kotlin Multiplatform module that shares appointment booking logic";
const LAB = "Wrote small Kotlin scripts that rename and sort microscope images";
const CLOJURE = "Wrote a Clojure job that aggregates ride events for the pricing team";

/**
 * Years with a skill across overlapping, ongoing and imprecise periods (design D7, years stress). Professional Kotlin
 * runs January 2015 to December 2019 once the overlap is merged, then February 2023 to the present; the lab period is
 * imprecise. Clojure covers about six months, below the three-year minimum.
 */
export const yearsFixture: RagEvalFixtureInput = {
  schema_version: RAG_EVAL_FIXTURE_SCHEMA_VERSION,
  fixture_id: "years",
  title: "Years: a skill across overlapping, ongoing and imprecise periods (synthetic)",
  experience: {
    file_stem: "brindle-android-career",
    paragraphs: [
      "Brindle Mobile Banking (synthetic project). Role: Android Engineer at Brindle Bank, a fictional retail bank, from January 2015 to June 2018.",
      "Wrote the Kotlin card-controls screen that lets customers freeze a lost card in two taps.",
      "Added biometric login to the Android app with the platform keystore.",
      "Cut cold-start time of the banking app from four seconds to under two.",
      "Copperleaf Rides (synthetic project). Role: Mobile Engineer at Copperleaf Mobility, a fictional ride-hailing company, from March 2017 to December 2019.",
      "Rebuilt the Kotlin driver app trip screen around coroutines so map updates no longer froze the interface.",
      "Shipped trip receipts that sync once the phone reconnects.",
      "Wrote a Clojure job that aggregates ride events for the pricing team during a six-month rotation in 2019.",
      "Thimble Health (synthetic project). Role: Senior Android Engineer at Thimble Health, a fictional telehealth company, from February 2023 to the present.",
      "Leads the Kotlin Multiplatform module that shares appointment booking logic between the Android and iOS apps.",
      "Introduced screenshot tests that catch layout regressions before each release.",
      "Ferncroft Lab Tools (synthetic project). Role: Research Assistant at Ferncroft College, a fictional college, for about a year around 2013.",
      "Wrote small Kotlin scripts that rename and sort microscope images for the lab.",
    ],
  },
  jd_text: [
    "Senior Android Engineer",
    "Required: at least 5 years of professional Kotlin experience.",
    "Required: 3 or more years of Clojure.",
    "Preferred: experience with Flutter.",
  ].join("\n"),
  expected_requirements: [
    { id: "kotlin-years", text: "At least 5 years of professional Kotlin experience", importance: "required", match_any: ["kotlin"], expected_fit: ["strong"], stress: "years" },
    { id: "clojure-years", text: "3 or more years of Clojure", importance: "required", match_any: ["clojure"], expected_fit: ["weak", "partial"], stress: "years" },
    { id: "flutter", text: "Experience with Flutter", importance: "preferred", match_any: ["flutter"], expected_fit: ["missing", "weak"] },
  ],
  expected_evidence: {
    "kotlin-years": [CARD, TRIP, SHARED, LAB],
    "clojure-years": [CLOJURE],
  },
  expected_gaps: ["flutter"],
  distractors: {},
  tolerated_requirements: ["android", "senior"],
  revision_plan: { kind: "single" },
  thresholds: { offline: OFFLINE_EXACT, live: LIVE_INITIAL },
  offline: {
    requirements: [
      { text: "At least 5 years of professional Kotlin experience", importance: "required", retrieval_query: "professional Kotlin development" },
      { text: "3 or more years of Clojure", importance: "required", retrieval_query: "Clojure development" },
      { text: "Experience with Flutter", importance: "preferred", retrieval_query: "Flutter apps" },
    ],
    search: {
      "professional Kotlin development": [CARD, TRIP, SHARED, LAB],
      "Clojure development": [CLOJURE],
      "Flutter apps": [],
    },
    report: [
      { requirement: 1, fit: "strong", rationale: "The cited passages show Kotlin work across roles spanning more than five years.", cite: [CARD, TRIP, SHARED] },
      { requirement: 2, fit: "weak", rationale: "The cited passage shows about six months of Clojure, below three years.", cite: [CLOJURE] },
      { requirement: 3, fit: "missing", rationale: "No provided evidence mentions Flutter.", cite: [] },
    ],
  },
};
