'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  Database,
  Download,
  FileDown,
  Gauge,
  Shield,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useAccount } from '@/hooks/use-account';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { ContextMode, ThemePreference } from '@/types/workspace';
import { OptionSelect } from '@/components/ui/option-select';

export default function SettingsPage() {
  const data = useWorkspaceStore((s) => s.data);
  const updateProfile = useWorkspaceStore((s) => s.updateProfile);
  const updateSettings = useWorkspaceStore((s) => s.updateSettings);
  const exportAllJson = useWorkspaceStore((s) => s.exportAllJson);
  const exportAllNotesMarkdown = useWorkspaceStore((s) => s.exportAllNotesMarkdown);
  const resetWorkspace = useWorkspaceStore((s) => s.resetWorkspace);

  const { data: account } = useAccount();
  const [profileError, setProfileError] = useState('');
  const [draftName, setDraftName] = useState<string | null>(null);
  const nameInput = draftName ?? (account?.user_metadata?.display_name || data.profile.display_name);
  const [savedBanner, setSavedBanner] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [health, setHealth] = useState<{
    geminiConfigured?: boolean;
    aiModel?: string;
    aiQuota?: {
      used: number;
      limit: number;
      remaining: number;
      exceeded: boolean;
      date: string;
    };
    supabaseConfigured?: boolean;
  } | null>(null);

  const loadHealth = useCallback(() => {
    fetch('/api/health', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j) setHealth(j);
      })
      .catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    loadHealth();
    const onFocus = () => loadHealth();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') loadHealth();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadHealth]);

  const aiQuota = health?.aiQuota;
  const quotaPercent = aiQuota
    ? Math.min(100, Math.round((aiQuota.used / Math.max(1, aiQuota.limit)) * 100))
    : 0;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = nameInput.trim();
    if (!name) { setProfileError('Introduz um nome de exibição.'); return; }
    setProfileError('');
    if (account) {
      const client = createClient();
      const { error } = await client!.auth.updateUser({ data: { display_name: name } });
      if (error) { setProfileError('Não foi possível atualizar o perfil. Tenta novamente.'); return; }
    }
    updateProfile(name);
    setDraftName(null);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 1800);
  };

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-10 sm:space-y-7">
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Definições
        </h1>
        <p className="text-sm text-muted-foreground">
          Gere o teu perfil, tema, preferências do assistente, exportação e privacidade.
        </p>
      </div>

      {/* Profile */}
      <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="font-heading text-sm font-semibold text-foreground">
          Perfil
        </h2>
        <form onSubmit={handleSaveProfile} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5 sm:min-w-[220px]">
            <label
              htmlFor="settings-name"
              className="block text-xs font-medium text-muted-foreground"
            >
              Nome de exibição
            </label>
            <Input
              id="settings-name"
              type="text"
              value={nameInput}
              onChange={(e) => setDraftName(e.target.value)}
              className="h-11 sm:h-10"
            />
          </div>
          <Button type="submit" className="h-11 w-full sm:h-10 sm:w-auto">
            {savedBanner && <Check className="h-4 w-4" />}
            <span>{savedBanner ? 'Guardado' : 'Guardar perfil'}</span>
          </Button>
        </form>
        {profileError && <p role="alert" className="text-sm text-danger">{profileError}</p>}
      </section>

      {/* Appearance & Language */}
      <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-5">
        <h2 className="font-heading text-sm font-semibold text-foreground">
          Aparência e idioma
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-theme"
              className="block text-xs font-medium text-muted-foreground"
            >
              Tema da interface
            </label>
            <OptionSelect
              id="settings-theme"
              value={data.settings.theme}
              onChange={(e) =>
                updateSettings({ theme: e.target.value as ThemePreference })
              }
              className="h-11 w-full rounded-xl border border-input bg-surface-elevated/60 px-3.5 text-sm text-foreground focus:outline-none sm:h-10"
            >
              <option value="dark">Escuro (Predefinido)</option>
              <option value="light">Claro</option>
              <option value="system">Seguir sistema</option>
            </OptionSelect>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-locale"
              className="block text-xs font-medium text-muted-foreground"
            >
              Idioma da interface
            </label>
            <OptionSelect
              id="settings-locale"
              value={data.settings.locale}
              onChange={(e) =>
                updateSettings({ locale: e.target.value as 'pt' | 'en' })
              }
              className="h-11 w-full rounded-xl border border-input bg-surface-elevated/60 px-3.5 text-sm text-foreground focus:outline-none sm:h-10"
            >
              <option value="pt">Português</option>
              <option value="en">English (estrutura preparada)</option>
            </OptionSelect>
          </div>
        </div>
      </section>

      {/* AI & Study Preferences */}
      <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-5">
        <h2 className="font-heading text-sm font-semibold text-foreground">
          Preferências de IA e revisão
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-ai-mode"
              className="block text-xs font-medium text-muted-foreground"
            >
              Modo de contexto inicial
            </label>
            <OptionSelect
              id="settings-ai-mode"
              value={data.settings.defaultContextMode}
              onChange={(e) =>
                updateSettings({
                  defaultContextMode: e.target.value as ContextMode,
                })
              }
              className="h-11 w-full rounded-xl border border-input bg-surface-elevated/60 px-3.5 text-sm text-foreground focus:outline-none sm:h-10"
            >
              <option value="general">Geral</option>
              <option value="page">Esta página</option>
              <option value="notebook">Caderno</option>
              <option value="selected_sources">Fontes selecionadas</option>
            </OptionSelect>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-daily-goal"
              className="block text-xs font-medium text-muted-foreground"
            >
              Meta diária de revisões
            </label>
            <Input
              id="settings-daily-goal"
              type="number"
              min={5}
              max={200}
              value={data.settings.dailyReviewGoal}
              onChange={(e) =>
                updateSettings({
                  dailyReviewGoal: Math.max(5, Number(e.target.value) || 20),
                })
              }
              className="h-11 tabular-nums sm:h-10"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-3 text-xs text-foreground">
          <Switch
            checked={data.settings.confirmAIDrafts}
            onCheckedChange={(checked) =>
              updateSettings({ confirmAIDrafts: checked })
            }
          />
          <span>
            Exigir confirmação manual antes de guardar rascunhos de notas, flashcards ou quizzes gerados por IA
          </span>
        </label>

        {/* Daily AI Request Quota Bar */}
        <div className="rounded-xl bg-surface-elevated/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <Gauge className="h-4 w-4 text-accent-teal" aria-hidden="true" />
              <span>Limite diário de pedidos de IA</span>
            </div>
            <span className="text-xs font-medium tabular-nums text-muted-foreground">
              {aiQuota
                ? `${aiQuota.used} / ${aiQuota.limit} hoje (${aiQuota.remaining} restantes)`
                : 'A carregar utilização...'}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Utilização diária de pedidos de IA"
            aria-valuemin={0}
            aria-valuemax={aiQuota?.limit ?? 60}
            aria-valuenow={aiQuota?.used ?? 0}
            className="h-2.5 w-full overflow-hidden rounded-full bg-surface"
          >
            <div
              className={`h-full transition-all duration-300 ${
                aiQuota?.exceeded
                  ? 'bg-danger'
                  : quotaPercent >= 80
                    ? 'bg-warning'
                    : 'bg-accent-teal'
              }`}
              style={{ width: `${quotaPercent}%` }}
            />
          </div>

          {aiQuota?.exceeded ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Limite diário de pedidos de IA atingido ({aiQuota.used}/{aiQuota.limit}). O limite renova automaticamente no dia seguinte (UTC). Podes continuar a usar cadernos, notas, biblioteca e flashcards normalmente.
              </span>
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              {health && !health.geminiConfigured
                ? 'A chave GEMINI_API_KEY ainda não está configurada nas Secrets do servidor (Settings > Secrets). O assistente permanece inativo até ser configurada.'
                : 'Cada conversa com o assistente, ação de IA no editor ou geração de flashcards/quizzes conta como 1 pedido.'}
            </p>
          )}
        </div>
      </section>

      {/* Export & Data Ownership */}
      <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="font-heading text-sm font-semibold text-foreground">
          Exportar e gerir dados
        </h2>
        <p className="text-xs text-muted-foreground">
          As tuas notas e revisões pertencem-te. Podes exportar tudo a qualquer momento.
        </p>

        <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap">
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full sm:h-10 sm:w-auto"
            onClick={() =>
              triggerDownload(
                exportAllNotesMarkdown(),
                'study-workspace-notas.md',
                'text/markdown;charset=utf-8'
              )
            }
          >
            <FileDown className="h-4 w-4 text-accent-teal" />
            <span>Exportar notas (.md)</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            className="h-11 w-full sm:h-10 sm:w-auto"
            onClick={() =>
              triggerDownload(
                exportAllJson(),
                'study-workspace-backup.json',
                'application/json;charset=utf-8'
              )
            }
          >
            <Download className="h-4 w-4 text-accent-teal" />
            <span>Exportar backup (.json)</span>
          </Button>

          <Button
            type="button"
            variant="destructive"
            className="h-11 w-full sm:h-10 sm:w-auto"
            onClick={() => setConfirmResetOpen(true)}
          >
            <Trash2 className="h-4 w-4" />
            <span>Limpar e repor dados</span>
          </Button>
        </div>

        {confirmResetOpen && (
          <div className="rounded-xl bg-danger/10 p-4 space-y-3">
            <p className="text-xs font-medium text-danger">
              Tens a certeza? Esta ação apaga as tuas alterações locais e repõe o workspace inicial.
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="destructive"
                className="h-10 flex-1 sm:h-9 sm:flex-initial"
                onClick={() => {
                  resetWorkspace();
                  setConfirmResetOpen(false);
                }}
              >
                Confirmar reposição
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-10 flex-1 sm:h-9 sm:flex-initial"
                onClick={() => setConfirmResetOpen(false)}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Privacy & Infrastructure */}
      <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-2 font-heading text-sm font-semibold text-foreground">
          <Shield className="h-4 w-4 text-accent-teal" aria-hidden="true" />
          <span>Privacidade, armazenamento e créditos</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl bg-surface-elevated/70 p-3.5">
            <Database className="h-4 w-4 shrink-0 text-muted-foreground" />
            <div>
              <p className="font-medium text-foreground">Armazenamento</p>
              <p>
                {isSupabaseConfigured()
                  ? 'Supabase Cloud configurado'
                  : 'Modo Local persistente (browser)'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-surface-elevated/70 p-3.5">
            <Shield className="h-4 w-4 shrink-0 text-muted-foreground" />
            <div>
              <p className="font-medium text-foreground">Serviço de IA</p>
              <p>
                {health === null
                  ? 'A verificar configuração do servidor...'
                  : health.geminiConfigured
                    ? `Gemini server-side ativo (${health.aiModel || 'gemini'})`
                    : 'Chave GEMINI_API_KEY não configurada no servidor (Settings > Secrets)'}
              </p>
            </div>
          </div>
        </div>

        <p className="leading-relaxed">
          Conta &amp; Autenticação:{' '}
          <Link href="/login" className="text-accent-teal hover:underline">
            Abrir ecrã de login Supabase
          </Link>
          .
        </p>

        <p className="leading-relaxed">
          Atribuição open source: construído com Next.js, TipTap, TS-FSRS, Lucide Icons, Recharts, Supabase SSR e Shadcn UI. Consulta{' '}
          <code className="font-mono">THIRD_PARTY_NOTICES.md</code> para licenças completas.
        </p>
      </section>
    </div>
  );
}
