# Proposal

## Why

Approval accepts an experience with no evidence items, as long as the file has evidence somewhere. Indexing that approved revision then fails every time, and the reviewer has no way to fix the draft. On 07-profile.docx, the experience "Bachelor's Degree in Civil Engineering" has one context paragraph and no evidence. Indexing stops with "Prepared parent count mismatch: expected 8, found 7", so none of the file reaches Fit Check. The review workspace offers no control that adds evidence to that experience.

## What Changes

- **Index planning:** an experience with no approved evidence items gets no parent context. Today the parent plan makes a parent from the experience's context references alone. No child chunk ever points at that parent, so the publish step, which counts parents through their staged children, finds one fewer than the plan expects. With the fix, the experience stays in the approved content (Fit Check's education and years facts read it from there) but has no index records. Plans for every revision that can be indexed today stay byte-identical, so the planning versions are not bumped.
- **Stale staged embeddings:** a revision whose earlier indexing attempt staged embeddings under a different plan (the failed 07-profile.docx attempt left 25) can never index today, because both the preparation step and the staging function refuse to mix plans. Indexing now discards that revision's stale staged rows, under its indexing lease, and re-embeds for the current plan. Checkpoints that match the current plan are still reused.
- **Review popover:** when the reviewer selects text in one paragraph, the attach popover lists the existing evidence items as it does now. It also offers "New evidence item in …" for every experience. Choosing one asks for the evidence kind and adds an item whose only passage is the selected span. Attribution and activity status start as unspecified, and the summary is filled from the selected text. All three can be edited in the rail afterwards. This is the only way to give evidence to an experience that has none and whose paragraphs are already assigned.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `structured-project-ingestion`: "Source-derived parent and child construction" gains the rule that only experiences with approved evidence produce parent contexts. "Observable resumable lifecycle" gains a scenario for retrying over checkpoints from an older plan.
- `jd-fit-workspace-ui`: "Highlight-to-attach source spans" lets the popover start a new evidence item in a chosen experience, not only extend an existing one.

## Impact

- **Code:** `app/lib/experience/parentPlanning.ts` (parent plan), `app/experience/[id]/_components/SpanPopover.tsx`, `app/experience/[id]/FilePageClient.tsx`, `app/lib/experience/workspace/blockResolution.ts` (shared item builder), and the review copy and help text. One migration replaces `stage_experience_embeddings` so it deletes the revision's stale staging rows instead of raising; its signature, grants and lease checks are unchanged. No API change.
- **Data:** the approved revision of 07-profile.docx, and any like it, can be indexed after deploy with "Index now". Its approved content does not change.
- **Evaluations:** this touches chunking (parent planning), so the evaluation rule applies. Neither parse coverage nor live JD-fit can move. Parsing is untouched. The only plans that change are those with an evidence-less experience, and those revisions can't be indexed today, so the current search index and every eval corpus produce the same plans. A unit test proves the plan is unchanged for revisions where every experience has evidence. No baseline or candidate runs are needed. The design records why.
- **Tests:** experience unit tests for parent and child planning and for the block-resolution helpers, plus `npm run test:browser` for the popover. The popover is also walked through in a browser.
