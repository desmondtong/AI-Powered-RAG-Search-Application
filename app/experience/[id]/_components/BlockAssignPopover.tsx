"use client";

import { Popover } from "@base-ui/react/popover";
import { useCallback, useRef, useState } from "react";
import { CloseIcon } from "@/app/components/icons";
import { NEW_EXPERIENCE, type BlockAssignment } from "@/app/lib/experience/workspace/blockResolution";
import { RAIL, REVIEW } from "@/app/lib/experience/workspace/copy";
import {
  activityStatusLabel,
  attributionLabel,
  evidenceKindHint,
  evidenceKindLabel,
  experienceTypeLabel,
} from "@/app/lib/experience/workspace/labels";
import { experienceLabel } from "@/app/lib/experience/workspace/review";
import {
  ACTIVITY_STATUSES,
  ATTRIBUTIONS,
  EVIDENCE_KINDS,
  EXPERIENCE_TYPES,
  type ActivityStatus,
  type Attribution,
  type CanonicalRevision,
  type EvidenceKind,
  type ExperienceType,
} from "@/app/lib/experience/workspace/types";
import { Button } from "../../_components/ui";

export interface BlockAssignState {
  blockId: string;
  blockLabel: string;
  text: string;
  /** The "Add to …" button: the anchor, and where focus returns on close. */
  anchor: HTMLElement;
  suggestedExperienceIndex: number;
}

const SELECT_CLASS = "mt-1 w-full rounded-control border border-hairline bg-card px-2 py-1.5 text-body-sm text-ink focus:border-cobalt focus:outline-none";

/**
 * "Add to …" for one block (design D8): choose the experience, kind, attribution and activity status, then add a new
 * evidence item spanning the whole block. Built on the same Base UI Popover as the span picker, so it flips to the
 * side where it fits, never leaves the viewport, and closes on Escape, Cancel or a press outside with the draft
 * unchanged. Focus starts on the checked experience and returns to the block's "Add to …" button.
 */
export default function BlockAssignPopover({
  state,
  draft,
  onAdd,
  onClose,
}: {
  state: BlockAssignState;
  draft: CanonicalRevision;
  onAdd: (assignment: BlockAssignment) => void;
  onClose: () => void;
}) {
  const [experienceIndex, setExperienceIndex] = useState(
    draft.experiences.length === 0 ? NEW_EXPERIENCE : Math.min(state.suggestedExperienceIndex, draft.experiences.length - 1),
  );
  const [kind, setKind] = useState<EvidenceKind>("contribution");
  const [attribution, setAttribution] = useState<Attribution>("unspecified");
  const [status, setStatus] = useState<ActivityStatus>("unspecified");
  const [newType, setNewType] = useState<ExperienceType>("project");
  const creating = experienceIndex === NEW_EXPERIENCE;
  const panelRef = useRef<HTMLDivElement>(null);

  const focusTarget = useCallback(
    () => panelRef.current?.querySelector<HTMLElement>('input[type="radio"]:checked') ?? panelRef.current?.querySelector<HTMLElement>("button, input, select") ?? true,
    [],
  );

  return (
    <Popover.Root
      open
      modal={false}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Popover.Portal>
        <Popover.Positioner anchor={state.anchor} side="bottom" align="start" sideOffset={8} collisionPadding={16} className="z-50 outline-none">
          <Popover.Popup
            ref={panelRef}
            initialFocus={focusTarget}
            finalFocus={{ current: state.anchor }}
            className="max-h-[var(--available-height)] w-[min(380px,calc(100vw-2rem))] overflow-y-auto rounded-panel border border-hairline bg-raised p-4 shadow-raised outline-none"
          >
            <div className="flex items-start justify-between gap-2">
              <Popover.Title className="font-heading text-title-sm text-ink">{REVIEW.addToTitle(state.blockLabel)}</Popover.Title>
              <Popover.Close aria-label="Close" className="grid size-7 shrink-0 place-items-center rounded-control text-ink-secondary hover:bg-subtle hover:text-ink">
                <CloseIcon size={14} />
              </Popover.Close>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (creating || draft.experiences[experienceIndex]) {
                  onAdd({ experienceIndex, newExperienceType: creating ? newType : undefined, kind, attribution, activity_status: status });
                }
              }}
            >
              <blockquote className="mt-2 line-clamp-3 border-l-2 border-evidence-border pl-3 text-body-sm whitespace-pre-wrap text-ink-secondary">{state.text}</blockquote>
              <fieldset className="mt-3">
                <legend className="text-label-caps uppercase text-ink-muted">{REVIEW.addToExperience}</legend>
                <div className="mt-2 max-h-40 space-y-1 overflow-auto pr-1">
                  {draft.experiences.map((experience, index) => (
                    <label
                      key={experience.logical_id ?? index}
                      className={`flex cursor-pointer items-start gap-2 rounded-control border px-3 py-2 text-body-sm ${
                        experienceIndex === index ? "border-cobalt bg-evidence-wash text-evidence-text" : "border-hairline text-ink hover:bg-subtle"
                      }`}
                    >
                      <input
                        type="radio"
                        name="block-experience"
                        value={index}
                        checked={experienceIndex === index}
                        onChange={() => setExperienceIndex(index)}
                        className="mt-0.5 accent-cobalt"
                      />
                      <span className="min-w-0">
                        {experienceLabel(experience, index)}
                        <span className="text-ink-muted"> · {experienceTypeLabel(experience.type)}</span>
                      </span>
                    </label>
                  ))}
                  <label
                    className={`flex cursor-pointer items-start gap-2 rounded-control border px-3 py-2 text-body-sm ${
                      creating ? "border-cobalt bg-evidence-wash text-evidence-text" : "border-dashed border-hairline-strong text-ink hover:bg-subtle"
                    }`}
                  >
                    <input
                      type="radio"
                      name="block-experience"
                      value={NEW_EXPERIENCE}
                      checked={creating}
                      onChange={() => setExperienceIndex(NEW_EXPERIENCE)}
                      className="mt-0.5 accent-cobalt"
                    />
                    <span>{RAIL.newExperience}</span>
                  </label>
                </div>
                {creating && (
                  <label className="mt-2 block text-label-md text-ink-secondary">
                    {RAIL.type}
                    <select className={SELECT_CLASS} value={newType} onChange={(event) => setNewType(event.target.value as ExperienceType)}>
                      {EXPERIENCE_TYPES.map((option) => (
                        <option key={option} value={option}>
                          {experienceTypeLabel(option)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </fieldset>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <label className="text-label-md text-ink-secondary">
                  {REVIEW.addToKind}
                  <select className={SELECT_CLASS} value={kind} onChange={(event) => setKind(event.target.value as EvidenceKind)}>
                    {EVIDENCE_KINDS.map((option) => (
                      <option key={option} value={option}>
                        {evidenceKindLabel(option)}
                      </option>
                    ))}
                  </select>
                  <span className="mt-1 block text-body-sm text-ink-muted">{evidenceKindHint(kind)}</span>
                </label>
                <label className="text-label-md text-ink-secondary">
                  {REVIEW.addToAttribution}
                  <select className={SELECT_CLASS} value={attribution} onChange={(event) => setAttribution(event.target.value as Attribution)}>
                    {ATTRIBUTIONS.map((option) => (
                      <option key={option} value={option}>
                        {attributionLabel(option)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-label-md text-ink-secondary">
                  {REVIEW.addToStatus}
                  <select className={SELECT_CLASS} value={status} onChange={(event) => setStatus(event.target.value as ActivityStatus)}>
                    {ACTIVITY_STATUSES.map((option) => (
                      <option key={option} value={option}>
                        {activityStatusLabel(option)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <Button onClick={onClose}>{REVIEW.cancel}</Button>
                <Button type="submit" variant="primary">
                  {REVIEW.addToConfirm}
                </Button>
              </div>
            </form>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
