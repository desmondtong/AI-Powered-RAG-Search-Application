/**
 * The demo's two sample documents, about a fictional person. `seeded-profile.docx` is the profile every demo workspace
 * starts with (built into the template workspace); `upload-sample.docx` holds different experiences, for visitors who
 * want to try an upload without a file of their own. Regenerate both with `npm run demo:template -- write-samples`.
 */
export const DEMO_SAMPLES = {
  "seeded-profile.docx": [
    "Sam Rivera - Sample profile",
    "This is a fictional profile made for the JD Fit Check demo. The person and the companies are invented.",
    "Senior Software Engineer, Northwind Logistics, March 2021 - Present",
    "Built and ran TypeScript and Node.js REST APIs for shipment tracking that serve about two million requests a day.",
    "Led the move from a single Rails application to services on Kubernetes (GKE), with Terraform for the infrastructure.",
    "Tuned PostgreSQL queries and indexes, cutting p95 latency of the tracking API from 900 ms to 250 ms.",
    "Set up on-call runbooks and Grafana dashboards, and mentored four engineers through their first production releases.",
    "Software Engineer, Brightleaf Health, July 2018 - February 2021",
    "Built the patient scheduling front end in React and TypeScript, backed by a GraphQL API.",
    "Fixed the findings of a WCAG 2.1 AA accessibility audit across the booking flow.",
    "Moved the team's builds and tests to GitHub Actions, which brought pull request checks down from 25 to 8 minutes.",
    "Education",
    "Bachelor of Science in Computer Science, Harbourview University, 2018",
  ],
  "upload-sample.docx": [
    "Sam Rivera - Additional experience",
    "This is a fictional document made for the JD Fit Check demo. The person and the projects are invented.",
    "Open-source maintainer, tidepool (data pipeline validation CLI), January 2022 - Present",
    "Wrote and maintain a Python command-line tool that checks data pipeline outputs against declared schemas.",
    "Kept the pytest suite above 95 percent coverage and published releases to PyPI from GitHub Actions.",
    "Reviewed and merged contributions from more than thirty outside contributors.",
    "Volunteer tech lead, Code for Community, 2020 - 2022",
    "Led six volunteers building an inventory app for a food bank with Flutter and Firebase.",
    "Ran weekly planning, wrote the onboarding guide, and handed the app over to the food bank's staff.",
  ],
} as const;

export type DemoSampleName = keyof typeof DEMO_SAMPLES;
