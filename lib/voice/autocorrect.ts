import type { DictationLang } from '../../types/workspace';

export interface DictationCorrectionOptions {
  lang: DictationLang;
  autoCorrect?: boolean;
  /** Whether the text before the insertion ends a sentence (or is start of doc). */
  capitalizeStart?: boolean;
}

const PT_VOICE_COMMANDS: Array<[RegExp, string]> = [
  [/\b(?:novo parágrafo|novo paragrafo)\b/gi, '\n\n'],
  [/\b(?:nova linha|quebra de linha|próxima linha|proxima linha)\b/gi, '\n'],
  [/\b(?:ponto final)\b/gi, '.'],
  [/\b(?:ponto de interrogação|ponto de interrogacao)\b/gi, '?'],
  [/\b(?:ponto de exclamação|ponto de exclamacao)\b/gi, '!'],
  [/\b(?:ponto e vírgula|ponto e virgula)\b/gi, ';'],
  [/\b(?:dois pontos)\b/gi, ':'],
  [/\b(?:reticências|reticencias)\b/gi, '...'],
  [/\b(?:vírgula|virgula)\b/gi, ','],
  [/\b(?:abrir parênteses|abrir parenteses|abre parênteses|abre parenteses)\b/gi, ' ('],
  [/\b(?:fechar parênteses|fechar parenteses|fecha parênteses|fecha parenteses)\b/gi, ') '],
  [/\b(?:abrir aspas|abre aspas)\b/gi, ' “'],
  [/\b(?:fechar aspas|fecha aspas)\b/gi, '” '],
  [/\b(?:travessão|travessao)\b/gi, ' — '],
];

const EN_VOICE_COMMANDS: Array<[RegExp, string]> = [
  [/\bnew paragraph\b/gi, '\n\n'],
  [/\b(?:new line|next line)\b/gi, '\n'],
  [/\b(?:full stop|period)\b/gi, '.'],
  [/\bquestion mark\b/gi, '?'],
  [/\bexclamation (?:mark|point)\b/gi, '!'],
  [/\bsemicolon\b/gi, ';'],
  [/\bcolon\b/gi, ':'],
  [/\bcomma\b/gi, ','],
  [/\bellipsis\b/gi, '...'],
  [/\bopen paren(?:thesis)?\b/gi, ' ('],
  [/\bclose paren(?:thesis)?\b/gi, ') '],
];

const PT_WORD_FIXES: Record<string, string> = {
  nao: 'não',
  entao: 'então',
  tambem: 'também',
  voce: 'você',
  voces: 'vocês',
  ja: 'já',
  ate: 'até',
  apos: 'após',
  so: 'só',
  sao: 'são',
  estao: 'estão',
  serao: 'serão',
  farao: 'farão',
  definicao: 'definição',
  explicacao: 'explicação',
  conclusao: 'conclusão',
  introducao: 'introdução',
  revisao: 'revisão',
  informacao: 'informação',
  informacoes: 'informações',
  programacao: 'programação',
  educacao: 'educação',
  equacao: 'equação',
  equacoes: 'equações',
  questao: 'questão',
  questoes: 'questões',
  solucao: 'solução',
  funcao: 'função',
  funcoes: 'funções',
  relacao: 'relação',
  operacao: 'operação',
  atencao: 'atenção',
  organizacao: 'organização',
  comunicacao: 'comunicação',
  observacao: 'observação',
  configuracao: 'configuração',
  pagina: 'página',
  paginas: 'páginas',
  codigo: 'código',
  codigos: 'códigos',
  metodo: 'método',
  metodos: 'métodos',
  conteudo: 'conteúdo',
  conteudos: 'conteúdos',
  exercicio: 'exercício',
  exercicios: 'exercícios',
  duvida: 'dúvida',
  duvidas: 'dúvidas',
  topico: 'tópico',
  topicos: 'tópicos',
  titulo: 'título',
  titulos: 'títulos',
  capitulo: 'capítulo',
  capitulos: 'capítulos',
  numero: 'número',
  numeros: 'números',
  analise: 'análise',
  sintese: 'síntese',
  hipotese: 'hipótese',
  teorico: 'teórico',
  pratico: 'prático',
  pratica: 'prática',
  historico: 'histórico',
  historia: 'história',
  ciencia: 'ciência',
  ciencias: 'ciências',
  matematica: 'matemática',
  fisica: 'física',
  quimica: 'química',
  biologia: 'biologia',
  portugues: 'português',
  ingles: 'inglês',
  algoritmo: 'algoritmo',
  memória: 'memória',
  memoria: 'memória',
  dificil: 'difícil',
  facil: 'fácil',
  util: 'útil',
  unico: 'único',
  unica: 'única',
  proximo: 'próximo',
  proxima: 'próxima',
  ultimo: 'último',
  ultima: 'última',
  importante: 'importante',
  possivel: 'possível',
  impossivel: 'impossível',
  necessario: 'necessário',
  necessaria: 'necessária',
  proprio: 'próprio',
  propria: 'própria',
  alias: 'aliás',
  porem: 'porém',
  alem: 'além',
  alguem: 'alguém',
  ninguem: 'ninguém',
  atraves: 'através',
  tres: 'três',
  voçê: 'você',
  voçe: 'você',
  concerteza: 'com certeza',
  agente: 'agente',
};

const EN_WORD_FIXES: Record<string, string> = {
  im: "I'm",
  ive: "I've",
  ill: "I'll",
  dont: "don't",
  cant: "can't",
  wont: "won't",
  didnt: "didn't",
  isnt: "isn't",
  arent: "aren't",
  doesnt: "doesn't",
  wasnt: "wasn't",
  werent: "weren't",
  shouldnt: "shouldn't",
  wouldnt: "wouldn't",
  couldnt: "couldn't",
  thats: "that's",
  its: 'its',
  teh: 'the',
  adn: 'and',
  recieve: 'receive',
  seperate: 'separate',
  definately: 'definitely',
  occured: 'occurred',
  becuase: 'because',
};

function preserveCase(source: string, replacement: string): string {
  if (source === source.toUpperCase() && source.length > 1) {
    return replacement.toUpperCase();
  }
  if (source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/**
 * Cleans and auto-corrects raw speech recognition output locally (zero API cost).
 * Handles spoken punctuation commands, Portuguese/English accent/typo correction,
 * duplicate word collapsing, spacing normalization, and sentence capitalization.
 */
export function applyDictationCorrection(
  rawText: string,
  options: DictationCorrectionOptions
): string {
  let text = rawText.replace(/\r\n/g, '\n').replace(/\s+/g, ' ').trim();
  if (!text) return '';

  const isEn = options.lang.startsWith('en');
  const commands = isEn ? EN_VOICE_COMMANDS : PT_VOICE_COMMANDS;

  for (const [pattern, replacement] of commands) {
    text = text.replace(pattern, replacement);
  }

  // Collapse stray accidental repeated short words (e.g., "a a ", "de de ", "the the ")
  if (options.autoCorrect !== false) {
    text = text.replace(/\b(\p{L}{1,10})\s+\1\b/giu, '$1');

    const dictionary = isEn ? EN_WORD_FIXES : PT_WORD_FIXES;
    text = text.replace(/\b([\p{L}]+)\b/gu, (word) => {
      const lower = word.toLowerCase();
      if (isEn && lower === 'i') return 'I';
      const fix = dictionary[lower];
      if (!fix) return word;
      return preserveCase(word, fix);
    });
  }

  // Normalize spaces around punctuation and newlines
  text = text
    .replace(/[ \t]+([.,!?;:])/g, '$1')
    .replace(/([.,!?;:])(?=\p{L})/gu, '$1 ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // Capitalize start of text (when requested) and after sentence terminators / newlines
  if (options.autoCorrect !== false) {
    text = text.replace(/(^|[.!?]\s+|\n+)(\p{L})/gu, (match, prefix: string, ch: string) => {
      if (prefix === '' && options.capitalizeStart === false) {
        return match;
      }
      return `${prefix}${ch.toUpperCase()}`;
    });
  }

  return text;
}
