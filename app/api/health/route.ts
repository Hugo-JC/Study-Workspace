import { NextRequest, NextResponse } from 'next/server';
import {
  DEFAULT_TEXT_MODEL,
  getClientQuotaKey,
  getDailyQuotaStatus,
  isGeminiConfigured,
} from '@/lib/ai/gemini';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export async function GET(req: NextRequest) {
  const clientKey = getClientQuotaKey(req.headers);
  return NextResponse.json({
    status: 'ok',
    geminiConfigured: isGeminiConfigured(),
    aiModel: DEFAULT_TEXT_MODEL,
    aiQuota: getDailyQuotaStatus(clientKey),
    supabaseConfigured: isSupabaseConfigured(),
    nodeVersion: process.version,
    timestamp: new Date().toISOString(),
  });
}
