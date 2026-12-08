import type { TipTapNode } from '../../types/workspace';

export interface CoverPreset {
  id: string;
  label: string;
  gradient: string;
}

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'ocean-mist',
    label: 'Bruma Verde-Mar',
    gradient:
      'linear-gradient(135deg, rgba(45, 212, 191, 0.28) 0%, rgba(20, 184, 166, 0.2) 55%, rgba(19, 22, 22, 0.12) 100%)',
  },
  {
    id: 'sage-library',
    label: 'Folha Botânica',
    gradient:
      'linear-gradient(135deg, rgba(52, 211, 153, 0.26) 0%, rgba(16, 185, 129, 0.18) 60%, rgba(15, 118, 110, 0.12) 100%)',
  },
  {
    id: 'slate-graphite',
    label: 'Grafite Minimal',
    gradient:
      'linear-gradient(135deg, rgba(148, 163, 184, 0.24) 0%, rgba(71, 85, 105, 0.2) 55%, rgba(30, 41, 59, 0.16) 100%)',
  },
  {
    id: 'warm-amber',
    label: 'Cedro Suave',
    gradient:
      'linear-gradient(135deg, rgba(217, 179, 108, 0.24) 0%, rgba(15, 118, 110, 0.16) 55%, rgba(20, 27, 26, 0.12) 100%)',
  },
  {
    id: 'plum-dusk',
    label: 'Índigo Noturno',
    gradient:
      'linear-gradient(135deg, rgba(99, 102, 241, 0.22) 0%, rgba(45, 212, 191, 0.16) 60%, rgba(30, 41, 59, 0.14) 100%)',
  },
  {
    id: 'rose-linen',
    label: 'Pedra & Musgo',
    gradient:
      'linear-gradient(135deg, rgba(94, 234, 212, 0.2) 0%, rgba(148, 163, 184, 0.18) 60%, rgba(31, 41, 55, 0.12) 100%)',
  },
];

export const NOTEBOOK_COLOR_SWATCHES: Array<{ value: string; label: string }> = [
  { value: '#2DD4BF', label: 'Turquesa' },
  { value: '#14B8A6', label: 'Verde-Mar' },
  { value: '#34D399', label: 'Esmeralda' },
  { value: '#38BDF8', label: 'Oceano' },
  { value: '#818CF8', label: 'Índigo' },
  { value: '#A3E635', label: 'Lima' },
  { value: '#8A9794', label: 'Neutro' },
];

export const NOTEBOOK_LUCIDE_ICONS = [
  'BookOpen',
  'Shield',
  'Cpu',
  'Layers',
  'Compass',
  'FlaskConical',
  'Code2',
  'Briefcase',
  'PenTool',
  'Globe',
] as const;

export const PAGE_EMOJI_ICONS = [
  '📝',
  '📚',
  '🧠',
  '💡',
  '🔬',
  '🛡️',
  '⚡',
  '🎯',
  '🗂️',
  '🌿',
  '📐',
  '🚀',
] as const;

export function getCoverGradient(coverIdOrCss: string | null | undefined): string | null {
  if (!coverIdOrCss) return null;
  const preset = COVER_PRESETS.find((c) => c.id === coverIdOrCss);
  if (preset) return preset.gradient;
  if (coverIdOrCss.startsWith('linear-gradient(')) return coverIdOrCss;
  return null;
}

export interface DocumentStats {
  words: number;
  characters: number;
  readingMinutes: number;
}

export function computeDocumentStats(text: string): DocumentStats {
  const trimmed = text.trim();
  if (!trimmed) {
    return { words: 0, characters: 0, readingMinutes: 0 };
  }
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  const characters = trimmed.length;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  return { words, characters, readingMinutes };
}

export interface OutlineHeading {
  id: string;
  level: 1 | 2 | 3;
  text: string;
  index: number;
}

function extractNodePlainText(node: TipTapNode): string {
  if (typeof node.text === 'string') return node.text;
  if (!Array.isArray(node.content)) return '';
  return node.content.map(extractNodePlainText).join('');
}

export function extractHeadingsFromTipTap(
  doc: TipTapNode | null | undefined
): OutlineHeading[] {
  if (!doc || !Array.isArray(doc.content)) return [];
  const headings: OutlineHeading[] = [];
  let headingCounter = 0;

  for (const node of doc.content) {
    if (node.type === 'heading') {
      const rawLevel = Number(node.attrs?.level ?? 1);
      const level = (rawLevel <= 1 ? 1 : rawLevel === 2 ? 2 : 3) as 1 | 2 | 3;
      const text = extractNodePlainText(node).trim();
      if (text) {
        headings.push({
          id: `heading-${headingCounter}`,
          level,
          text,
          index: headingCounter,
        });
      }
      headingCounter += 1;
    }
  }
  return headings;
}
