'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  HelpCircle,
  Mic,
  MicOff,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { OptionSelect } from '@/components/ui/option-select';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { applyDictationCorrection } from '@/lib/voice/autocorrect';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { DictationLang } from '@/types/workspace';

interface SpeechRecognitionResultAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionResultAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function insertTextIntoActiveElement(text: string): boolean {
  if (!text) return false;
  // 1) Let TipTap PageEditor consume if mounted and active
  const event = new CustomEvent<{ text: string; handled: boolean }>('sw:dictation-insert', {
    detail: { text, handled: false },
    cancelable: true,
  });
  window.dispatchEvent(event);
  if (event.detail.handled) return true;

  // 2) Fallback: insert into focused input / textarea
  const active = document.activeElement;
  if (
    active instanceof HTMLTextAreaElement ||
    (active instanceof HTMLInputElement && (active.type === 'text' || active.type === 'search'))
  ) {
    const start = active.selectionStart ?? active.value.length;
    const end = active.selectionEnd ?? active.value.length;
    const prefix = start > 0 && !/[\s\n]$/.test(active.value.slice(0, start)) && !/^[,.;:!?]/.test(text) ? ' ' : '';
    const nextValue = active.value.slice(0, start) + prefix + text + active.value.slice(end);
    const nativeSetter = Object.getOwnPropertyDescriptor(
      active instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
      'value'
    )?.set;
    if (nativeSetter) {
      nativeSetter.call(active, nextValue);
    } else {
      active.value = nextValue;
    }
    const nextCaret = start + prefix.length + text.length;
    active.setSelectionRange(nextCaret, nextCaret);
    active.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  // 3) Fallback: contentEditable
  if (active instanceof HTMLElement && active.isContentEditable) {
    document.execCommand('insertText', false, text);
    return true;
  }

  return false;
}

export function VoiceDictationHUD() {
  const open = useUIStore((s) => s.voiceDictationOpen);
  const autoStart = useUIStore((s) => s.voiceDictationAutoStart);
  const setOpen = useUIStore((s) => s.setVoiceDictationOpen);
  const toggleDictation = useUIStore((s) => s.toggleVoiceDictation);

  const settings = useWorkspaceStore((s) => s.data.settings);
  const updateSettings = useWorkspaceStore((s) => s.updateSettings);

  const lang: DictationLang = settings.dictationLang ?? 'pt-PT';
  const autoCorrect = settings.dictationAutoCorrect !== false;

  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [transcriptBuffer, setTranscriptBuffer] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [copied, setCopied] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const isFirstSegmentRef = useRef(true);
  const langRef = useRef(lang);
  const autoCorrectRef = useRef(autoCorrect);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    autoCorrectRef.current = autoCorrect;
  }, [autoCorrect]);

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore already stopped
      }
    }
    setListening(false);
    setInterim('');
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setErrorMsg(
        'O teu browser não suporta reconhecimento de voz gratuito (Web Speech API). Usa Chrome, Edge ou Safari recente.'
      );
      setListening(false);
      return;
    }

    stopListening();
    setErrorMsg('');
    shouldKeepListeningRef.current = true;
    isFirstSegmentRef.current = true;

    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = langRef.current;

      rec.onresult = (event) => {
        let liveInterim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            const processed = applyDictationCorrection(text, {
              lang: langRef.current,
              autoCorrect: autoCorrectRef.current,
              capitalizeStart: isFirstSegmentRef.current,
            });
            if (processed) {
              isFirstSegmentRef.current = /[.!?]\s*$/.test(processed) || processed.endsWith('\n');
              const inserted = insertTextIntoActiveElement(processed);
              if (!inserted) {
                setTranscriptBuffer((prev) => (prev ? `${prev} ${processed}` : processed));
              }
            }
          } else {
            liveInterim += text;
          }
        }
        setInterim(liveInterim.trim());
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorMsg('Permissão do microfone negada. Permite o acesso ao microfone no navegador.');
          shouldKeepListeningRef.current = false;
          setListening(false);
        } else if (event.error === 'audio-capture') {
          setErrorMsg('Nenhum microfone detetado neste dispositivo.');
          shouldKeepListeningRef.current = false;
          setListening(false);
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setErrorMsg(`Erro no ditado (${event.error}). Tenta retomar.`);
        }
      };

      rec.onend = () => {
        setInterim('');
        if (shouldKeepListeningRef.current) {
          try {
            rec.start();
          } catch {
            setListening(false);
            shouldKeepListeningRef.current = false;
          }
        } else {
          setListening(false);
        }
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setErrorMsg('Não foi possível iniciar o microfone.');
      setListening(false);
      shouldKeepListeningRef.current = false;
    }
  }, [stopListening]);

  // Global shortcut: Ctrl+U / Cmd+U toggles speech-to-text anywhere
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'u') {
        e.preventDefault();
        toggleDictation();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [toggleDictation]);

  // Start / stop automatically when HUD opens or closes
  useEffect(() => {
    if (open && autoStart) {
      const t = window.setTimeout(() => startListening(), 0);
      return () => window.clearTimeout(t);
    }
    if (!open) {
      const t = window.setTimeout(() => stopListening(), 0);
      return () => window.clearTimeout(t);
    }
  }, [open, autoStart, startListening, stopListening]);

  // Clean up on unmount
  useEffect(() => {
    return () => stopListening();
  }, [stopListening]);

  const handleCopyBuffer = async () => {
    if (!transcriptBuffer.trim()) return;
    try {
      await navigator.clipboard.writeText(transcriptBuffer);
      setCopied(true);
      toast.success('Texto ditado copiado!');
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Não foi possível copiar o texto.');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key="voice-dictation-hud"
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.97 }}
          transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
          aria-label="Ditado por voz"
          className="surface-float fixed bottom-20 left-1/2 z-40 w-[min(92vw,420px)] -translate-x-1/2 rounded-2xl p-3.5 md:bottom-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => (listening ? stopListening() : startListening())}
                aria-label={listening ? 'Parar ditado' : 'Retomar ditado'}
                className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  listening
                    ? 'bg-accent-teal text-white'
                    : 'bg-surface-elevated text-muted-foreground hover:text-foreground'
                }`}
              >
                {listening && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 animate-ping rounded-xl bg-accent-teal/35"
                  />
                )}
                {listening ? <Mic className="relative h-4 w-4" /> : <MicOff className="relative h-4 w-4" />}
              </button>

              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">
                  {listening ? 'A ouvir a tua voz…' : 'Ditado em pausa'}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  <kbd className="font-mono">Ctrl+U</kbd> para ligar/desligar
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <OptionSelect
                aria-label="Idioma do ditado"
                value={lang}
                onChange={(e) => {
                  const nextLang = e.target.value as DictationLang;
                  updateSettings({ dictationLang: nextLang });
                  if (listening) {
                    langRef.current = nextLang;
                    window.setTimeout(() => startListening(), 80);
                  }
                }}
                className="h-7 px-2 text-[11px]"
              >
                <option value="pt-PT">PT-PT</option>
                <option value="pt-BR">PT-BR</option>
                <option value="en-US">EN</option>
              </OptionSelect>

              <button
                type="button"
                onClick={() => updateSettings({ dictationAutoCorrect: !autoCorrect })}
                aria-pressed={autoCorrect}
                title="Correção automática de pontuação e erros comuns"
                className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium transition-colors ${
                  autoCorrect
                    ? 'bg-accent-teal/15 text-accent-teal'
                    : 'bg-surface-elevated text-muted-foreground hover:text-foreground'
                }`}
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Auto</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHelp((v) => !v)}
                aria-label="Comandos de voz"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  stopListening();
                  setOpen(false);
                }}
                aria-label="Fechar ditado"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {interim && (
            <p className="mt-2.5 rounded-xl bg-surface-elevated/70 px-3 py-2 text-xs italic text-foreground/85">
              “{interim}”
            </p>
          )}

          {errorMsg && (
            <p role="alert" className="mt-2.5 rounded-xl bg-danger/10 px-3 py-2 text-xs text-danger">
              {errorMsg}
            </p>
          )}

          {transcriptBuffer && (
            <div className="mt-2.5 space-y-1.5 rounded-xl bg-surface-elevated/70 p-2.5">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Texto capturado (clica num editor para inserir diretamente)</span>
                <div className="flex items-center gap-1">
                  <Button type="button" size="xs" variant="ghost" onClick={handleCopyBuffer}>
                    {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? 'Copiado' : 'Copiar'}</span>
                  </Button>
                  <Button type="button" size="xs" variant="ghost" onClick={() => setTranscriptBuffer('')}>
                    Limpar
                  </Button>
                </div>
              </div>
              <p className="max-h-24 overflow-y-auto whitespace-pre-wrap text-xs text-foreground">
                {transcriptBuffer}
              </p>
            </div>
          )}

          {showHelp && (
            <div className="mt-2.5 rounded-xl bg-surface-elevated/75 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">Comandos suportados:</p>
              <p>
                &ldquo;ponto final&rdquo;, &ldquo;vírgula&rdquo;, &ldquo;ponto de interrogação&rdquo;, &ldquo;ponto de exclamação&rdquo;, &ldquo;dois pontos&rdquo;, &ldquo;nova linha&rdquo;, &ldquo;novo parágrafo&rdquo;, &ldquo;abrir/fechar parênteses&rdquo;.
              </p>
            </div>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
