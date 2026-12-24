import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { JD_FIT_REQUIREMENT_CATEGORIES } from "../jdFit/contracts";
import { fixedQuestion, questionIssues, withCloseExperience } from "./questions";

const issues = (question: string, known: string[] = ["Experience with Kafka"], otherTerms: string[] = []) => questionIssues(question, { known, otherTerms }).join(" ");

describe("question check", () => {
  it("accepts open questions about the requirement and the person's own words", () => {
    for (const question of [
      "The job asks for work with Kafka. What have you done with it, or with anything close to it?",
      "What was your own part in that move?",
      "You said 'we moved to Kafka'. Which parts did you do yourself?",
      "Can you give one example of a time you used it?",
      "Where did you do this, and what came of it?",
    ]) assert.equal(issues(question, ["Experience with Kafka", "we moved to Kafka"]), "", question);
  });

  it("refuses a figure the person has not given, in digits or words", () => {
    assert.match(issues("Did that cut costs by about 30%?"), /figure: 30/);
    assert.match(issues("Did that double the throughput?"), /figure: double/);
    assert.equal(issues("How did you get to the 30%?", ["Kafka", "It cut costs by 30%"]), "");
    assert.equal(issues("How did you handle 1,200 topics?", ["Kafka", "We had 1200 topics."]), "");
  });

  it("refuses a tool the person has not mentioned, also one from another requirement in lower case", () => {
    assert.match(issues("Did you use Kafka with Flink?"), /mentioned: Flink/);
    assert.match(issues("How did the CI/CD part work?"), /CI/);
    assert.match(issues("Did you use kubernetes for that?", undefined, ["Kubernetes"]), /kubernetes/);
    assert.equal(issues("What did you use Flink for?", ["Kafka", "I used flink"]), "");
  });

  it("refuses assumed ownership unless the requirement or the person names it", () => {
    assert.match(issues("How did you lead the move?", ["Kafka", "we moved to Kafka"]), /"lead" assumes/);
    assert.equal(issues("Which teams have you led?", ["Experience leading teams"]), "");
    assert.equal(issues("What was your own part?"), "");
  });

  it("refuses a question that yes or no answers, and accepts one that leaves room for nothing", () => {
    for (const question of ["Did you also set up any alerts?", "The job asks for Kafka. Have you used it?", "Did that suite run on every change, and if so, how?"]) assert.match(issues(question), /Yes or no/, question);
    assert.equal(issues("What, if anything, have you done about alerts there?"), "");
  });

  it("refuses a second half that assumes, and an example of an answer", () => {
    for (const question of [
      "What, if anything, was your own part in the pay bands, and how did you explain them?",
      "What, if anything, was released, and what frame rate work did you do there?",
      "What was your own part in using it, and did it run on every change?",
    ]) assert.match(issues(question), /after "and" assumes/, question);
    assert.match(issues("What tools, such as Kafka, did you use for that?"), /example of an answer/);
    for (const question of ["What, if anything, did you do about that, and what came of it?", 'The job asks for: "Tools such as Kafka". What, if anything, have you done with this yourself?']) assert.equal(issues(question, ["Tools such as Kafka"]), "", question);
  });

  it("makes an opening ask about close experience too", () => {
    const asks = "The job asks for experience running payroll.";
    assert.equal(withCloseExperience(`${asks} What, if anything, have you done with that?`), `${asks} What, if anything, have you done with that, or with something close to it?`);
    assert.equal(withCloseExperience("What, if anything, have you done with those?"), "What, if anything, have you done with those, or with something close to them?");
    for (const question of [`${asks} What, if anything, have you done with something like that?`, "¿Qué ha hecho con eso?", "What have you done with it, or with anything similar?"]) assert.equal(withCloseExperience(question), question);
    assert.equal(withCloseExperience("What payroll work have you done?"), null);
  });

  it("refuses assuming phrases, two questions and long ones", () => {
    for (const question of ["I assume you ran it in production?", "So you built the consumers?", "You wrote it, didn't you?", "That was your design, right?"]) assert.match(issues(question), /assumes an answer/, question);
    assert.match(issues("What did you do? How did it end?"), /exactly one question/);
    assert.match(issues("Tell me about it."), /exactly one question/);
    assert.match(issues(`${"what ".repeat(70)}?`), /longer than 300/);
  });

  it("has fixed questions for every category that pass their own check", () => {
    for (const category of JD_FIT_REQUIREMENT_CATEGORIES) {
      const requirement = { text: "Work with message queues", category };
      for (const kind of ["opening", "follow_up"] as const) {
        assert.deepEqual(questionIssues(fixedQuestion(requirement, kind), { known: [requirement.text], otherTerms: [] }), [], category);
      }
    }
  });
});
