import { NextResponse } from 'next/server';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ db });
}
