import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { buildKnowledgeChunks } from '@/lib/documents/chunking';
import { parseDocumentBuffer, validateSourceUpload } from '@/lib/documents/parsers';
import { embedTextsServer } from '@/lib/ai/gemini';
import { verifySameOrigin } from '@/lib/security/request';
import { MAX_SOURCE_FILE_BYTES } from '@/lib/validation/schemas';

export const runtime = 'nodejs';

const formMetaSchema = z.object({
  sourceId: z.string().trim().min(1).max(160),
  workspaceId: z.string().trim().min(1).max(160),
  notebookId: z.string().trim().min(1).max(160).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const originErr = verifySameOrigin(req);
    if (originErr) return originErr;

    const formData = await req.formData();
    const file = formData.get('file');
    const rawMeta = {
      sourceId: String(formData.get('sourceId') || crypto.randomUUID()),
      workspaceId: String(formData.get('workspaceId') || 'local-workspace'),
      notebookId: formData.get('notebookId') ? String(formData.get('notebookId')) : undefined,
    };

    const metaParsed = formMetaSchema.safeParse(rawMeta);
    if (!metaParsed.success) {
      return NextResponse.json(
        { error: 'Metadados da fonte inválidos.' },
        { status: 400 }
      );
    }

    const { sourceId, workspaceId, notebookId } = metaParsed.data;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Nenhum ficheiro válido foi enviado.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_SOURCE_FILE_BYTES) {
      return NextResponse.json(
        { error: 'O ficheiro excede o tamanho máximo permitido.' },
        { status: 413 }
      );
    }

    const validation = validateSourceUpload({
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    });

    if (!validation.ok) {
      return NextResponse.json(
        {
          error: validation.error,
          unsupported: Boolean(validation.unsupported),
        },
        { status: validation.unsupported ? 415 : 400 }
      );
    }

    const buffer = await file.arrayBuffer();
    const parsed = await parseDocumentBuffer({
      buffer,
      fileName: validation.safeName,
      mimeType: file.type,
    });

    const title = validation.safeName.replace(/\.[^.]+$/, '');
    const chunks = buildKnowledgeChunks({
      workspaceId,
      originType: 'source',
      originId: sourceId,
      title,
      text: parsed.text,
      pages: parsed.pages,
      notebookId,
    });

    // Generate embeddings in batches (max 24 chunks inline for predictable latency)
    const chunksToEmbed = chunks.slice(0, 24);
    const embeddings = await embedTextsServer(chunksToEmbed.map((c) => c.content));
    let embeddingsGenerated = 0;

    chunksToEmbed.forEach((chunk, index) => {
      if (embeddings[index]) {
        chunk.embedding = embeddings[index];
        embeddingsGenerated += 1;
      }
    });

    return NextResponse.json({
      ok: true,
      sourceId,
      title,
      safeName: validation.safeName,
      sourceType: parsed.sourceType,
      mimeType: file.type || (parsed.sourceType === 'pdf' ? 'application/pdf' : 'text/plain'),
      sizeBytes: file.size,
      extractedText: parsed.text,
      pageCount: parsed.pageCount,
      chunks,
      embeddingsGenerated,
    });
  } catch {
    return NextResponse.json(
      { error: 'Não foi possível processar o documento enviado.' },
      { status: 422 }
    );
  }
}
