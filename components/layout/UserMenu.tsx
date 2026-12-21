'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronsUpDown, Lock, LogIn, LogOut, Monitor, Moon, Settings, Sun, UserPlus, Users } from 'lucide-react';
import { useSWRConfig } from 'swr';
import { toast } from 'sonner';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { UserAvatar } from '@/components/projects/UserAvatar';
import { accountKey, useIdentity, vaultAuthRequest } from '@/hooks/use-account';
import { sharedProjectsKey } from '@/lib/projects/client';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { ThemePreference } from '@/types/workspace';

export function UserMenu({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const { account, name, email, isLoading } = useIdentity();
  const theme = useWorkspaceStore((s) => s.data.settings.theme);
  const setTheme = useWorkspaceStore((s) => s.setTheme);
  const exitGuestMode = useUIStore((s) => s.exitGuestMode);
  const unlockedNotebookIds = useUIStore((s) => s.unlockedNotebookIds);
  const lockAllNotebooks = useUIStore((s) => s.lockAllNotebooks);

  async function signOut() {
    exitGuestMode();
    await vaultAuthRequest({ action: 'logout' });
    await mutate(accountKey, { user: null, workspace: null }, { revalidate: false });
    await mutate(sharedProjectsKey, undefined, { revalidate: false });
    toast('Sessão terminada');
    onNavigate?.();
    router.push('/login');
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Menu do perfil"
        className={cn(
          'flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left outline-none transition-colors hover:bg-sidebar-accent/70 focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-sidebar-accent',
          collapsed && 'justify-center px-0',
        )}
      >
        {isLoading ? <span className="size-8 shrink-0 animate-pulse rounded-full bg-sidebar-accent" /> : <UserAvatar name={name} seed={email || name} size="md" className="ring-0" />}
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1">
              {isLoading ? (
                <>
                  <span className="block h-3 w-20 animate-pulse rounded bg-sidebar-accent" />
                  <span className="mt-1.5 block h-2.5 w-28 animate-pulse rounded bg-sidebar-accent" />
                </>
              ) : (
                <>
                  <span className="block truncate text-[13px] font-semibold text-foreground">{name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{email || 'Modo visitante'}</span>
                </>
              )}
            </span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent side={collapsed ? 'right' : 'top'} align={collapsed ? 'end' : 'start'} className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-2.5 normal-case tracking-normal">
            <UserAvatar name={name} seed={email || name} size="md" className="ring-0" />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-foreground">{name}</span>
              <span className="block truncate text-[11px] font-normal text-muted-foreground">{email || 'Visitante (modo local)'}</span>
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem render={<Link href="/settings" onClick={onNavigate} />}><Settings /> Definições</DropdownMenuItem>
          <DropdownMenuItem render={<Link href="/projects" onClick={onNavigate} />}><Users /> Projetos partilhados</DropdownMenuItem>
          {unlockedNotebookIds.length > 0 && (
            <DropdownMenuItem
              onClick={() => {
                lockAllNotebooks();
                toast('Todos os cadernos protegidos foram trancados.');
              }}
            >
              <Lock /> Voltar a trancar cadernos
            </DropdownMenuItem>
          )}
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{theme === 'dark' ? <Moon /> : theme === 'light' ? <Sun /> : <Monitor />} Tema</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-40">
              <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as ThemePreference)}>
                <DropdownMenuRadioItem value="light"><Sun /> Claro</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="dark"><Moon /> Escuro</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="system"><Monitor /> Sistema</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {account ? (
          <DropdownMenuItem onClick={signOut}><LogOut /> Terminar sessão</DropdownMenuItem>
        ) : (
          <DropdownMenuGroup>
            <DropdownMenuItem render={<Link href="/login" onClick={onNavigate} />}><LogIn /> Entrar com perfil</DropdownMenuItem>
            <DropdownMenuItem render={<Link href="/register" onClick={onNavigate} />}><UserPlus /> Criar perfil</DropdownMenuItem>
          </DropdownMenuGroup>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
