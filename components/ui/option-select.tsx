'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type OptionEl = React.ReactElement<{ value?: string; disabled?: boolean; children?: React.ReactNode }>;

function textOf(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

export interface OptionSelectProps {
  value?: string;
  defaultValue?: string;
  onChange?: (event: { target: { value: string } }) => void;
  onValueChange?: (value: string) => void;
  id?: string;
  className?: string;
  contentClassName?: string;
  disabled?: boolean;
  placeholder?: string;
  size?: 'sm' | 'default';
  'aria-label'?: string;
  children: React.ReactNode;
}

/**
 * Styled, accessible replacement for a native <select>. Accepts <option>
 * children and the same `onChange(e => e.target.value)` signature, so it can be
 * swapped in wherever a native dropdown was used.
 */
export function OptionSelect({
  value,
  defaultValue,
  onChange,
  onValueChange,
  id,
  className,
  contentClassName,
  disabled,
  placeholder,
  size = 'sm',
  children,
  ...rest
}: OptionSelectProps) {
  const options = React.Children.toArray(children)
    .filter((child): child is OptionEl => React.isValidElement(child))
    .map((child) => ({ value: String(child.props.value ?? ''), label: textOf(child.props.children), disabled: Boolean(child.props.disabled) }));

  const isControlled = value !== undefined;
  const [internal, setInternal] = React.useState(defaultValue ?? '');
  const current = isControlled ? value : internal;
  const placeholderOption = options.find((o) => o.value === '' && o.disabled);
  const items = options.filter((o) => !(o.value === '' && o.disabled));
  const selected = options.find((o) => o.value === current);

  return (
    <Select
      value={current}
      disabled={disabled}
      onValueChange={(next) => {
        const nextValue = next == null ? '' : String(next);
        if (!isControlled) setInternal(nextValue);
        onValueChange?.(nextValue);
        if (onChange) {
          const target = { value: nextValue };
          onChange({ target });
          // Mirrors `e.target.value = ''` resets used with native selects.
          if (!isControlled && target.value !== nextValue) setInternal(target.value);
        }
      }}
    >
      <SelectTrigger id={id} size={size} aria-label={rest['aria-label']} className={cn('min-w-0 justify-between text-left', className)}>
        <SelectValue className={cn('truncate', !selected?.label && 'text-muted-foreground')}>
          {selected?.label || placeholderOption?.label || placeholder || 'Selecionar...'}
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="start" className={cn('max-h-72 min-w-(--anchor-width)', contentClassName)}>
        {items.map((option) => (
          <SelectItem key={option.value || '__empty'} value={option.value} disabled={option.disabled}>
            <span className="truncate">{option.label}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
