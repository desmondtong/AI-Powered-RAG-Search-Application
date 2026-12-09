import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ACTIVITY_STATUSES, ATTRIBUTIONS, EVIDENCE_KINDS, EXPERIENCE_TYPES } from "../valueLists";
import {
  ACTIVITY_STATUS_LABELS,
  ATTRIBUTION_LABELS,
  EVIDENCE_KIND_LABELS,
  EXPERIENCE_TYPE_LABELS,
  activityStatusLabel,
  attributionLabel,
  evidenceKindLabel,
  experienceTypeLabel,
} from "./labels";

describe("plain-language labels", () => {
  it("labels and hints every evidence kind", () => {
    for (const kind of EVIDENCE_KINDS) {
      assert.ok(EVIDENCE_KIND_LABELS[kind].label, kind);
      assert.ok(EVIDENCE_KIND_LABELS[kind].hint.endsWith("."), kind);
      assert.notEqual(evidenceKindLabel(kind), kind, "label differs from the raw value");
    }
  });

  it("labels every attribution, activity status and experience type without raw values", () => {
    for (const value of ATTRIBUTIONS) assert.match(ATTRIBUTION_LABELS[value], /^[A-Z]/);
    for (const value of ACTIVITY_STATUSES) assert.match(ACTIVITY_STATUS_LABELS[value], /^[A-Z]/);
    for (const value of EXPERIENCE_TYPES) assert.match(EXPERIENCE_TYPE_LABELS[value], /^[A-Z]/);
    assert.equal(attributionLabel("individual"), "Solo");
    assert.equal(attributionLabel("unspecified"), "Not stated");
    assert.equal(activityStatusLabel("completed"), "Finished");
    assert.equal(experienceTypeLabel("general-experience"), "General experience");
  });

  it("title-cases values outside the schema instead of showing them raw", () => {
    assert.equal(evidenceKindLabel("side-quest"), "Side quest");
    assert.equal(attributionLabel(""), "");
  });
});
