/**
 * Synthetic parse-coverage fixtures. Every paragraph is invented: no real resume, personal or internal document text,
 * even with names removed. They reproduce the document patterns observed on 2026-12-01 (label-prefixed paragraphs,
 * goal, scope and reflection sections, profile sub-sections that each state an organization and period, an education
 * entry, and a long multi-project file), plus spoken-style interview notes (2026-12-23), each paragraph labelled with the role it should end up in.
 */

/** Bump when fixture paragraphs or roles change, so older coverage runs are reported as not comparable. */
export const PARSE_COVERAGE_FIXTURE_VERSION = "parse-coverage-fixtures-v2";

/**
 * `content`: must become evidence or context. `metadata`: an organization, role, period or technologies line that
 * a field should cite (or, when repeated, may be disposed as structural). `structural`: a title or heading.
 */
export type ExpectedBlockRole = "content" | "metadata" | "structural";

export interface ParseCoverageBlock {
  role: ExpectedBlockRole;
  text: string;
}

export interface ParseCoverageFixture {
  fixture_id: string;
  title: string;
  /** What the fixture is meant to stress, for the report. */
  pattern: string;
  blocks: ParseCoverageBlock[];
}

const c = (text: string): ParseCoverageBlock => ({ role: "content", text });
const m = (text: string): ParseCoverageBlock => ({ role: "metadata", text });
const s = (text: string): ParseCoverageBlock => ({ role: "structural", text });

const LABEL_PREFIXED: ParseCoverageFixture = {
  fixture_id: "label-prefixed-project",
  title: "Label-prefixed single project",
  pattern: "label-prefixed paragraphs with goal, challenge, decision, outcome and reflection sections",
  blocks: [
    s("Warehouse Slotting Optimiser"),
    m("Organization: Northwind Freight — Fulfilment Engineering"),
    m("Role: Backend developer"),
    m("Period: Mar 2024 – Feb 2025"),
    m("Technologies: Python, FastAPI, PostgreSQL, OR-Tools, React"),
    c("Background: Pickers in the regional warehouses walked long routes because fast-moving items were stored far from packing stations, and slot assignments were only reviewed once a year by hand."),
    c("Goal: Recommend weekly slot moves that shorten picking routes without disrupting replenishment, and give floor supervisors a way to accept or reject each move."),
    c("Contribution: Built the nightly job that scores every slot by pick frequency and travel distance, using order history from the last twelve weeks."),
    c("Contribution: Wrote the FastAPI service that returns ranked move proposals and records each supervisor decision for later tuning."),
    c("Challenge: Order history contained returns and cancelled lines that inflated pick counts, so they had to be filtered before scoring."),
    c("Challenge: Moves had to respect weight limits per shelf level, which turned a simple ranking into a constrained assignment problem."),
    c("Decision: Chose a constraint solver over a greedy heuristic after the greedy version proposed moves that broke shelf weight limits in testing."),
    c("Outcome: Average picking route length in the pilot warehouse fell by about 18% over two months (team result, measured by operations)."),
    c("Outcome: Supervisors accepted roughly two thirds of proposed moves, and rejected ones fed back into the scoring weights."),
    c("Reflection: Learned to involve the people who act on recommendations early, because their rejections explained more than the metrics did."),
  ],
};

const GOAL_SCOPE_REFLECTION: ParseCoverageFixture = {
  fixture_id: "goal-scope-reflection",
  title: "Goals, scope and reflections around a platform",
  pattern: "goal, scope and reflection sections that have no evidence kind in the v1 schema",
  blocks: [
    s("Release Readiness Dashboard"),
    m("Organization: Contoso Health — Platform Team"),
    m("Role: Full-stack developer"),
    m("Period: Jun 2023 – Dec 2023"),
    c("Background: Each product team tracked release checks in its own spreadsheet, so release managers could not see which services were blocked before a deployment window."),
    c("Goal: Give release managers one view of every service's readiness, with the blocking check named and a link to the owner."),
    c("Scope: The first version covers build status, open critical defects, pending database migrations and sign-off from the service owner, for production releases only."),
    c("Scope: Automatic rollback triggers and change-freeze calendars were planned for a later phase and are not part of this version."),
    c("Contribution: Designed the readiness rules engine so each team can declare its own checks in a short YAML file kept in its repository."),
    c("Contribution: Built the dashboard front end in React and TypeScript, including a filter for services blocked by a single check."),
    c("Challenge: Teams named the same check differently, so the rules engine needed a shared vocabulary before any dashboard view made sense."),
    c("Outcome: Release managers stopped collecting status by message before each window, and the weekly release meeting was shortened (team estimate)."),
    c("Reflection: Agreeing on shared terms with ten teams took longer than the code, and taught me to start cross-team tools with the vocabulary."),
  ],
};

const PROFILE_SUBSECTIONS: ParseCoverageFixture = {
  fixture_id: "profile-subsections",
  title: "Profile with sub-sections and education",
  pattern: "sub-sections that each state their own organization and period, plus an education entry",
  blocks: [
    s("Profile: Experience, Education and Working Style"),
    c("Software engineer with six years of backend and data work in retail and logistics, most recently on internal platforms."),
    s("Platform Engineering"),
    m("Organization: Contoso Retail"),
    m("Period: 2023 – 2025"),
    c("Maintained the shared deployment pipeline used by twelve product teams and cut average build time by moving test suites to parallel runners."),
    c("Introduced service templates so new services start with logging, health checks and alerting already configured."),
    s("Mentoring and Delivery"),
    m("Organization: Contoso Retail"),
    m("Period: 2022 – 2025"),
    c("Mentored three graduate engineers through their first year, pairing on code reviews and on-call shifts."),
    c("Coordinated delivery for a two-team checkout rewrite, keeping a single backlog and a fortnightly demo for stakeholders."),
    s("Ways of Working"),
    m("Organization: Contoso Retail"),
    m("Period: 2021 – 2023"),
    c("Prefers small, reversible changes behind feature flags, and writes a short design note before any change that crosses team boundaries."),
    s("Education"),
    c("Bachelor of Computer Science, University of Example, 2015 – 2019."),
    c("Final-year project: a route-planning prototype for delivery vans using open street data."),
  ],
};

function longProject(name: string, organization: string, period: string, topic: string, items: string[]): ParseCoverageBlock[] {
  return [
    s(name),
    m(`Organization: ${organization}`),
    m("Role: Software engineer"),
    m(`Period: ${period}`),
    c(`Background: ${topic}`),
    ...items.map((item) => c(item)),
  ];
}

const LONG_MULTI_PROJECT: ParseCoverageFixture = {
  fixture_id: "long-multi-project",
  title: "Long file with three projects",
  pattern: "a long three-project file (about 10k characters) where late paragraphs are easy to miss",
  blocks: [
    ...longProject(
      "Billing Reconciliation Service",
      "Fabrikam Payments — Finance Systems",
      "Jan 2022 – Aug 2023",
      "Finance analysts reconciled card settlements against internal ledgers by exporting both to spreadsheets each morning, which took several hours and still missed mismatches caused by partial refunds and currency conversion differences.",
      [
        "Goal: Match every settlement line to its ledger entry automatically, flag the unmatched ones with a reason, and give analysts a queue to resolve them within the same business day.",
        "Contribution: Designed the matching pipeline that normalises settlement files from three card processors into one schema before any comparison runs, including currency and fee fields.",
        "Contribution: Implemented matching rules for exact, partial-refund and split-capture cases, each with its own confidence level so analysts could trust high-confidence matches without review.",
        "Contribution: Built the analyst queue with filters by processor, reason and amount band, and an audit trail recording who resolved each line and how.",
        "Challenge: Processors sent corrections days after the original settlement file, so a line that matched on Monday could become unmatched on Thursday and the pipeline had to re-open it safely.",
        "Challenge: Currency conversion used different rounding at each processor, which created one-cent differences that looked like real mismatches unless tolerance rules were explicit.",
        "Decision: Stored every settlement file version instead of overwriting, so a re-opened match always pointed to the file that changed it, at the cost of more storage.",
        "Decision: Kept tolerance rules in configuration reviewed by finance rather than in code, because finance owned the definition of an acceptable difference.",
        "Outcome: Morning reconciliation time for the analyst team fell from about four hours to under one hour (team estimate after three months).",
        "Outcome: Unmatched lines older than two days dropped to near zero, and month-end close no longer waited on reconciliation.",
        "Scope: Chargebacks and disputes were tracked by a separate team and stayed out of the matching pipeline, which only exposes their identifiers for cross-reference.",
        "Reflection: Learned that financial tooling is judged by its audit trail as much as by its automation, because every automated decision must be explainable later.",
        "Contribution: Added a daily summary for the finance lead showing matched volume, open exceptions by age and the processors with the most late corrections, sent before the morning stand-up.",
        "Contribution: Wrote replay tooling that re-runs matching for a chosen day against stored file versions, so analysts could check what changed after a processor correction arrived.",
        "Contribution: Paired with the finance analysts for two weeks to label five hundred historical mismatches, which became the regression set for every new matching rule.",
        "Challenge: One processor occasionally delivered duplicate files with different names, and naive ingestion double-counted settlements until a content hash check rejected repeats.",
        "Challenge: Analysts worked in three time zones, so the definition of a business day for the same-day target had to follow the ledger's booking date rather than the server clock.",
        "Decision: Ran the new pipeline in parallel with the spreadsheet process for six weeks and compared both every morning before switching analysts over, rather than cutting over on a fixed date.",
        "Decision: Exposed match confidence to analysts as plain categories instead of percentages, after analysts said percentages invited arguments about borderline values.",
        "Outcome: The regression set caught two rule changes that would have silently unmatched partial refunds, before either reached production.",
        "Outcome: Auditors accepted the stored file versions and resolution trail as evidence for the reconciliation control, replacing a manual sampling exercise (team result).",
        "Scope: Ledger corrections themselves were still posted by finance in the accounting system; the pipeline only proposed them and never wrote to the ledger.",
        "Reflection: Running old and new processes side by side felt slow at the time, but it was the reason finance trusted the switch on the day it happened.",
      ],
    ),
    ...longProject(
      "Supplier Onboarding Portal",
      "Fabrikam Payments — Partner Platform",
      "Sep 2023 – Jun 2024",
      "New suppliers were onboarded through email threads and shared folders, so compliance checks were hard to track and suppliers often waited weeks without knowing what was missing.",
      [
        "Goal: Let suppliers submit documents and bank details in one portal, see which checks are pending, and get approved without email back-and-forth.",
        "Contribution: Built the document upload flow with virus scanning, type checks and expiry dates extracted for certificates that must be renewed.",
        "Contribution: Implemented the status page suppliers see, listing each compliance check, its owner and the expected waiting time.",
        "Contribution: Wrote the integration that sends verified bank details to the payments system and confirms the first test payment automatically.",
        "Challenge: Compliance rules differed by country and supplier size, so the list of required documents had to be generated per supplier rather than fixed.",
        "Challenge: Bank detail changes were a common fraud route, so any change after approval needed a second confirmation through a separate channel.",
        "Decision: Modelled checks as independent steps with their own owners instead of one linear form, so teams could work in parallel.",
        "Outcome: Median onboarding time for new suppliers fell from about three weeks to five working days (team result, measured by procurement).",
        "Outcome: Support emails from suppliers asking about their status dropped noticeably in the first quarter after launch.",
        "Scope: Supplier performance scoring and contract renewal reminders were planned for a later release and were not built in this project.",
        "Reflection: Gained experience designing for external users who do not know internal processes, and learned to write every status message for them.",
        "Contribution: Added reminders that warn suppliers thirty days before a certificate expires, with a direct link to upload the renewed document.",
        "Contribution: Built the internal review screen for compliance staff, showing each document beside the checks it satisfies and a history of earlier submissions.",
        "Contribution: Wrote end-to-end tests that create a synthetic supplier, upload every document type and walk the approval to the first test payment.",
        "Challenge: Some suppliers shared one login across several staff, so the audit trail needed to record the device and session as well as the account.",
        "Challenge: Large scanned documents timed out on slow connections, which required resumable uploads and a clear progress indicator for suppliers.",
        "Decision: Sent bank detail confirmations by phone call through the existing fraud team rather than building a new verification channel, to reuse a process auditors already trusted.",
        "Decision: Released the portal to new suppliers first and migrated existing suppliers only at their next renewal, to avoid asking hundreds of suppliers to re-submit at once.",
        "Outcome: Expired certificates found during audits fell sharply because reminders reached suppliers before the deadline (procurement estimate).",
        "Outcome: Compliance staff reported spending less time chasing missing documents, and the review queue rarely held items older than two days.",
        "Scope: Payments to suppliers after onboarding stayed in the existing payments system; the portal only handled onboarding and document renewals.",
        "Reflection: Writing the end-to-end supplier test early exposed confusing steps that no internal reviewer had noticed, and changed how I plan external-facing work.",
      ],
    ),
    ...longProject(
      "Customer Notification Hub",
      "Fabrikam Payments — Customer Platform",
      "Jul 2024 – Mar 2025",
      "Payment status emails, SMS messages and in-app alerts were sent by four different services, each with its own templates and retry rules, so customers sometimes received the same alert twice or not at all.",
      [
        "Goal: Route every customer notification through one service with shared templates, delivery tracking and per-customer channel preferences.",
        "Contribution: Designed the notification event schema that producing services publish to, with an idempotency key so retried events never send a second message.",
        "Contribution: Built the template service with versioned templates, preview rendering for reviewers and a fallback language when a translation is missing.",
        "Contribution: Implemented delivery tracking that records provider receipts for email and SMS and marks in-app alerts as seen when the customer opens them.",
        "Contribution: Migrated the first two producing services, keeping their old senders behind a flag until delivery rates matched for two weeks.",
        "Challenge: Providers reported delivery receipts minutes or hours late, so the tracking model had to treat a missing receipt as unknown rather than failed.",
        "Challenge: Customers in some regions required consent records before any marketing-adjacent message, which meant checking consent at send time, not at sign-up.",
        "Decision: Used a queue per channel instead of one shared queue, so a slow SMS provider could not delay email or in-app alerts.",
        "Decision: Left marketing campaigns on the existing campaign tool and limited the hub to transactional messages, to keep consent rules simple in the first release.",
        "Outcome: Duplicate payment alerts reported by customers dropped to almost none after the first two services moved to the hub (support team estimate).",
        "Outcome: Product teams added new notification types by writing a template and an event, without changing delivery code.",
        "Scope: Push notifications for the mobile apps were planned for a later phase and were not part of this project.",
        "Reflection: Learned to design retries around what the customer experiences, because a technically correct retry can still look like spam.",
      ],
    ),
  ],
};

/** The shape `add-gap-interviewer` saves: a heading, a job line without dates, then answers as the person typed them. */
const SPOKEN_NOTES: ParseCoverageFixture = {
  fixture_id: "spoken-interview-notes",
  title: "Interview notes in the person's own words",
  pattern: "first-person answers with team statements, a planned item, and a project name that repeats across jobs and answers",
  blocks: [
    s("Interview notes, 14 March 2026, 10:32"),
    m("Harvest Box Checkout, Senior Engineer, Contoso Grocers"),
    c("So at Contoso Grocers I ran the Harvest Box message queues myself, I did the upgrades and I was the one who got woken up when they fell behind."),
    c("I worked out the sizing for them as well. We had about nine thousand orders an hour on a Friday and I made sure there was room for double that."),
    c("We moved Harvest Box to the new payment provider that year. That was the whole team, I only looked after the refund part."),
    c("The plan was to split Harvest Box into two services but we never got to it before I left."),
    c("Honestly the thing I'm proudest of is the replay tool. I wrote it over a weekend, and support used it about twice a week after that."),
    m("Harvest Box Driver App, Engineer, Contoso Grocers"),
    c("I built the screen where drivers mark a Harvest Box as delivered, and it had to work with no signal in basements."),
    c("We tested it with six drivers. I went out in the van with two of them and changed the button size because of what I saw."),
    m("Community food bank website"),
    c("I look after the website for our local food bank, just me, a few hours a month. I moved it off an old server and it hasn't been down since."),
  ],
};

export function loadParseCoverageFixtures(): ParseCoverageFixture[] {
  return [GOAL_SCOPE_REFLECTION, LABEL_PREFIXED, LONG_MULTI_PROJECT, PROFILE_SUBSECTIONS, SPOKEN_NOTES].map((fixture) => ({
    ...fixture,
    blocks: fixture.blocks.map((block) => ({ ...block })),
  }));
}
