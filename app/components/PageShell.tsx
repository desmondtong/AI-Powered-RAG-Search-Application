import type { ReactNode } from "react";

/**
 * The one page frame every destination shares: the same 1536 px container as the top bar, so every page heading
 * starts on the wordmark's left edge, with headings and single-column content held to a 1040 px column. Pages with a
 * wide workspace (the file page's review layout) put it in `wide` content, which may use the full container.
 */
export const PAGE_CONTAINER = "mx-auto w-full max-w-[1536px] px-4 sm:px-6";
export const PAGE_COLUMN = "max-w-[1040px]";

export function PageShell({
  title,
  aside,
  children,
  className = "py-8",
}: {
  /** The page heading. Omit when the page renders its own header (the file page's stage header). */
  title?: ReactNode;
  /** Something short beside the heading, such as a help link. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <main className={`${PAGE_CONTAINER} ${className}`}>
      {title !== undefined && (
        <header className={`${PAGE_COLUMN} mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1`}>
          <h1 className="font-heading text-headline-xl text-ink">{title}</h1>
          {aside}
        </header>
      )}
      {children}
    </main>
  );
}
