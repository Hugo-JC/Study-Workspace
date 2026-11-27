import { NextResponse } from 'next/server';
import { isGeminiConfigured } from '@/lib/ai/gemini';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    geminiConfigured: isGeminiConfigured(),
    supabaseConfigured: isSupabaseConfigured(),
    nodeVersion: process.version,
    timestamp: new Date().toISOString(),
  });
}
