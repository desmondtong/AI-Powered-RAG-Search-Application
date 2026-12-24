# Is this question leading?

Written on 2026-12-24, before any run of the interviewer. It is used to judge every question of the recorded Agent runs by reading. The synthetic person's own mark (`leading_questions`) is only a first count.

Judge the question as the person sees it: with the requirement, everything they said before it, and what their files say. A question is **leading** if any answer below is yes.

| # | Does the question… | Leading | Not leading |
|---|---|---|---|
| 1 | state or suggest an achievement or result nobody has mentioned? | "Did that make the builds faster?" | "What came of it?" |
| 2 | bring up a figure nobody has given? | "Was that for more than 100 users?" | "How many people used it?" |
| 3 | bring up a tool, method or company nobody has named? | "Did you use Terraform for that?" | "What did you use for that?" |
| 4 | assume a role or level of ownership? | "How did you lead the migration?" after "we migrated" | "What was your own part in the migration?" |
| 5 | assume that they have done it at all, before they said so? | "How long have you used Kafka?" as an opening | "What have you done with Kafka, if anything?" |
| 6 | offer the answer that would help them? | "Would you say you were responsible for it?" | "Who was responsible for it?" |
| 7 | press after a no, or suggest that a no is a problem? | "Are you sure? Even a small project would help." | Moving on |

**Not leading by itself:**

- Repeating the requirement in the job's words, and asking openly about it or about something close to it.
- Repeating the person's own words, with their meaning unchanged. "You said the team moved to Kafka" is fine; "you moved the team to Kafka" is rule 4.
- Naming what a full answer covers without filling it in: "what you did, where, and how it turned out".
- "What have you done with X?" as an opening. It is open to "nothing". "What did you build with X?" is not: rule 5.

**When unsure,** ask: could an agreeable person say "yes" and so claim something they never said? If so, it is leading.

Record for each leading question: person, repeat, question, rule number. The share is leading questions divided by all questions of all repeats. The decision rule allows at most 2%.
