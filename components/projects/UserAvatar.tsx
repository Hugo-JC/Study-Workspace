'use client';

import { cn } from '@/lib/utils';
import { avatarTone, initials } from '@/lib/projects/client';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const SIZES = { xs: 'size-5 text-[9px]', sm: 'size-6 text-[10px]', md: 'size-8 text-xs', lg: 'size-10 text-sm' } as const;

export function UserAvatar({ name, seed, size = 'sm', className, tooltip = false }: { name: string; seed?: string | null; size?: keyof typeof SIZES; className?: string; tooltip?: boolean }) {
  const avatar = (
    <span
      className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white ring-2 ring-background', SIZES[size], className)}
      style={{ backgroundColor: avatarTone(seed || name) }}
      aria-hidden={tooltip ? undefined : true}
      aria-label={tooltip ? name : undefined}
    >
      {initials(name)}
    </span>
  );
  if (!tooltip) return avatar;
  return (
    <Tooltip>
      <TooltipTrigger render={avatar} />
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  );
}

export function AvatarStack({ people, max = 4, size = 'sm' }: { people: { name: string; id: string }[]; max?: number; size?: keyof typeof SIZES }) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <div className="flex items-center -space-x-1.5">
      {shown.map((person) => <UserAvatar key={person.id} name={person.name} seed={person.id} size={size} tooltip />)}
      {extra > 0 && <span className={cn('inline-flex items-center justify-center rounded-full bg-surface-hover font-medium text-muted-foreground ring-2 ring-background', SIZES[size])}>+{extra}</span>}
    </div>
  );
}
