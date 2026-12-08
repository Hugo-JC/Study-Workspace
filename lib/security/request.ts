import { NextResponse } from 'next/server';

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export function safeRedirectPath(
  rawNext: string | null | undefined,
  fallback = '/home'
): string {
  if (!rawNext || typeof rawNext !== 'string') return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function sanitizeHref(rawHref: string | null | undefined): string | null {
  if (!rawHref || typeof rawHref !== 'string') return null;
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('#')) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;

  try {
    const parsed = new URL(trimmed);
    if (!SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function verifySameOrigin(req: Request): NextResponse | null {
  const originHeader = req.headers.get('origin');
  if (!originHeader) {
    return null;
  }

  let originHost: string;
  try {
    originHost = new URL(originHeader).host.toLowerCase();
  } catch {
    return NextResponse.json(
      { error: 'Origem do pedido inválida.' },
      { status: 403 }
    );
  }

  const allowedHosts = new Set<string>();
  const forwardedHost = req.headers.get('x-forwarded-host');
  if (forwardedHost) {
    for (const part of forwardedHost.split(',')) {
      const cleaned = part.trim().toLowerCase();
      if (cleaned) allowedHosts.add(cleaned);
    }
  }
  const hostHeader = req.headers.get('host');
  if (hostHeader) {
    allowedHosts.add(hostHeader.trim().toLowerCase());
  }
  try {
    allowedHosts.add(new URL(req.url).host.toLowerCase());
  } catch {
    // ignore invalid req.url
  }

  if (allowedHosts.size > 0 && !allowedHosts.has(originHost)) {
    return NextResponse.json(
      { error: 'Pedido bloqueado por política de mesma origem.' },
      { status: 403 }
    );
  }

  return null;
}

export async function readJsonWithLimit(
  req: Request,
  maxBytes: number
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse }
> {
  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'O pedido excede o tamanho máximo permitido.' },
          { status: 413 }
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Não foi possível ler o corpo do pedido.' },
        { status: 400 }
      ),
    };
  }

  if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'O pedido excede o tamanho máximo permitido.' },
        { status: 413 }
      ),
    };
  }

  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Formato JSON inválido.' },
        { status: 400 }
      ),
    };
  }
}
