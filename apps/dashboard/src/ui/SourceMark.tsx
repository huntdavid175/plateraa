import type { SHARE_SOURCES } from '@brixx/shared';
import {
  siFacebook,
  siInstagram,
  siSnapchat,
  siTiktok,
  siWhatsapp,
  siX,
  type SimpleIcon,
} from 'simple-icons';
import { cn } from '@/lib/utils';

type ShareSource = (typeof SHARE_SOURCES)[number];

/**
 * Each place's own mark (Simple Icons, CC0) on its brand colour, the way its app icon looks on a
 * phone. Snapchat's yellow carries a dark ghost, as in its own icon; the rest show white.
 */
const MARKS: Record<ShareSource, { icon: SimpleIcon; ink: string }> = {
  instagram: { icon: siInstagram, ink: '#fff' },
  whatsapp: { icon: siWhatsapp, ink: '#fff' },
  tiktok: { icon: siTiktok, ink: '#fff' },
  facebook: { icon: siFacebook, ink: '#fff' },
  snapchat: { icon: siSnapchat, ink: '#000' },
  x: { icon: siX, ink: '#fff' },
};

/** A place's app icon, on a hairline so the black ones still have an edge in dark mode. */
export function SourceMark({ source, className }: { source: ShareSource; className?: string }) {
  const { icon, ink } = MARKS[source];
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-(--radius-control) ring-1 ring-border',
        className,
      )}
      style={{ backgroundColor: `#${icon.hex}`, color: ink }}
    >
      <svg viewBox="0 0 24 24" className="size-[55%]" fill="currentColor">
        <path d={icon.path} />
      </svg>
    </span>
  );
}
