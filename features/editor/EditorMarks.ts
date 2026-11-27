import { Mark, mergeAttributes } from '@tiptap/core';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    textColor: {
      setTextColor: (color: string | null) => ReturnType;
      unsetTextColor: () => ReturnType;
    };
    textHighlight: {
      setTextHighlight: (color: string | null) => ReturnType;
      unsetTextHighlight: () => ReturnType;
    };
  }
}

export const EDITOR_TEXT_COLORS: Array<{
  id: string;
  label: string;
  value: string | null;
  swatch: string;
}> = [
  { id: 'default', label: 'Texto padrão', value: null, swatch: 'var(--foreground)' },
  { id: 'gray', label: 'Texto cinza', value: '#9B9A97', swatch: '#9B9A97' },
  { id: 'brown', label: 'Texto marrom', value: '#BA856F', swatch: '#BA856F' },
  { id: 'orange', label: 'Texto laranja', value: '#D9730D', swatch: '#D9730D' },
  { id: 'yellow', label: 'Texto amarelo', value: '#DFAB01', swatch: '#DFAB01' },
  { id: 'green', label: 'Texto verde', value: '#2EA87A', swatch: '#2EA87A' },
  { id: 'blue', label: 'Texto azul', value: '#3B9AE1', swatch: '#3B9AE1' },
  { id: 'purple', label: 'Texto roxo', value: '#A78BFA', swatch: '#A78BFA' },
  { id: 'pink', label: 'Texto rosa', value: '#E255A1', swatch: '#E255A1' },
  { id: 'red', label: 'Texto vermelho', value: '#EB5757', swatch: '#EB5757' },
];

export const EDITOR_HIGHLIGHT_COLORS: Array<{
  id: string;
  label: string;
  value: string | null;
  swatch: string;
}> = [
  { id: 'default', label: 'Fundo padrão', value: null, swatch: 'transparent' },
  { id: 'gray', label: 'Fundo cinza', value: 'rgba(155, 154, 151, 0.22)', swatch: 'rgba(155, 154, 151, 0.38)' },
  { id: 'brown', label: 'Fundo marrom', value: 'rgba(186, 133, 111, 0.22)', swatch: 'rgba(186, 133, 111, 0.38)' },
  { id: 'orange', label: 'Fundo laranja', value: 'rgba(217, 115, 13, 0.22)', swatch: 'rgba(217, 115, 13, 0.38)' },
  { id: 'yellow', label: 'Fundo amarelo', value: 'rgba(223, 171, 1, 0.24)', swatch: 'rgba(223, 171, 1, 0.42)' },
  { id: 'green', label: 'Fundo verde', value: 'rgba(46, 168, 122, 0.22)', swatch: 'rgba(46, 168, 122, 0.38)' },
  { id: 'blue', label: 'Fundo azul', value: 'rgba(59, 154, 225, 0.22)', swatch: 'rgba(59, 154, 225, 0.38)' },
  { id: 'purple', label: 'Fundo roxo', value: 'rgba(167, 139, 250, 0.22)', swatch: 'rgba(167, 139, 250, 0.38)' },
  { id: 'pink', label: 'Fundo rosa', value: 'rgba(226, 85, 161, 0.22)', swatch: 'rgba(226, 85, 161, 0.38)' },
  { id: 'red', label: 'Fundo vermelho', value: 'rgba(235, 87, 87, 0.22)', swatch: 'rgba(235, 87, 87, 0.38)' },
];

export const TextColorMark = Mark.create({
  name: 'textColor',

  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (el) => (el as HTMLElement).style.color || null,
        renderHTML: (attrs) => {
          if (!attrs.color) return {};
          return { style: `color: ${attrs.color}` };
        },
      },
    };
  },

  parseHTML() {
    return [{ style: 'color' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0];
  },

  addCommands() {
    return {
      setTextColor:
        (color) =>
        ({ commands }) => {
          if (!color) return commands.unsetMark(this.name);
          return commands.setMark(this.name, { color });
        },
      unsetTextColor:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});

export const HighlightMark = Mark.create({
  name: 'textHighlight',

  addAttributes() {
    return {
      background: {
        default: null,
        parseHTML: (el) => (el as HTMLElement).style.backgroundColor || null,
        renderHTML: (attrs) => {
          if (!attrs.background) return {};
          return {
            style: `background-color: ${attrs.background}; border-radius: 3px; padding: 0 2px;`,
          };
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: 'mark' }, { style: 'background-color' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['mark', mergeAttributes(HTMLAttributes), 0];
  },

  addCommands() {
    return {
      setTextHighlight:
        (color) =>
        ({ commands }) => {
          if (!color) return commands.unsetMark(this.name);
          return commands.setMark(this.name, { background: color });
        },
      unsetTextHighlight:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});
