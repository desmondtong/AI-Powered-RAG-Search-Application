"use client";

import { Menu } from "@base-ui/react/menu";
import Link from "next/link";
import type { AccountIdentity } from "@/app/lib/experience/workspace/account";
import { APPEARANCES, type Appearance } from "@/app/lib/experience/workspace/appearance";
import { ACCOUNT_MENU, DEMO, SETTINGS_PAGE } from "@/app/lib/experience/workspace/copy";
import { CheckIcon, PersonIcon } from "./icons";
import { useLeaveGuard } from "./LeaveGuardProvider";
import { useAppearance } from "./useAppearance";

const AVATAR = "grid size-8 shrink-0 place-items-center rounded-full";
const SETTINGS_HREF = "/settings";
const ACTIVITY_HREF = "/activity";

/** Holds the avatar's place while the identity streams in, so the top bar does not shift. */
export function AvatarPlaceholder() {
  return <span aria-hidden className={`${AVATAR} border border-hairline bg-subtle`} />;
}

/**
 * The top bar's account avatar and menu (add-account-settings-and-help, design Decision 2). The identity comes from
 * IAP and is shown only; there is deliberately no sign-out. Without an identity (local runs) the avatar is neutral and
 * the menu offers Appearance and Settings. Built like `OverflowMenu`: non-modal Base UI Menu, Escape returns focus.
 * Appearance is a radio group that applies at once and stays in step with the Settings page (F25).
 */
export default function AccountMenu({ identity, demo = false }: { identity: AccountIdentity | null; demo?: boolean }) {
  const { intercept } = useLeaveGuard();
  const label = identity
    ? ACCOUNT_MENU.signedInLabel(identity.email)
    : demo
      ? ACCOUNT_MENU.signedInLabel(DEMO.visitor)
      : ACCOUNT_MENU.anonymousLabel;
  const [appearance, setAppearance] = useAppearance();

  const appearanceGroup = (
    <Menu.Group>
      <Menu.GroupLabel className="px-3 pb-1 pt-1.5 text-label-md font-semibold text-ink-secondary">{SETTINGS_PAGE.appearanceTitle}</Menu.GroupLabel>
      <Menu.RadioGroup value={appearance ?? ""} onValueChange={(value) => setAppearance(value as Appearance)}>
        {APPEARANCES.map((option) => (
          <Menu.RadioItem
            key={option}
            value={option}
            closeOnClick={false}
            className="flex w-full cursor-default select-none items-center gap-2 rounded-control px-3 py-2 text-left text-body-md text-ink outline-none data-highlighted:bg-subtle"
          >
            <span className="grid size-4 place-items-center">
              <Menu.RadioItemIndicator>
                <CheckIcon size={14} className="text-cobalt" />
              </Menu.RadioItemIndicator>
            </span>
            {SETTINGS_PAGE.options[option].label}
          </Menu.RadioItem>
        ))}
      </Menu.RadioGroup>
    </Menu.Group>
  );
  const separator = <div role="separator" className="mx-1 my-1 h-px bg-hairline" />;

  const linkItem = (href: string, label: string) => (
    <Menu.LinkItem
      closeOnClick
      render={
        <Link
          href={href}
          // Held while the open page has unsaved edits, like every other top-bar link.
          onNavigate={(event) => {
            if (intercept(href)) event.preventDefault();
          }}
        />
      }
      className="flex w-full cursor-default select-none items-center rounded-control px-3 py-2 text-left text-body-md text-ink outline-none data-highlighted:bg-subtle"
    >
      {label}
    </Menu.LinkItem>
  );

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={label}
        className={`${AVATAR} ${
          identity?.initial
            ? "bg-cobalt font-heading text-label-md text-on-cobalt hover:bg-cobalt-hover"
            : "border border-hairline bg-subtle text-ink-secondary hover:border-hairline-strong hover:text-ink"
        }`}
      >
        {identity?.initial ? <span aria-hidden>{identity.initial}</span> : <PersonIcon size={18} />}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={6} className="z-40 outline-none">
          <Menu.Popup aria-label={label} className="min-w-56 max-w-80 rounded-panel border border-hairline bg-raised p-1 shadow-raised outline-none">
            {(identity || demo) && (
              <>
                <p className="truncate px-3 pb-2 pt-1.5 text-body-sm text-ink-secondary">{identity ? identity.email : DEMO.visitor}</p>
                {separator}
              </>
            )}
            {appearanceGroup}
            {separator}
            {linkItem(SETTINGS_HREF, ACCOUNT_MENU.settings)}
            {/* The Demo activity page lives on the owner service only (add-demo-analytics). */}
            {!demo && linkItem(ACTIVITY_HREF, ACCOUNT_MENU.activity)}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
