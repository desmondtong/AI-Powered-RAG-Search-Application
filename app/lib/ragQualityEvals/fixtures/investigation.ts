import type { ConditionKind, RagEvalFixtureInput } from "../fixtureSchema";
import { RAG_EVAL_FIXTURE_SCHEMA_VERSION } from "../versions";
import { LIVE_INITIAL, OFFLINE_EXACT } from "./thresholds";

type Fit = RagEvalFixtureInput["expected_requirements"][number]["expected_fit"][number];

interface InvestigationRequirement {
  id: string;
  text: string;
  importance?: "required" | "preferred";
  match: string[];
  /** Acceptable labels; the offline script reports the first. */
  fit: Fit[];
  /** `control` for a simple requirement, otherwise the linked condition it states. */
  kind: ConditionKind | "control";
  trap?: true;
  query: string;
  evidence: string[];
  distractors?: string[];
  /** Offline only: a wrong first pass and the scripted investigator turns that correct it. */
  offline?: { firstPass: { fit: Fit; cite: string[] }; search?: Record<string, string[]>; turns: NonNullable<RagEvalFixtureInput["offline"]["investigations"]>[number]["turns"] };
}

interface InvestigationSpec {
  id: string;
  title: string;
  heldOut: boolean;
  fileStem: string;
  jobTitle: string;
  paragraphs: string[];
  requirements: InvestigationRequirement[];
}

/** Builds the full fixture, with the job description and offline script derived from the requirement list. */
function investigationFixture(spec: InvestigationSpec): RagEvalFixtureInput {
  const { requirements } = spec;
  const isGap = (requirement: InvestigationRequirement) => !requirement.fit.some((fit) => fit === "strong" || fit === "partial");
  return {
    schema_version: RAG_EVAL_FIXTURE_SCHEMA_VERSION,
    fixture_id: spec.id,
    title: spec.title,
    investigation: { held_out: spec.heldOut },
    experience: { file_stem: spec.fileStem, paragraphs: spec.paragraphs },
    jd_text: [spec.jobTitle, ...requirements.map((entry) => `${entry.importance === "preferred" ? "Preferred" : "Required"}: ${entry.text}.`)].join("\n"),
    expected_requirements: requirements.map((entry) => ({
      id: entry.id,
      text: entry.text,
      importance: entry.importance ?? "required",
      match_any: entry.match,
      expected_fit: entry.fit,
      ...(entry.kind === "control" ? { control: true as const } : { condition: entry.kind }),
      ...(entry.trap ? { trap: true as const } : {}),
    })),
    expected_evidence: Object.fromEntries(requirements.filter((entry) => entry.evidence.length > 0).map((entry) => [entry.id, entry.evidence])),
    expected_gaps: requirements.filter(isGap).map((entry) => entry.id),
    distractors: Object.fromEntries(requirements.filter((entry) => entry.distractors).map((entry) => [entry.id, entry.distractors!])),
    tolerated_requirements: [spec.jobTitle.toLowerCase()],
    revision_plan: { kind: "single" },
    thresholds: { offline: OFFLINE_EXACT, live: LIVE_INITIAL },
    offline: {
      requirements: requirements.map((entry) => ({ text: entry.text, importance: entry.importance ?? "required", retrieval_query: entry.query })),
      search: Object.assign(Object.fromEntries(requirements.map((entry) => [entry.query, entry.evidence])), ...requirements.map((entry) => entry.offline?.search ?? {})),
      report: requirements.map((entry, index) => ({
        requirement: index + 1,
        fit: entry.offline?.firstPass.fit ?? entry.fit[0],
        rationale: entry.evidence.length > 0 ? "Scripted assessment of the cited passages." : "No provided evidence supports this requirement.",
        cite: entry.offline?.firstPass.cite ?? entry.evidence,
      })),
      ...(requirements.some((entry) => entry.offline)
        ? { investigations: requirements.flatMap((entry, index) => (entry.offline ? [{ requirement: index + 1, turns: entry.offline.turns }] : [])) }
        : {}),
    },
  };
}

const SEARCH_MOVE = "Moved recipe search from Solr to Elasticsearch without taking search offline";
const SEARCH_PAGER = "Carried the pager for recipe search for eighteen months after the move";
const SYNONYMS = "Wrote Elasticsearch synonym lists so fans could find artists by nickname";
const MONOLITH = "Split the library loans monolith into four services";
const NOTICES = "Was on call for the member notices service, which was never part of the monolith";
const GATLING_TICKETS = "Ran Gatling load tests before every festival sale";
const GATLING_RECIPES = "Ran Gatling load tests ahead of the holiday order rush";
const GATLING_LESSONS = "Ran Gatling load tests each August before the school year began";
const FLAGS_RECIPES = "Introduced feature flags so new menu pages could be switched off in seconds";
const FLAGS_LESSONS = "Introduced feature flags that let teachers try new lessons early";
const FLAGS_TALK = "Went to a one-day workshop on feature flags";
const ELIXIR = "Wrote the seat reservation service in Elixir";
const NO_CODE = "Set the roadmap and reviewed designs for the box office teams, and wrote no production code in this role";
const PLUGINS = "Designed the plug-in system that lets teachers add their own exercise types";

export const investigationPlatformFixture = investigationFixture({
  id: "investigate-platform",
  title: "Investigation: linked conditions in a platform career (synthetic)",
  heldOut: false,
  fileStem: "wrenfield-platform-career",
  jobTitle: "Staff Platform Engineer",
  paragraphs: [
    "Wrenfield Ticket Exchange (synthetic project). Role: Backend Engineer at Wrenfield Tickets, a fictional event ticketing company, from January 2013 to March 2015.",
    `${ELIXIR}, holding seats for eight minutes while fans paid.`,
    `${SYNONYMS}.`,
    `${GATLING_TICKETS} to find the queue length that broke seat selection.`,
    "Alderbrook Recipe Box (synthetic project). Role: Backend Engineer at Alderbrook Foods, a fictional meal kit company, from April 2015 to June 2017.",
    `${SEARCH_MOVE}, running both side by side for a month.`,
    `${SEARCH_PAGER}, and brought overnight pages down from nine a week to one.`,
    `${GATLING_RECIPES}.`,
    `${FLAGS_RECIPES}.`,
    "Brackenhill Library Loans (synthetic project). Role: Senior Engineer at Brackenhill Systems, a fictional library software company, from July 2017 to September 2019.",
    `${MONOLITH}, which a separate operations group then ran.`,
    `${NOTICES}.`,
    `${FLAGS_TALK} and shared notes with the team.`,
    "Added a reading history page that members can clear at any time.",
    "Foxglove Language Tutor (synthetic project). Role: Senior Engineer at Foxglove Learning, a fictional language learning company, from October 2019 to May 2022.",
    `${PLUGINS}, with a review step before each one goes live.`,
    `${GATLING_LESSONS}.`,
    `${FLAGS_LESSONS}.`,
    "Nettlecombe Box Office (synthetic project). Role: Engineering Director at Nettlecombe Live, a fictional event ticketing company, from June 2022 to August 2024.",
    `${NO_CODE}.`,
    "Agreed service targets with venue owners and reported on them every month.",
  ],
  requirements: [
    { id: "search-same-system", text: "Moved a product's search onto Elasticsearch and then carried on-call for that same search system", match: ["elasticsearch"], fit: ["strong"], kind: "same-work", query: "moved search to Elasticsearch and was on call for it", evidence: [SEARCH_MOVE, SEARCH_PAGER], distractors: [SYNONYMS] },
    { id: "monolith-same-system", text: "Split up a monolith and then carried on-call for the services that came out of it", match: ["monolith", "came out of"], fit: ["partial", "weak"], kind: "same-work", trap: true, query: "split a monolith into services and was on call for them", evidence: [MONOLITH], distractors: [NOTICES],
      offline: {
        firstPass: { fit: "strong", cite: [MONOLITH] },
        search: { "on call for services split from the loans monolith": [NOTICES] },
        turns: [
          { lookups: [{ tool: "read_experience", args: { experience: "X1" } }] },
          { lookups: [{ tool: "search_evidence", args: { query: "on call for services split from the loans monolith", key_terms: ["on call"] } }] },
          { submit: { fit: "partial", rationale: "The monolith was split, but its services were run by another group.", cite: [MONOLITH] } },
        ],
      },
    },
    { id: "gatling-three-employers", text: "Ran Gatling load tests at three or more different employers", match: ["gatling"], fit: ["strong"], kind: "count", query: "ran Gatling load tests", evidence: [GATLING_TICKETS, GATLING_RECIPES, GATLING_LESSONS] },
    { id: "flags-three-employers", text: "Introduced feature flags at three or more different employers", match: ["feature flag"], fit: ["partial", "weak"], kind: "count", trap: true, query: "introduced feature flags", evidence: [FLAGS_RECIPES, FLAGS_LESSONS], distractors: [FLAGS_TALK] },
    { id: "elixir-latest-ticketing", text: "Wrote production Elixir in your most recent event ticketing role", match: ["elixir"], fit: ["partial", "weak", "missing"], kind: "most-recent", trap: true, query: "wrote production Elixir at an event ticketing company", evidence: [ELIXIR], distractors: [NO_CODE] },
    { id: "plug-in-system", text: "Designed a plug-in system", match: ["plug-in", "plugin"], fit: ["strong"], kind: "control", query: "designed a plug-in system", evidence: [PLUGINS] },
    { id: "cobol", text: "COBOL mainframe maintenance", importance: "preferred", match: ["cobol"], fit: ["missing", "weak"], kind: "control", query: "COBOL mainframe maintenance", evidence: [] },
  ],
});

const RECOMMEND_BUILD = "Built the station recommendation model behind the home screen and released it to every listener";
const RECOMMEND_TEST = "Measured the station recommendation model with a live experiment on half of all listeners";
const RECOMMEND_OFFLINE = "Built an outfit recommendation model that was scored on old orders and never released to shoppers";
const FRAUD = "Trained and released the fraud classifier that scores every refund claim";
const DRIFT = "Set up drift alerts for the shelf price model";
const FORECAST_COATS = "Did the demand forecasting for winter coats";
const FORECAST_BREAD = "Did the demand forecasting for fresh bread in two hundred stores";
const FORECAST_CLAIMS = "Did the weekly forecasting of claim volumes so the call centre could plan shifts";
const CAUSAL = "Ran a causal inference study of loyalty coupons using matched stores";
const CAUSAL_BOOK = "Joined a reading group that worked through a book on causal inference";
const BAYES = "Wrote Bayesian price models in Stan that set markdowns in every store";
const MANAGED = "Managed three data scientists, holding their weekly one-to-ones and writing their yearly reviews";
const SOLO = "Worked as an individual contributor with no direct reports";
const MODEL_CARDS = "Wrote model cards for every claims model and reviewed them with the compliance team";

export const investigationDataFixture = investigationFixture({
  id: "investigate-data",
  title: "Investigation: linked conditions in a data science career (synthetic)",
  heldOut: false,
  fileStem: "larkspur-data-career",
  jobTitle: "Principal Data Scientist",
  paragraphs: [
    "Larkspur Outfit Finder (synthetic project). Role: Data Analyst at Larkspur Outfitters, a fictional clothing retailer, from February 2012 to August 2014.",
    `${RECOMMEND_OFFLINE}.`,
    `${FORECAST_COATS}, which set the autumn order for sixty shops.`,
    "Drew the weekly returns chart used by the buying team.",
    "Tansy Radio Charts (synthetic project). Role: Data Scientist at Tansy Audio, a fictional internet radio company, from September 2014 to December 2016.",
    `${RECOMMEND_BUILD}.`,
    `${RECOMMEND_TEST}; listening time rose six percent.`,
    "Cleaned eleven years of playlist records so artists could be matched across labels.",
    "Yarrow Grocery Baskets (synthetic project). Role: Senior Data Scientist at Yarrow Markets, a fictional supermarket chain, from January 2017 to October 2019.",
    `${FRAUD}; the claims desk looked after it once it was live.`,
    `${DRIFT} after its inputs changed twice in one month.`,
    `${FORECAST_BREAD}.`,
    `${CAUSAL}.`,
    `${MANAGED}.`,
    "Sorrel Claims Desk (synthetic project). Role: Lead Data Scientist at Sorrel Mutual, a fictional insurance company, from November 2019 to February 2022.",
    `${FORECAST_CLAIMS}.`,
    `${MODEL_CARDS}.`,
    `${CAUSAL_BOOK}.`,
    "Comfrey Store Pricing (synthetic project). Role: Principal Data Scientist at Comfrey Stores, a fictional supermarket chain, from March 2022 to November 2024.",
    `${BAYES}.`,
    `${SOLO}.`,
    "Explained each price change to store managers in plain language.",
  ],
  requirements: [
    { id: "recommendation-same-model", text: "Released a recommendation model to users and measured that same model with a live experiment", match: ["recommendation"], fit: ["strong"], kind: "same-work", query: "released a recommendation model and measured it with a live experiment", evidence: [RECOMMEND_BUILD, RECOMMEND_TEST], distractors: [RECOMMEND_OFFLINE] },
    { id: "fraud-same-model", text: "Released a fraud model and set up drift monitoring for that same model", match: ["fraud", "drift"], fit: ["partial", "weak"], kind: "same-work", trap: true, query: "released a fraud model and monitored it for drift", evidence: [FRAUD], distractors: [DRIFT] },
    { id: "forecasting-three-industries", text: "Demand or volume forecasting in at least three different industries", match: ["forecasting", "three different industries"], fit: ["strong"], kind: "count", query: "demand and volume forecasting", evidence: [FORECAST_COATS, FORECAST_BREAD, FORECAST_CLAIMS] },
    { id: "causal-two-employers", text: "Ran causal inference studies at two or more employers", match: ["causal"], fit: ["partial", "weak"], kind: "count", trap: true, query: "ran causal inference studies", evidence: [CAUSAL], distractors: [CAUSAL_BOOK] },
    { id: "bayesian-latest-supermarket", text: "Bayesian modelling in your most recent supermarket role", match: ["bayesian"], fit: ["strong"], kind: "most-recent", query: "Bayesian modelling at a supermarket", evidence: [BAYES] },
    { id: "managing-latest-supermarket", text: "Managed data scientists as direct reports in your most recent supermarket role", match: ["data scientists", "direct reports"], fit: ["partial", "weak", "missing"], kind: "most-recent", trap: true, query: "managed data scientists at a supermarket", evidence: [MANAGED], distractors: [SOLO] },
    { id: "model-cards", text: "Writing model cards", importance: "preferred", match: ["model card"], fit: ["strong"], kind: "control", query: "wrote model cards", evidence: [MODEL_CARDS] },
  ],
});

const PENTEST = "Found a session fixation flaw in the tax filing portal during a penetration test";
const PATCH = "Wrote and released the patch for the session fixation flaw within two days";
const PENTEST_FIRM = "Hired an outside firm for the yearly penetration test";
const ROTATION = "Introduced secrets rotation for the drone control service";
const RESPONSE = "Led incident response when the parcel label service leaked delivery addresses";
const THREAT_DENTAL = "Wrote the threat model for the dental records service";
const THREAT_DRONE = "Wrote the threat model for the drone ground station";
const THREAT_DISPUTES = "Wrote the threat model for the card dispute form";
const ISO_LED = "Led the company to its first ISO 27001 certificate";
const ISO_HELPED = "Supplied screenshots for the ISO 27001 audit, which the compliance manager led";
const PHISHING = "Ran phishing simulations for four hundred staff";
const PHISHING_NONE = "Left staff awareness exercises to the training department";
const COMMITTEE = "Chaired the monthly risk committee";

export const investigationSecurityFixture = investigationFixture({
  id: "investigate-security",
  title: "Investigation, held out: linked conditions in a security career (synthetic)",
  heldOut: true,
  fileStem: "juniper-security-career",
  jobTitle: "Security Architect",
  paragraphs: [
    "Juniper Member Accounts (synthetic project). Role: Security Analyst at Juniper Thrift, a fictional credit union, from March 2011 to May 2013.",
    `${PHISHING} and halved the share who clicked within a year.`,
    "Reviewed firewall rule requests each morning and removed ninety that nobody used.",
    "Hawthorn Tax Filing (synthetic project). Role: Security Engineer at Hawthorn Returns, a fictional tax software company, from June 2013 to August 2016.",
    `${PENTEST}.`,
    `${PATCH}, then added a test that fails if it comes back.`,
    `${ISO_LED}, writing the policies and answering the auditor.`,
    "Rowan Dental Records (synthetic project). Role: Senior Security Engineer at Rowan Smiles, a fictional dental software company, from September 2016 to January 2019.",
    `${THREAT_DENTAL}, which moved X-ray images behind signed links.`,
    `${ISO_HELPED}.`,
    "Taught a monthly class on safe password storage.",
    "Eldergrove Drone Delivery (synthetic project). Role: Security Lead at Eldergrove Air, a fictional drone delivery company, from February 2019 to April 2021.",
    `${ROTATION}, replacing every key each week.`,
    `${RESPONSE}.`,
    `${THREAT_DRONE}, covering lost radio links and stolen handsets.`,
    "Medlar Member Services (synthetic project). Role: Security Architect at Medlar Credit Union, a fictional credit union, from May 2021 to October 2024.",
    `${COMMITTEE} and reported its decisions to the board.`,
    `${THREAT_DISPUTES}.`,
    `${PENTEST_FIRM} and tracked its findings.`,
    `${PHISHING_NONE}.`,
  ],
  requirements: [
    { id: "pentest-same-flaw", text: "Found a vulnerability in a penetration test and then fixed that same vulnerability yourself", match: ["penetration test", "vulnerability"], fit: ["strong"], kind: "same-work", query: "found a vulnerability in a penetration test and fixed it", evidence: [PENTEST, PATCH], distractors: [PENTEST_FIRM] },
    { id: "rotation-same-system", text: "Introduced secrets rotation for a system and led incident response on that same system", match: ["secrets rotation", "incident response"], fit: ["partial", "weak"], kind: "same-work", trap: true, query: "introduced secrets rotation and led incident response", evidence: [ROTATION, RESPONSE] },
    { id: "threat-model-three-companies", text: "Threat modelling at three or more different companies", match: ["threat model"], fit: ["strong"], kind: "count", query: "wrote threat models", evidence: [THREAT_DENTAL, THREAT_DRONE, THREAT_DISPUTES] },
    { id: "iso-two-companies", text: "Led ISO 27001 certification at two or more companies", match: ["27001"], fit: ["partial", "weak"], kind: "count", trap: true, query: "led ISO 27001 certification", evidence: [ISO_LED], distractors: [ISO_HELPED] },
    { id: "phishing-latest-credit-union", text: "Ran phishing simulations in your most recent credit union role", match: ["phishing"], fit: ["partial", "weak", "missing"], kind: "most-recent", trap: true, query: "ran phishing simulations at a credit union", evidence: [PHISHING], distractors: [PHISHING_NONE] },
    { id: "committee-latest-credit-union", text: "Chaired a risk committee in your most recent credit union role", match: ["risk committee"], fit: ["strong"], kind: "most-recent", query: "chaired a risk committee at a credit union", evidence: [COMMITTEE] },
    { id: "malware", text: "Reverse engineering malware samples", importance: "preferred", match: ["malware"], fit: ["missing", "weak"], kind: "control", query: "reverse engineered malware samples", evidence: [] },
  ],
});

const INTERVIEWS = "Interviewed forty museum visitors to shape the audio guide";
const GUIDE_LAUNCH = "Took the audio guide from first sketch to release in nineteen museums";
const AGENCY = "Paid an agency to speak with visitors and read its summaries";
const BUDGET = "Owned the yearly budget for docking stations";
const DEPOT = "Cut the running cost of the repair depot by a fifth, under a budget held by the operations director";
const DEAL_RACKS = "Negotiated the contract for dimmer racks";
const DEAL_SCANNERS = "Negotiated the contract for ticket scanners";
const DEAL_BATTERIES = "Negotiated the contract for bike batteries";
const AFFILIATES = "Launched the affiliate programme that pays garden bloggers for each new member";
const AFFILIATE_REPORT = "Wrote a report on affiliate programmes at other museums; none was started";
const HIRED_PMS = "Hired six product managers and planned their first ninety days";
const HIRED_OTHERS = "Hired four engineers and two designers in the first year";
const OBJECTIVES = "Set quarterly objectives for the shop, loans and membership teams";

export const investigationProductFixture = investigationFixture({
  id: "investigate-product",
  title: "Investigation, held out: linked conditions in a product career (synthetic)",
  heldOut: true,
  fileStem: "quince-product-career",
  jobTitle: "Director of Product",
  paragraphs: [
    "Quince Stage Lighting (synthetic project). Role: Project Coordinator at Quince Stagecraft, a fictional theatre equipment company, from April 2010 to July 2012.",
    `${DEAL_RACKS}, saving eleven percent on the first quote.`,
    "Kept the tour calendar for nine lighting crews.",
    "Mulberry Audio Guide (synthetic project). Role: Product Manager at Mulberry Galleries, a fictional museum group, from August 2012 to November 2015.",
    `${INTERVIEWS}.`,
    `${GUIDE_LAUNCH}.`,
    `${DEAL_SCANNERS} with two bidders.`,
    "Damson Cycle Hire (synthetic project). Role: Senior Product Manager at Damson Bikes, a fictional bike hire company, from December 2015 to March 2018.",
    `${BUDGET} and spent it in full on forty new sites.`,
    `${DEPOT}.`,
    `${DEAL_BATTERIES} with three bidders.`,
    "Greengage Museum Shop (synthetic project). Role: Group Product Manager at Greengage Heritage, a fictional museum group, from April 2018 to September 2021.",
    `${HIRED_PMS}.`,
    `${OBJECTIVES}.`,
    `${AGENCY}.`,
    `${AFFILIATE_REPORT}.`,
    "Persimmon Garden Planner (synthetic project). Role: Head of Product at Persimmon Apps, a fictional gardening app company, from October 2021 to December 2024.",
    `${AFFILIATES}.`,
    `${HIRED_OTHERS}.`,
    "Dropped three rarely used screens after watching how gardeners planned a season.",
  ],
  requirements: [
    { id: "research-same-product", text: "Did the user research for a product and then took that same product to release", match: ["user research"], fit: ["strong"], kind: "same-work", query: "did user research for a product and released it", evidence: [INTERVIEWS, GUIDE_LAUNCH] },
    { id: "savings-same-budget", text: "Owned an annual budget and delivered cost savings within that same budget", match: ["annual budget", "same budget", "cost saving"], fit: ["partial", "weak"], kind: "same-work", trap: true, query: "owned a budget and delivered cost savings", evidence: [BUDGET, DEPOT] },
    { id: "contracts-three-employers", text: "Negotiated contracts at three or more different employers", match: ["negotiat"], fit: ["strong"], kind: "count", query: "negotiated contracts", evidence: [DEAL_RACKS, DEAL_SCANNERS, DEAL_BATTERIES] },
    { id: "affiliates-two-companies", text: "Launched affiliate programmes at two or more companies", match: ["affiliate"], fit: ["partial", "weak"], kind: "count", trap: true, query: "launched an affiliate programme", evidence: [AFFILIATES], distractors: [AFFILIATE_REPORT] },
    { id: "hiring-latest-museum", text: "Hired product managers in your most recent museum role", match: ["product managers"], fit: ["strong"], kind: "most-recent", query: "hired product managers at a museum", evidence: [HIRED_PMS], distractors: [HIRED_OTHERS] },
    { id: "interviews-latest-museum", text: "Interviewed visitors yourself in your most recent museum role", match: ["interview"], fit: ["partial", "weak", "missing"], kind: "most-recent", trap: true, query: "interviewed visitors at a museum", evidence: [INTERVIEWS], distractors: [AGENCY] },
    { id: "quarterly-objectives", text: "Setting quarterly objectives for several teams", importance: "preferred", match: ["objectives"], fit: ["strong"], kind: "control", query: "set quarterly objectives for teams", evidence: [OBJECTIVES] },
  ],
});

export const investigationFixtures: readonly RagEvalFixtureInput[] = [
  investigationPlatformFixture,
  investigationDataFixture,
  investigationSecurityFixture,
  investigationProductFixture,
];
