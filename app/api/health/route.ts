import { NextRequest, NextResponse } from 'next/server';
import {
  DEFAULT_TEXT_MODEL,
  getClientQuotaKey,
  getDailyQuotaStatus,
  isGeminiConfigured,
} from '@/lib/ai/gemini';

export async function GET(req: NextRequest) {
  const clientKey = getClientQuotaKey(req.headers);
  return NextResponse.json({
    status: 'ok',
    geminiConfigured: isGeminiConfigured(),
    aiModel: DEFAULT_TEXT_MODEL,
    aiQuota: getDailyQuotaStatus(clientKey),
    vaultEnabled: true,
    nodeVersion: process.version,
    timestamp: new Date().toISOString(),
  });
}
