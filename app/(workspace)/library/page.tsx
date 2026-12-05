'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  FolderOpen,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { FormattedDate } from '@/components/shared/FormattedDate';
import { SourceStatusLabel } from '@/components/shared/StatusHelpers';
import { Button } from '@/components/ui/button';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { SourceProcessingStatus, SourceType } from '@/types/workspace';
import { OptionSelect } from '@/components/ui/option-select';

export default function LibraryPage() {
  const data = useWorkspaceStore((s) => s.data);
  const addProcessedSource = useWorkspaceStore((s) => s.addProcessedSource);
  const addFailedSource = useWorkspaceStore((s) => s.addFailedSource);
  const deleteSource = useWorkspaceStore((s) => s.deleteSource);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [targetNotebookId, setTargetNotebookId] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<'all' | SourceType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | SourceProcessingStatus>('all');
  const [notebookFilter, setNotebookFilter] = useState<string>('all');

  const filteredSources = useMemo(() => {
    return data.sources
      .filter((s) => typeFilter === 'all' || s.source_type === typeFilter)
      .filter((s) => statusFilter === 'all' || s.processing_status === statusFilter)
      .filter(
        (s) =>
          notebookFilter === 'all' || s.notebook_ids.includes(notebookFilter)
      )
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
  }, [data.sources, typeFilter, statusFilter, notebookFilter]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setUploading(true);

    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('workspaceId', data.workspace.id);
        if (targetNotebookId) {
          formData.append('notebookId', targetNotebookId);
        }

        const res = await fetch('/api/sources/process', {
          method: 'POST',
          body: formData,
        });
        const json = await res.json();

        if (!res.ok) {
          const ext = file.name.split('.').pop()?.toLowerCase();
          const sourceType: SourceType =
            ext === 'pdf' || ext === 'md' || ext === 'txt' ? ext : 'txt';
          addFailedSource({
            title: file.name,
            sourceType,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            status: json.unsupported ? 'unsupported' : 'failed',
            error: json.error || 'Falha no processamento.',
          });
          setUploadError(json.error || 'Falha no processamento do ficheiro.');
        } else {
          addProcessedSource({
            id: json.sourceId,
            title: json.safeName || file.name,
            sourceType: json.sourceType,
            mimeType: json.mimeType,
            sizeBytes: json.sizeBytes,
            extractedText: json.extractedText,
            pageCount: json.pageCount,
            chunks: json.chunks || [],
            notebookIds: targetNotebookId ? [targetNotebookId] : [],
          });
        }
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Erro ao enviar ficheiro.'
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Biblioteca
          </h1>
          <p className="text-sm text-muted-foreground">
            Importa PDFs textuais, TXT e Markdown para consulta nos teus cadernos.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="self-start"
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          <span>Adicionar fonte</span>
        </Button>
      </div>

      {/* Drag and drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`surface-card rounded-2xl border border-dashed p-6 transition-colors ${
          dragging
            ? 'border-accent-teal bg-accent/20'
            : 'border-border'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
          onChange={(e) => void handleFiles(e.target.files)}
          className="hidden"
          aria-label="Selecionar ficheiros para importar"
        />

        <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-elevated">
              <Upload className="h-4 w-4 text-accent-teal" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">
                Seleciona ou arrasta documentos para importar
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                PDF textual, TXT e Markdown · Máximo 15 MB por ficheiro
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <OptionSelect
              value={targetNotebookId}
              onChange={(e) => setTargetNotebookId(e.target.value)}
              aria-label="Associar ao caderno ao importar"
              className="h-11 sm:h-10 rounded-xl border border-input bg-surface-elevated/60 px-3 text-xs text-foreground focus:outline-none"
            >
              <option value="">Sem caderno associado</option>
              {data.notebooks.map((nb) => (
                <option key={nb.id} value={nb.id}>
                  Ligar a: {nb.title}
                </option>
              ))}
            </OptionSelect>
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="h-11 sm:h-10"
            >
              Escolher ficheiro
            </Button>
          </div>
        </div>

        {uploadError && (
          <p className="mt-3 text-xs font-medium text-danger" role="alert">
            {uploadError}
          </p>
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
        <OptionSelect
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | SourceType)}
          aria-label="Filtrar por tipo"
          className="h-10 sm:h-9 rounded-xl border border-input bg-surface px-3 text-xs text-foreground focus:outline-none"
        >
          <option value="all">Todos os formatos</option>
          <option value="pdf">PDF</option>
          <option value="md">Markdown</option>
          <option value="txt">TXT</option>
        </OptionSelect>

        <OptionSelect
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | SourceProcessingStatus)
          }
          aria-label="Filtrar por estado"
          className="h-10 sm:h-9 rounded-xl border border-input bg-surface px-3 text-xs text-foreground focus:outline-none"
        >
          <option value="all">Todos os estados</option>
          <option value="ready">Pronto</option>
          <option value="failed">Falhou</option>
          <option value="unsupported">Não suportado</option>
        </OptionSelect>

        <OptionSelect
          value={notebookFilter}
          onChange={(e) => setNotebookFilter(e.target.value)}
          aria-label="Filtrar por caderno"
          className="col-span-2 h-10 sm:col-span-1 sm:h-9 rounded-xl border border-input bg-surface px-3 text-xs text-foreground focus:outline-none"
        >
          <option value="all">Todos os cadernos</option>
          {data.notebooks.map((nb) => (
            <option key={nb.id} value={nb.id}>
              {nb.title}
            </option>
          ))}
        </OptionSelect>
      </div>

      {/* Sources list */}
      {filteredSources.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 sm:p-12 text-center space-y-2.5">
          <FolderOpen
            className="mx-auto h-6 w-6 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-foreground">
            Nenhuma fonte encontrada
          </p>
          <p className="text-xs text-muted-foreground">
            Importa um documento para o indexar e consultar nos teus cadernos.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Touch Cards */}
          <div className="space-y-2.5 md:hidden">
            {filteredSources.map((src) => {
              const nbNames = src.notebook_ids
                .map((id) => data.notebooks.find((n) => n.id === id)?.title)
                .filter(Boolean);
              return (
                <div
                  key={src.id}
                  className="surface-card flex items-start justify-between gap-3 rounded-2xl p-4"
                >
                  <Link
                    href={`/library/${src.id}`}
                    className="flex min-w-0 flex-1 items-start gap-3"
                  >
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-elevated">
                      <FileText
                        className="h-4 w-4 text-accent-teal"
                        aria-hidden="true"
                      />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {src.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                        <span className="font-mono uppercase">{src.source_type}</span>
                        <span aria-hidden="true">·</span>
                        <SourceStatusLabel status={src.processing_status} />
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatBytes(src.size_bytes)}</span>
                      </div>
                      {nbNames.length > 0 && (
                        <p className="truncate text-[11px] text-muted-foreground">
                          {nbNames.join(', ')}
                        </p>
                      )}
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => deleteSource(src.id)}
                    aria-label={`Remover fonte ${src.title}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-surface-hover hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="surface-card hidden overflow-hidden rounded-2xl md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border/70 bg-surface-elevated/60 text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Nome</th>
                    <th className="px-4 py-3.5 font-medium">Formato</th>
                    <th className="px-4 py-3.5 font-medium">Cadernos</th>
                    <th className="px-4 py-3.5 font-medium">Estado</th>
                    <th className="px-4 py-3.5 font-medium">Tamanho</th>
                    <th className="px-4 py-3.5 font-medium">Data</th>
                    <th className="px-5 py-3.5 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredSources.map((src) => {
                    const nbNames = src.notebook_ids
                      .map((id) => data.notebooks.find((n) => n.id === id)?.title)
                      .filter(Boolean);
                    return (
                      <tr
                        key={src.id}
                        className="transition-colors hover:bg-surface-elevated/50"
                      >
                        <td className="px-5 py-3.5">
                          <Link
                            href={`/library/${src.id}`}
                            className="inline-flex items-center gap-2.5 font-medium text-foreground hover:text-accent-teal"
                          >
                            <FileText
                              className="h-4 w-4 shrink-0 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <span className="max-w-[240px] truncate">{src.title}</span>
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 font-mono uppercase text-muted-foreground">
                          {src.source_type}
                        </td>
                        <td className="px-4 py-3.5 text-muted-foreground">
                          {nbNames.length > 0 ? nbNames.join(', ') : '—'}
                        </td>
                        <td className="px-4 py-3.5">
                          <SourceStatusLabel status={src.processing_status} />
                        </td>
                        <td className="px-4 py-3.5 tabular-nums text-muted-foreground">
                          {formatBytes(src.size_bytes)}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums text-muted-foreground">
                          <FormattedDate date={src.created_at} pattern="d MMM yyyy" />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => deleteSource(src.id)}
                            aria-label={`Remover fonte ${src.title}`}
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
