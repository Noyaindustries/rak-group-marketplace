import { describe, expect, it } from 'vitest';
import { INITIAL_DB } from '@/data/seed';
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './auth';

describe('Rak Group Auth Security', () => {
  it('hashes passwords with unique scrypt salts and verifies accurately', () => {
    const h1 = hashPassword('MonSuperMotDePasse99!');
    const h2 = hashPassword('MonSuperMotDePasse99!');
    expect(h1).not.toBe(h2);
    expect(verifyPassword('MonSuperMotDePasse99!', h1)).toBe(true);
    expect(verifyPassword('MauvaisMotDePasse', h1)).toBe(false);
    expect(verifyPassword('MonSuperMotDePasse99!', 'invalid-hash')).toBe(false);
  });

  it('signs and verifies HMAC session tokens and rejects tampered or expired tokens', () => {
    const token = signSessionToken(
      {
        id: 'usr-1',
        email: 'mireille@example.com',
        fullName: 'Mireille Kouassi',
        role: 'customer',
      },
      3600
    );
    const verified = verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.uid).toBe('usr-1');
    expect(verified?.email).toBe('mireille@example.com');

    // Tampered token
    const tampered = `${token.slice(0, -4)}AAAA`;
    expect(verifySessionToken(tampered)).toBeNull();

    // Expired token
    const expired = signSessionToken(
      {
        id: 'usr-1',
        email: 'mireille@example.com',
        fullName: 'Mireille Kouassi',
        role: 'customer',
      },
      -10
    );
    expect(verifySessionToken(expired)).toBeNull();
  });

  it('includes the seeded admin@rakne.com super-admin account with valid scrypt credentials', () => {
    const admin = INITIAL_DB.authUsers.find((u) => u.email === 'admin@rakne.com');
    expect(admin).toBeDefined();
    expect(admin?.role).toBe('admin');
    expect(verifyPassword('AdminRakne2026!', admin!.passwordHash)).toBe(true);
    expect(verifyPassword('WrongPassword', admin!.passwordHash)).toBe(false);
  });
});
