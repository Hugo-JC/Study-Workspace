import { NextRequest, NextResponse } from 'next/server';
import { buildKnowledgeChunks } from '@/lib/documents/chunking';
import { parseDocumentBuffer, validateSourceUpload } from '@/lib/documents/parsers';
import { embedTextsServer } from '@/lib/ai/gemini';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const sourceId = String(formData.get('sourceId') || crypto.randomUUID());
    const workspaceId = String(formData.get('workspaceId') || 'local-workspace');
    const notebookIdRaw = formData.get('notebookId');
    const notebookId = notebookIdRaw ? String(notebookIdRaw) : undefined;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Nenhum ficheiro válido foi enviado.' },
        { status: 400 }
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
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Erro ao processar o documento.';
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
