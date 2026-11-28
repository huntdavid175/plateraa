import type { ReactNode } from 'react';
import { Badge } from '@/components/arc/badge/badge';
import { cn as cx } from '@/lib/utils';

/** The three stages of joining Brixx (24 Oct, user decision): Brixx approves every business. */
const STAGES = [
  {
    title: 'Create your account',
    detail: 'Your name, email and a password.',
    now: 'You’re here',
  },
  {
    title: 'Tell us about your business',
    detail: 'What you sell, where, and how to reach you.',
    now: 'You’re here',
  },
  {
    title: 'We call you to set up',
    detail: 'Your menu, payments and the tablet, together.',
    now: 'We’ll call you',
  },
] as const;

export type JoinStage = 1 | 2 | 3;

/**
 * The frame for joining: sign-up, the request and "request received". The same frame as
 * sign-in (28 Nov, user request): the form on the left, and an orange panel beside it on a laptop
 * (under it on a phone) where the three stages stand as tickets, the current one marked. On a
 * phone a short line above the title says which step this is too.
 */
export function JoinLayout({
  stage,
  title,
  subtitle,
  top,
  children,
}: {
  stage: JoinStage;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Above the title, like a back button. */
  top?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(440px,560px)]">
      <div className="flex flex-col px-4 py-6 md:px-8">
        <img src="/wordmark.png" alt="Brixx" className="h-7 w-auto self-start" />
        <main className="flex flex-1 justify-center pt-8 pb-10 lg:items-center lg:py-10">
          <div className="flex w-full max-w-md flex-col gap-8">
            <div className="flex flex-col gap-3">
              <StageLine stage={stage} />
              {top}
              <h1 className="font-heading text-3xl leading-[1.1] font-medium tracking-[-0.03em] text-balance">
                {title}
              </h1>
              {subtitle && <p className="text-pretty text-text-secondary">{subtitle}</p>}
            </div>
            {children}
          </div>
        </main>
      </div>
      <Stages stage={stage} />
    </div>
  );
}

/** Phones and tablets: "Step 2 of 3 · Tell us about your business", with three short bars. */
function StageLine({ stage }: { stage: JoinStage }) {
  return (
    <div className="flex flex-col gap-2 lg:hidden">
      <div className="flex gap-1.5" aria-hidden>
        {STAGES.map((_, index) => (
          <span
            key={index}
            className={cx(
              'h-1 flex-1 rounded-full',
              index < stage ? 'bg-(--accent)' : 'bg-(--border-strong)/60',
            )}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Step {stage} of {STAGES.length} · {STAGES[stage - 1]?.title}
      </p>
    </div>
  );
}

/**
 * The orange panel: the whole journey as three tickets, so it's clear the last step is a call
 * from the Brixx team. They drop in one after another, as the orders do beside sign-in.
 */
function Stages({ stage }: { stage: JoinStage }) {
  return (
    <aside aria-label="Joining Brixx" className="flex p-3 pt-0 lg:sticky lg:top-0 lg:h-svh lg:pt-3">
      {/*
        Tighter on a short laptop screen, and on a very short one without each step's detail line,
        so the note at the bottom still shows.
      */}
      <div className="flex flex-1 flex-col gap-8 rounded-(--radius-surface) bg-(--accent) px-6 pt-8 pb-6 text-(--accent-foreground) lg:gap-10 lg:px-10 lg:pt-12 lg:pb-8 xl:px-14 lg:[@media(max-height:800px)]:gap-6 lg:[@media(max-height:800px)]:pt-8 lg:[@media(max-height:800px)]:pb-6">
        <p className="max-w-md font-heading text-3xl leading-[1.08] font-medium tracking-[-0.035em] text-balance lg:text-4xl lg:[@media(max-height:800px)]:text-3xl">
          From the notebook to Brixx in three steps.
        </p>
        <ol className="flex flex-col gap-3 lg:[@media(max-height:680px)]:gap-2">
          {STAGES.map((item, index) => {
            const number = index + 1;
            const done = number < stage;
            const current = number === stage;
            return (
              <li
                key={item.title}
                aria-current={current ? 'step' : undefined}
                className="ticket-torn ticket-arrive flex flex-col gap-2 rounded-t-(--radius-panel) bg-(--surface) px-5 pt-4 pb-6 text-foreground lg:[@media(max-height:680px)]:gap-1 lg:[@media(max-height:680px)]:pt-3"
                style={{ animationDelay: `${200 + index * 450}ms` }}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-heading text-sm font-semibold tabular-nums">
                    Step {number}
                  </span>
                  {done && (
                    <Badge tone="success" size="sm">
                      Done
                    </Badge>
                  )}
                  {current && (
                    <Badge tone="warning" size="sm">
                      {item.now}
                    </Badge>
                  )}
                </div>
                <div>
                  <p className={cx('font-medium', !current && !done && 'text-text-secondary')}>
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground lg:[@media(max-height:680px)]:hidden">
                    {item.detail}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mt-auto border-t border-current/25 pt-5 text-sm opacity-85">
          Free to start. Cash sales are always free, and you pay a small fee only when a customer
          pays you online.
        </p>
      </div>
    </aside>
  );
}
