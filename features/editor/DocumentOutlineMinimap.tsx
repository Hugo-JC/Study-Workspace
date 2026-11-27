'use client';

import { useEffect, useState } from 'react';
import { ListTree } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import type { OutlineHeading } from '@/lib/customization/presets';

interface DocumentOutlineMinimapProps {
  headings: OutlineHeading[];
  editorContainerRef: React.RefObject<HTMLDivElement | null>;
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
}

export function DocumentOutlineMinimap({
  headings,
  editorContainerRef,
  mobileOpen = false,
  onMobileOpenChange,
}: DocumentOutlineMinimapProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (headings.length === 0) return;

    const getScrollParent = (): HTMLElement | Window => {
      const container = editorContainerRef.current;
      if (!container) return window;
      let parent = container.parentElement;
      while (parent) {
        const overflowY = window.getComputedStyle(parent).overflowY;
        if (overflowY === 'auto' || overflowY === 'scroll') return parent;
        parent = parent.parentElement;
      }
      return window;
    };

    const scrollParent = getScrollParent();

    const handleScroll = () => {
      const container = editorContainerRef.current;
      if (!container) return;
      const headingEls = Array.from(
        container.querySelectorAll('.ProseMirror h1, .ProseMirror h2, .ProseMirror h3')
      );
      if (headingEls.length === 0) return;

      const threshold = 160;
      let currentIdx = 0;
      for (let i = 0; i < headingEls.length; i += 1) {
        const rect = headingEls[i].getBoundingClientRect();
        if (rect.top <= threshold) {
          currentIdx = i;
        } else {
          break;
        }
      }
      setActiveIndex(currentIdx);
    };

    handleScroll();
    scrollParent.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      scrollParent.removeEventListener('scroll', handleScroll);
    };
  }, [headings, editorContainerRef]);

  if (headings.length < 2) return null;

  const scrollToHeading = (headingIndex: number) => {
    const container = editorContainerRef.current;
    if (!container) return;
    const headingEls = container.querySelectorAll(
      '.ProseMirror h1, .ProseMirror h2, .ProseMirror h3'
    );
    const target = headingEls[headingIndex] as HTMLElement | undefined;
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveIndex(headingIndex);
      onMobileOpenChange?.(false);
    }
  };

  return (
    <>
      {/* Desktop Right-Margin Floating Minimap */}
      <aside
        aria-label="Índice do documento"
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        className="fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 xl:flex items-center"
      >
        <div
          className={`flex flex-col items-end gap-2 py-2 pl-4 pr-1 transition-opacity duration-150 ${
            expanded ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {headings.map((h) => {
            const isActive = h.index === activeIndex;
            const widthClass =
              h.level === 1 ? 'w-5' : h.level === 2 ? 'w-3.5' : 'w-2';
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => scrollToHeading(h.index)}
                aria-label={`Ir para ${h.text}`}
                className="group flex items-center py-0.5"
              >
                <span
                  className={`block h-[2px] rounded-full transition-all ${widthClass} ${
                    isActive
                      ? 'bg-foreground shadow-[0_0_8px_rgba(255,255,255,0.35)]'
                      : 'bg-muted-foreground/40 group-hover:bg-muted-foreground'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {expanded && (
          <div className="surface-float absolute right-0 w-64 max-h-[65vh] overflow-y-auto rounded-2xl border border-border p-2.5 animate-in fade-in zoom-in-95 duration-150">
            <p className="px-2.5 pb-1.5 text-[11px] font-medium text-muted-foreground">
              Índice da página
            </p>
            <ul className="space-y-0.5">
              {headings.map((h) => {
                const isActive = h.index === activeIndex;
                const indent =
                  h.level === 1 ? 'pl-2.5' : h.level === 2 ? 'pl-5' : 'pl-7';
                return (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => scrollToHeading(h.index)}
                      className={`w-full truncate rounded-lg py-1.5 pr-2.5 text-left text-xs transition-colors ${indent} ${
                        isActive
                          ? 'bg-surface-hover font-medium text-foreground'
                          : 'text-muted-foreground hover:bg-surface-hover/60 hover:text-foreground'
                      }`}
                      title={h.text}
                    >
                      {h.text}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </aside>

      {/* Mobile & Tablet Outline Bottom Sheet */}
      {onMobileOpenChange && (
        <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
          <SheetContent
            side="bottom"
            className="max-h-[70dvh] rounded-t-3xl p-0 pb-[env(safe-area-inset-bottom)] xl:hidden"
          >
            <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-border" />
            <div className="flex items-center gap-2 border-b border-border/70 px-5 py-3.5">
              <ListTree className="h-4 w-4 text-accent-teal" aria-hidden="true" />
              <SheetTitle className="text-sm font-semibold">
                Índice da página
              </SheetTitle>
            </div>
            <div className="overflow-y-auto p-3">
              <ul className="space-y-1">
                {headings.map((h) => {
                  const isActive = h.index === activeIndex;
                  const indent =
                    h.level === 1 ? 'pl-3' : h.level === 2 ? 'pl-6' : 'pl-9';
                  return (
                    <li key={h.id}>
                      <button
                        type="button"
                        onClick={() => scrollToHeading(h.index)}
                        className={`flex min-h-[44px] w-full items-center truncate rounded-xl pr-3 text-left text-sm transition-colors ${indent} ${
                          isActive
                            ? 'bg-accent font-medium text-accent-foreground'
                            : 'text-foreground hover:bg-surface-hover'
                        }`}
                      >
                        <span className="truncate">{h.text}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}
