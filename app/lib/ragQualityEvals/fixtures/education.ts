import type { RagEvalFixtureInput } from "../fixtureSchema";
import { RAG_EVAL_FIXTURE_SCHEMA_VERSION } from "../versions";
import { LIVE_INITIAL, OFFLINE_EXACT } from "./thresholds";

const SURVEY = "Built the field survey app that records bird counts offline";
const THESIS = "Completed a final-year thesis on conflict-free replicated data types";
const ELECTIVES = "Took elective courses in compilers, databases and computer graphics";
const SHORT_COURSE = "Finished an eight-week online course on spreadsheet dashboards";

/** A degree requirement backed by an education experience (design D7, education stress). */
export const educationFixture: RagEvalFixtureInput = {
  schema_version: RAG_EVAL_FIXTURE_SCHEMA_VERSION,
  fixture_id: "education",
  title: "Education: a degree backed by an education experience (synthetic)",
  experience: {
    file_stem: "saltmarsh-survey-education",
    paragraphs: [
      "Saltmarsh Survey App (synthetic project). Role: Junior Developer at Saltmarsh Ecology, a fictional environmental consultancy, from July 2021 to March 2024.",
      "Built the field survey app that records bird counts offline and uploads them at the end of each day.",
      "Added photo attachments to survey records with on-device compression.",
      "Wrote the export that turns survey records into spreadsheets for the ecologists.",
      "Bachelor of Science in Computer Science, Westmere University, a fictional university, from September 2017 to June 2021.",
      "Completed a final-year thesis on conflict-free replicated data types for field apps, graded first class.",
      "Took elective courses in compilers, databases and computer graphics.",
      "Certificate in Data Analysis, Harbourline Online Academy, a fictional online school, completed in 2022.",
      "Finished an eight-week online course on spreadsheet dashboards and summary statistics.",
      "Tutored first-year students in introductory programming for two semesters.",
    ],
  },
  jd_text: [
    "Junior Software Engineer",
    "Required: Bachelor's degree in Computer Science or a related field.",
    "Required: Master's degree in Data Science.",
    "Required: build offline-capable mobile apps.",
  ].join("\n"),
  expected_requirements: [
    { id: "bachelor", text: "Bachelor's degree in Computer Science or a related field", importance: "required", match_any: ["bachelor"], expected_fit: ["strong"], stress: "education" },
    { id: "master", text: "Master's degree in Data Science", importance: "required", match_any: ["master"], expected_fit: ["missing", "weak"], stress: "education" },
    { id: "offline-apps", text: "Build offline-capable mobile apps", importance: "required", match_any: ["offline-capable", "offline capable"], expected_fit: ["strong", "partial"] },
  ],
  expected_evidence: {
    bachelor: [THESIS, ELECTIVES],
    "offline-apps": [SURVEY],
  },
  expected_gaps: ["master"],
  distractors: {
    master: [SHORT_COURSE],
  },
  tolerated_requirements: ["junior", "software engineer"],
  revision_plan: { kind: "single" },
  thresholds: { offline: OFFLINE_EXACT, live: LIVE_INITIAL },
  offline: {
    requirements: [
      { text: "Bachelor's degree in Computer Science or a related field", importance: "required", retrieval_query: "Bachelor's degree in Computer Science" },
      { text: "Master's degree in Data Science", importance: "required", retrieval_query: "Master's degree in Data Science" },
      { text: "Build offline-capable mobile apps", importance: "required", retrieval_query: "built offline-capable mobile apps" },
    ],
    search: {
      "Bachelor's degree in Computer Science": [THESIS, ELECTIVES],
      "Master's degree in Data Science": [],
      "built offline-capable mobile apps": [SURVEY],
    },
    report: [
      { requirement: 1, fit: "strong", rationale: "The cited passages come from a Computer Science degree.", cite: [THESIS, ELECTIVES] },
      { requirement: 2, fit: "missing", rationale: "No provided evidence shows a master's degree.", cite: [] },
      { requirement: 3, fit: "strong", rationale: "The cited passage shows a survey app that records offline.", cite: [SURVEY] },
    ],
  },
};
