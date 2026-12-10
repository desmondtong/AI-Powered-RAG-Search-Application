"use client";

import { useState } from "react";
import { CheckIcon } from "@/app/components/icons";
import { RAIL, REVIEW, UNTITLED_EXPERIENCE } from "@/app/lib/experience/workspace/copy";
import { experienceTypeLabel } from "@/app/lib/experience/workspace/labels";
import { evidenceErrors, experienceErrors, firstBlockNumber, railCardSummary, summaryRepeatsSpan } from "@/app/lib/experience/workspace/review";
import { EXPERIENCE_TYPES, type ExperienceType } from "@/app/lib/experience/workspace/types";
import type {
  CanonicalRevision,
  DraftFieldError,
  EvidenceItem,
  ExperienceEntry,
  SourceBackedString,
  SourceBlock,
} from "@/app/lib/experience/workspace/types";
import ConfirmInline from "../../_components/ConfirmInline";
import { Pill } from "../../_components/ui";
import EvidenceCard from "./EvidenceCard";
import InlineField, { PillSelect } from "./InlineField";
import StaticField from "./StaticField";

export function experienceAnchorId(experienceIndex: number) {
  return `experience-${experienceIndex}`;
}

export interface RailHandlers {
  updateExperience: (experienceIndex: number, updater: (experience: ExperienceEntry) => void) => void;
  updateEvidence: (experienceIndex: number, evidenceIndex: number, updater: (item: EvidenceItem) => void) => void;
  removeEvidence: (experienceIndex: number, evidenceIndex: number) => void;
  removeEvidenceSpan: (experienceIndex: number, evidenceIndex: number, spanIndex: number) => void;
  showSpan: (experienceIndex: number, evidenceIndex: number, spanIndex: number) => void;
  selectFromSource: (experienceIndex: number, evidenceIndex: number) => void;
  choosePassage: (experienceIndex: number, evidenceIndex: number, trigger: HTMLElement) => void;
  removeExperience: (experienceIndex: number) => void;
  setExperienceType: (experienceIndex: number, type: ExperienceType) => void;
}

/** An experience removed in this draft, shown in place with Undo until the draft is saved (design D4, F4). */
export interface RemovedExperience {
  id: string;
  title: string;
  /** Where it was in the draft; the placeholder sits before the experience now at this index. */
  index: number;
}

/** Which cards are expanded, owned by the page so gate links and highlights can open a card before scrolling. */
export interface RailCollapse {
  isOpen: (experienceIndex: number) => boolean;
  toggle: (experienceIndex: number) => void;
  setAll: (open: boolean) => void;
}

/** Non-blocking "Checked" marks on editable cards (design D4). */
export interface RailChecks {
  isChecked: (experienceIndex: number) => boolean;
  toggle: (experienceIndex: number) => void;
}

type EvidenceRef = { experienceIndex: number; evidenceIndex: number };

/** The rail either edits a draft or shows an approved revision read-only (design Decision 4). */
export type RailMode =
  | {
      mode: "edit";
      fieldErrors: readonly DraftFieldError[];
      selecting: EvidenceRef | null;
      handlers: RailHandlers;
      checks: RailChecks;
      removed?: readonly RemovedExperience[];
      onUndoRemoval?: (id: string) => void;
    }
  | { mode: "read"; onShowSpan: (experienceIndex: number, evidenceIndex: number, spanIndex: number) => void };

interface CardShared {
  experience: ExperienceEntry;
  experienceIndex: number;
  open: boolean;
  onToggle: () => void;
  blocksById: ReadonlyMap<string, SourceBlock>;
  blockNumbers: ReadonlyMap<string, number>;
}

function setString(field: SourceBackedString, value: string) {
  field.value = value.trim() ? value : null;
}

export function cardTitle(experience: ExperienceEntry) {
  return experience.title.value?.trim() || UNTITLED_EXPERIENCE[experience.type];
}

function captionFor(refs: SourceBackedString["source_refs"], blockNumbers: ReadonlyMap<string, number>) {
  const number = firstBlockNumber(refs, blockNumbers);
  return number ? REVIEW.fromSource(number) : null;
}

function CardHeader({
  experience,
  open,
  onToggle,
  summary,
  badges,
}: {
  experience: ExperienceEntry;
  open: boolean;
  onToggle: () => void;
  summary: string;
  badges?: React.ReactNode;
}) {
  return (
    <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-start justify-between gap-3 p-4 text-left">
      <span className="min-w-0">
        <span className="block break-words font-heading text-title-sm text-ink">{cardTitle(experience)}</span>
        <span className="text-body-sm text-ink-muted">{summary}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        {badges}
        <span aria-hidden className={`text-ink-muted transition-transform ${open ? "rotate-90" : ""}`}>
          ›
        </span>
      </span>
    </button>
  );
}

function EditableExperienceCard({
  experience,
  experienceIndex,
  blocksById,
  blockNumbers,
  fieldErrors,
  selecting,
  handlers,
  checks,
  open,
  onToggle,
}: CardShared & Extract<RailMode, { mode: "edit" }>) {
  const checked = checks.isChecked(experienceIndex);
  const ownErrors = experienceErrors(fieldErrors, experienceIndex);
  const missing = experience.evidence_items.filter((item) => item.source_refs.length === 0).length;
  const caption = (refs: SourceBackedString["source_refs"]) => captionFor(refs, blockNumbers);
  const invalid = (field: string) => ownErrors.some((error) => error.path.startsWith(`experiences.${experienceIndex}.${field}`));
  const update = (updater: (experience: ExperienceEntry) => void) => handlers.updateExperience(experienceIndex, updater);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const evidenceCount = experience.evidence_items.length;
  // An experience with evidence asks first; an empty one is removed at once, with its placeholder to undo (F4).
  const requestRemove = () => (evidenceCount > 0 ? setConfirmingRemove(true) : handlers.removeExperience(experienceIndex));

  return (
    <li id={experienceAnchorId(experienceIndex)} tabIndex={-1} className="scroll-mt-24 rounded-panel border border-hairline bg-card focus:outline-2 focus:outline-cobalt">
      <div className="flex items-start">
        <div className="min-w-0 flex-1">
          <CardHeader
            experience={experience}
            open={open}
            onToggle={onToggle}
            // Open items show as pills beside the title, so the summary line names only the type and evidence count.
            summary={`${experienceTypeLabel(experience.type)} · ${experience.evidence_items.length} evidence`}
            badges={
              <>
                {missing > 0 && <Pill tone="amber">{RAIL.needsSpan(missing)}</Pill>}
                {ownErrors.length > 0 && <Pill tone="red">{RAIL.errors(ownErrors.length)}</Pill>}
              </>
            }
          />
        </div>
        <button
          type="button"
          aria-pressed={checked}
          aria-label={`${RAIL.markChecked}: ${cardTitle(experience)}`}
          onClick={() => checks.toggle(experienceIndex)}
          className={`relative hit-44 mr-3 mt-3.5 inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-label-md ${
            checked ? "border-green-border bg-green-wash text-green" : "border-hairline text-ink-secondary hover:text-ink"
          }`}
        >
          {checked && <CheckIcon size={12} />}
          {checked ? RAIL.checked : RAIL.markChecked}
        </button>
      </div>

      {open && (
        <div className="space-y-3 border-t border-hairline p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <PillSelect
              label={RAIL.type}
              value={experience.type}
              options={EXPERIENCE_TYPES}
              labelOf={experienceTypeLabel}
              onChange={(type) => handlers.setExperienceType(experienceIndex, type)}
            />
            <button
              type="button"
              onClick={requestRemove}
              aria-label={`${RAIL.removeExperience}: ${cardTitle(experience)}`}
              className="relative hit-44 text-body-sm text-ink-muted hover:text-red"
            >
              {RAIL.removeExperience}
            </button>
          </div>
          {confirmingRemove && (
            <ConfirmInline
              title={RAIL.confirmRemoveTitle(cardTitle(experience), evidenceCount)}
              body={RAIL.confirmRemoveBody}
              confirmLabel={RAIL.confirmRemove}
              cancelLabel={RAIL.keep}
              onConfirm={() => {
                setConfirmingRemove(false);
                handlers.removeExperience(experienceIndex);
              }}
              onCancel={() => setConfirmingRemove(false)}
            />
          )}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <InlineField
              label="Title"
              value={experience.title.value ?? ""}
              caption={caption(experience.title.source_refs)}
              invalid={invalid("title")}
              onCommit={(value) => update((next) => setString(next.title, value))}
            />
            <InlineField
              label="Organization"
              value={experience.organization.value ?? ""}
              caption={caption(experience.organization.source_refs)}
              invalid={invalid("organization")}
              onCommit={(value) => update((next) => setString(next.organization, value))}
            />
            <InlineField
              label="Role"
              value={experience.role.value ?? ""}
              caption={caption(experience.role.source_refs)}
              invalid={invalid("role")}
              onCommit={(value) => update((next) => setString(next.role, value))}
            />
            <div className="grid grid-cols-2 gap-2">
              <InlineField
                label="Period start"
                value={experience.period.start.value ?? ""}
                caption={caption(experience.period.start.source_refs)}
                invalid={invalid("period.start")}
                onCommit={(value) => update((next) => setString(next.period.start, value))}
              />
              <InlineField
                label="Period end"
                value={experience.period.end.value ?? ""}
                caption={caption(experience.period.end.source_refs)}
                invalid={invalid("period.end")}
                onCommit={(value) => update((next) => setString(next.period.end, value))}
              />
            </div>
          </div>
          <InlineField
            label="Technologies"
            value={experience.technologies.value.join(", ")}
            placeholder="None listed"
            caption={caption(experience.technologies.source_refs)}
            invalid={invalid("technologies")}
            onCommit={(value) =>
              update((next) => {
                next.technologies.value = value
                  .split(",")
                  .map((entry) => entry.trim())
                  .filter(Boolean);
              })
            }
          />

          {ownErrors.length > 0 && (
            <ul className="space-y-1">
              {ownErrors.map((error, index) => (
                <li key={`${error.path}:${error.code}:${index}`} className="text-body-sm text-red">
                  {error.message}
                </li>
              ))}
            </ul>
          )}

          <div>
            <h3 className="text-label-caps uppercase text-ink-muted">Evidence</h3>
            {experience.evidence_items.length === 0 ? (
              <p className="mt-1 text-body-sm text-ink-muted">No evidence items.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {experience.evidence_items.map((item, evidenceIndex) => (
                  <EvidenceCard
                    key={item.logical_id ?? `${experienceIndex}-${evidenceIndex}`}
                    mode="edit"
                    experienceIndex={experienceIndex}
                    evidenceIndex={evidenceIndex}
                    item={item}
                    blocksById={blocksById}
                    blockNumbers={blockNumbers}
                    errors={evidenceErrors(fieldErrors, experienceIndex, evidenceIndex)}
                    repeatsSource={summaryRepeatsSpan(item.summary, item.source_refs, (id) => blocksById.get(id)?.text)}
                    selecting={selecting?.experienceIndex === experienceIndex && selecting.evidenceIndex === evidenceIndex}
                    onChange={(updater) => handlers.updateEvidence(experienceIndex, evidenceIndex, updater)}
                    onRemove={() => handlers.removeEvidence(experienceIndex, evidenceIndex)}
                    onRemoveSpan={(spanIndex) => handlers.removeEvidenceSpan(experienceIndex, evidenceIndex, spanIndex)}
                    onShowSpan={(spanIndex) => handlers.showSpan(experienceIndex, evidenceIndex, spanIndex)}
                    onSelectFromSource={() => handlers.selectFromSource(experienceIndex, evidenceIndex)}
                    onChoosePassage={(trigger) => handlers.choosePassage(experienceIndex, evidenceIndex, trigger)}
                  />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

/** The same card for an approved revision: every field as text, every evidence item read-only. */
function ReadOnlyExperienceCard({
  experience,
  experienceIndex,
  blocksById,
  blockNumbers,
  onShowSpan,
  open,
  onToggle,
}: CardShared & Extract<RailMode, { mode: "read" }>) {
  const caption = (refs: SourceBackedString["source_refs"]) => captionFor(refs, blockNumbers);

  return (
    <li id={experienceAnchorId(experienceIndex)} tabIndex={-1} className="scroll-mt-24 rounded-panel border border-hairline bg-card focus:outline-2 focus:outline-cobalt">
      <CardHeader
        experience={experience}
        open={open}
        onToggle={onToggle}
        summary={railCardSummary(experience, 0, experienceTypeLabel(experience.type))}
      />

      {open && (
        <div className="space-y-3 border-t border-hairline p-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <StaticField label="Title" value={experience.title.value ?? ""} caption={caption(experience.title.source_refs)} />
            <StaticField label="Organization" value={experience.organization.value ?? ""} caption={caption(experience.organization.source_refs)} />
            <StaticField label="Role" value={experience.role.value ?? ""} caption={caption(experience.role.source_refs)} />
            <div className="grid grid-cols-2 gap-2">
              <StaticField label="Period start" value={experience.period.start.value ?? ""} caption={caption(experience.period.start.source_refs)} />
              <StaticField label="Period end" value={experience.period.end.value ?? ""} caption={caption(experience.period.end.source_refs)} />
            </div>
          </div>
          <StaticField
            label="Technologies"
            value={experience.technologies.value.join(", ")}
            placeholder="None listed"
            caption={caption(experience.technologies.source_refs)}
          />

          <div>
            <h3 className="text-label-caps uppercase text-ink-muted">Evidence</h3>
            {experience.evidence_items.length === 0 ? (
              <p className="mt-1 text-body-sm text-ink-muted">No evidence items.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {experience.evidence_items.map((item, evidenceIndex) => (
                  <EvidenceCard
                    key={item.logical_id ?? `${experienceIndex}-${evidenceIndex}`}
                    mode="read"
                    experienceIndex={experienceIndex}
                    evidenceIndex={evidenceIndex}
                    item={item}
                    blocksById={blocksById}
                    blockNumbers={blockNumbers}
                    repeatsSource={summaryRepeatsSpan(item.summary, item.source_refs, (id) => blocksById.get(id)?.text)}
                    onShowSpan={(spanIndex) => onShowSpan(experienceIndex, evidenceIndex, spanIndex)}
                  />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

/** The structured experiences beside the document, one collapsible card each, editable or read-only. */
export default function ExperienceRail({
  draft,
  blocks,
  blockNumbers,
  collapse,
  ...mode
}: {
  draft: CanonicalRevision;
  blocks: readonly SourceBlock[];
  blockNumbers: ReadonlyMap<string, number>;
  collapse: RailCollapse;
} & RailMode) {
  const blocksById = new Map(blocks.map((block) => [block.block_id, block]));
  const anyOpen = draft.experiences.some((_, index) => collapse.isOpen(index));
  const removed = mode.mode === "edit" ? (mode.removed ?? []) : [];
  const onUndoRemoval = mode.mode === "edit" ? mode.onUndoRemoval : undefined;
  const count = draft.experiences.length;
  /** Placeholders before the card now at `index`; those past the end go after the last card. */
  const placeholdersAt = (index: number) =>
    removed
      .filter((entry) => (index === Number.POSITIVE_INFINITY ? entry.index >= count : Math.min(entry.index, count) === index && entry.index < count))
      .map((entry) => (
        <li
          key={`removed-${entry.id}`}
          className="flex items-center justify-between gap-3 rounded-panel border border-dashed border-hairline-strong px-4 py-3 text-body-md text-ink-secondary"
        >
          <span className="min-w-0 truncate">{RAIL.removed(entry.title)}</span>
          <button
            type="button"
            onClick={() => onUndoRemoval?.(entry.id)}
            aria-label={`${RAIL.undoRemoval}: ${RAIL.removed(entry.title)}`}
            className="relative hit-44 shrink-0 font-semibold text-cobalt hover:underline"
          >
            {RAIL.undoRemoval}
          </button>
        </li>
      ));
  return (
    <section aria-labelledby="experience-rail-title" className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="experience-rail-title" className="font-heading text-title-sm text-ink">
          {REVIEW.railTitle} · {draft.experiences.length}
        </h2>
        {draft.experiences.length > 1 && (
          <button type="button" onClick={() => collapse.setAll(!anyOpen)} className="relative hit-44 text-body-sm font-semibold text-cobalt hover:underline">
            {anyOpen ? RAIL.collapseAll : RAIL.expandAll}
          </button>
        )}
      </div>
      {draft.experiences.length === 0 && removed.length === 0 ? (
        <p className="rounded-panel border border-hairline bg-card p-4 text-body-md text-ink-secondary">
          {mode.mode === "read" ? "This version has no experiences." : "No experiences were found in this draft."}
        </p>
      ) : (
        <ul className="space-y-3">
          {draft.experiences.map((experience, experienceIndex) => [
            ...placeholdersAt(experienceIndex),
            mode.mode === "read" ? (
              <ReadOnlyExperienceCard
                key={experience.logical_id ?? experienceIndex}
                experience={experience}
                experienceIndex={experienceIndex}
                blocksById={blocksById}
                blockNumbers={blockNumbers}
                open={collapse.isOpen(experienceIndex)}
                onToggle={() => collapse.toggle(experienceIndex)}
                {...mode}
              />
            ) : (
              <EditableExperienceCard
                key={experience.logical_id ?? experienceIndex}
                experience={experience}
                experienceIndex={experienceIndex}
                blocksById={blocksById}
                blockNumbers={blockNumbers}
                open={collapse.isOpen(experienceIndex)}
                onToggle={() => collapse.toggle(experienceIndex)}
                {...mode}
              />
            ),
          ])}
          {placeholdersAt(Number.POSITIVE_INFINITY)}
        </ul>
      )}
    </section>
  );
}
