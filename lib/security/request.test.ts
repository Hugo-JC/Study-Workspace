import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  readJsonWithLimit,
  safeRedirectPath,
  sanitizeHref,
  verifySameOrigin,
} from './request';

describe('safeRedirectPath', () => {
  it('allows relative internal paths with query and hash', () => {
    assert.equal(safeRedirectPath('/notebooks/123?tab=pages#top'), '/notebooks/123?tab=pages#top');
  });

  it('rejects protocol-relative and external redirects', () => {
    assert.equal(safeRedirectPath('//evil.example/phish'), '/home');
    assert.equal(safeRedirectPath('https://evil.example/phish'), '/home');
    assert.equal(safeRedirectPath('/\\evil.example'), '/home');
    assert.equal(safeRedirectPath(null), '/home');
  });
});

describe('sanitizeHref', () => {
  it('allows safe http, https, mailto, relative, and anchor URLs', () => {
    assert.equal(sanitizeHref('https://example.com/docs'), 'https://example.com/docs');
    assert.equal(sanitizeHref('mailto:study@example.com'), 'mailto:study@example.com');
    assert.equal(sanitizeHref('/notebooks'), '/notebooks');
    assert.equal(sanitizeHref('#section-1'), '#section-1');
  });

  it('blocks javascript, data, and vbscript schemes', () => {
    assert.equal(sanitizeHref('javascript:alert(1)'), null);
    assert.equal(sanitizeHref('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(sanitizeHref('vbscript:msgbox(1)'), null);
  });
});

describe('verifySameOrigin', () => {
  it('permits matching x-forwarded-host origin behind reverse proxy', () => {
    const req = new Request('http://localhost:3000/api/ai/chat', {
      method: 'POST',
      headers: {
        origin: 'https://ais-dev-preview.run.app',
        'x-forwarded-host': 'ais-dev-preview.run.app',
      },
    });
    assert.equal(verifySameOrigin(req), null);
  });

  it('blocks mismatched cross-origin requests with 403', async () => {
    const req = new Request('http://localhost:3000/api/ai/chat', {
      method: 'POST',
      headers: {
        origin: 'https://attacker.example',
        host: 'localhost:3000',
      },
    });
    const res = verifySameOrigin(req);
    assert.ok(res);
    assert.equal(res.status, 403);
  });
});

describe('readJsonWithLimit', () => {
  it('rejects payloads above byte cap with 413', async () => {
    const req = new Request('http://localhost:3000/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ data: 'x'.repeat(200) }),
    });
    const parsed = await readJsonWithLimit(req, 64);
    assert.equal(parsed.ok, false);
    if (!parsed.ok) {
      assert.equal(parsed.response.status, 413);
    }
  });
});
