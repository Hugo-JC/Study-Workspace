'use client';

import {
  Bookmark,
  BookOpen,
  Brain,
  Briefcase,
  Code2,
  Compass,
  Cpu,
  Database,
  FlaskConical,
  GitBranch,
  Globe,
  GraduationCap,
  Layers,
  Lock,
  PenTool,
  Shield,
  Terminal,
} from 'lucide-react';

interface MascotLogoProps {
  size?: number;
  mood?: 'idle' | 'happy' | 'study';
  className?: string;
}

/**
 * "Lumi" — Creative geometric SVG mascot for Study Workspace.
 * A calm scholarly owl-notebook companion with round reading glasses
 * and a tiny bookmark-quill accent. Adapts automatically to light & dark themes.
 */
export function MascotLogo({
  size = 36,
  mood = 'idle',
  className = '',
}: MascotLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle warm editorial backdrop circle */}
      <circle
        cx="32"
        cy="34"
        r="26"
        className="fill-surface-elevated stroke-border"
        strokeWidth="1.5"
      />

      {/* Scholarly owl ear tufts / folded notebook corners */}
      <path
        d="M15 20L19 11L26 17"
        className="fill-surface-elevated stroke-foreground"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M49 20L45 11L38 17"
        className="fill-surface-elevated stroke-foreground"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Inner face shield (open book silhouette) */}
      <path
        d="M16 32C16 23.5 22.8 18 32 18C41.2 18 48 23.5 48 32C48 42.5 41.2 50 32 50C22.8 50 16 42.5 16 32Z"
        className="fill-surface stroke-foreground/85"
        strokeWidth="1.8"
      />

      {/* Round reading glasses */}
      <circle
        cx="24.5"
        cy="31"
        r="6.2"
        className="fill-background stroke-foreground"
        strokeWidth="1.8"
      />
      <circle
        cx="39.5"
        cy="31"
        r="6.2"
        className="fill-background stroke-foreground"
        strokeWidth="1.8"
      />
      <path
        d="M30.7 31H33.3"
        className="stroke-foreground"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Eyes */}
      {mood === 'happy' ? (
        <>
          <path
            d="M22.2 31.2C23.1 29.6 25.9 29.6 26.8 31.2"
            className="stroke-accent-teal"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M37.2 31.2C38.1 29.6 40.9 29.6 41.8 31.2"
            className="stroke-accent-teal"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <circle cx="24.5" cy="31" r="2.2" className="fill-foreground" />
          <circle cx="39.5" cy="31" r="2.2" className="fill-foreground" />
          <circle cx="25.3" cy="30.1" r="0.7" className="fill-accent-teal" />
          <circle cx="40.3" cy="30.1" r="0.7" className="fill-accent-teal" />
        </>
      )}

      {/* Beak / Bookmark nib */}
      <path
        d="M29.6 37L32 40.8L34.4 37L32 35.6L29.6 37Z"
        className="fill-accent-teal"
      />

      {/* Subtle chest page lines */}
      <path
        d="M25 45.5C27.2 46.7 29.5 47.2 32 47.2C34.5 47.2 36.8 46.7 39 45.5"
        className="stroke-muted-foreground/60"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Tiny tilted study pencil / quill tucked by the side */}
      <g transform="translate(46, 13) rotate(28)">
        <rect
          x="0"
          y="0"
          width="5.5"
          height="16"
          rx="1.5"
          className="fill-accent-teal/90 stroke-background"
          strokeWidth="1"
        />
        <path
          d="M0.5 16L2.75 20.5L5 16H0.5Z"
          className="fill-foreground stroke-background"
          strokeWidth="0.6"
        />
      </g>

      {/* Optional study spark when thinking/studying */}
      {mood === 'study' && (
        <path
          d="M11 11L12.1 13.7L14.8 14.8L12.1 15.9L11 18.6L9.9 15.9L7.2 14.8L9.9 13.7L11 11Z"
          className="fill-accent-teal"
        />
      )}
    </svg>
  );
}

const LUCIDE_ICON_MAP = {
  BookOpen,
  Bookmark,
  Brain,
  Briefcase,
  Code2,
  Compass,
  Cpu,
  Database,
  FlaskConical,
  GitBranch,
  Globe,
  GraduationCap,
  Layers,
  Lock,
  PenTool,
  Shield,
  Terminal,
} as const;

export function NotebookIconBadge({
  icon,
  color,
  size = 'md',
}: {
  icon?: string | null;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const boxClass =
    size === 'xs'
      ? 'h-5 w-5 rounded-md text-xs'
      : size === 'sm'
        ? 'h-7 w-7 rounded-lg text-sm'
        : size === 'lg'
          ? 'h-12 w-12 rounded-2xl text-2xl'
          : 'h-9 w-9 rounded-xl text-base';

  const iconSizeClass =
    size === 'xs'
      ? 'h-3 w-3'
      : size === 'sm'
        ? 'h-3.5 w-3.5'
        : size === 'lg'
          ? 'h-6 w-6'
          : 'h-4 w-4';

  const iconKey = icon || 'BookOpen';
  const mappedIcon =
    iconKey in LUCIDE_ICON_MAP
      ? LUCIDE_ICON_MAP[iconKey as keyof typeof LUCIDE_ICON_MAP]
      : null;
  const isLikelyIdentifier = /^[A-Za-z0-9_-]{3,}$/.test(iconKey);
  const LucideComp = mappedIcon ?? (isLikelyIdentifier ? BookOpen : null);

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-surface-elevated border border-border/70 ${boxClass}`}
    >
      {LucideComp ? (
        <LucideComp
          className={iconSizeClass}
          style={{ color: color || 'var(--accent-teal)' }}
          aria-hidden="true"
        />
      ) : (
        <span aria-hidden="true" className="leading-none">
          {iconKey}
        </span>
      )}
    </span>
  );
}
