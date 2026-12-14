import { NextRequest, NextResponse } from 'next/server';

const SESSION_COOKIE_NAME = 'rak_session';
const DEFAULT_DEV_SECRET = 'rak-group-dev-session-secret-2026-abidjan-dakar-paris';

function getAuthSecret(): string {
  return (process.env.AUTH_SECRET && process.env.AUTH_SECRET.trim()) || DEFAULT_DEV_SECRET;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function isValidAdminToken(token: string | undefined): Promise<boolean> {
  if (!token || !token.includes('.')) return false;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return false;

  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      enc.encode(getAuthSecret()),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const expectedBytes = new Uint8Array(
      await crypto.subtle.sign('HMAC', key, enc.encode(encoded))
    );
    const expectedSig = bytesToBase64Url(expectedBytes);
    if (expectedSig.length !== sig.length) return false;
    let diff = 0;
    for (let i = 0; i < expectedSig.length; i += 1) {
      diff |= expectedSig.charCodeAt(i) ^ sig.charCodeAt(i);
    }
    if (diff !== 0) return false;

    const payload = JSON.parse(base64UrlToUtf8(encoded)) as {
      uid?: string;
      role?: string;
      exp?: number;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    return Boolean(
      payload &&
        payload.uid &&
        payload.role === 'admin' &&
        typeof payload.exp === 'number' &&
        payload.exp >= nowSec
    );
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const ok = await isValidAdminToken(token);
  if (!ok) {
    const url = new URL('/connexion', request.url);
    url.searchParams.set('next', request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
