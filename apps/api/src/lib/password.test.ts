import { describe, expect, it } from 'vitest';
import { hashPassword, normalizeEmail, validPassword, verifyPassword } from './password';

describe('adgangskoder', () => {
  it('godkender den rigtige og afviser en forkert', async () => {
    const stored = await hashPassword('hemmelig-kode', undefined, 1000);
    expect(await verifyPassword('hemmelig-kode', stored)).toBe(true);
    expect(await verifyPassword('forkert-kode', stored)).toBe(false);
  });

  it('bruger nyt salt hver gang', async () => {
    const a = await hashPassword('samme-kode', undefined, 1000);
    const b = await hashPassword('samme-kode', undefined, 1000);
    expect(a.hash).not.toBe(b.hash);
  });

  it('normaliserer e-mail og kræver mindst 8 tegn', () => {
    expect(normalizeEmail('  Martin@Example.DK ')).toBe('martin@example.dk');
    expect(normalizeEmail('ikke-en-mail')).toBeNull();
    expect(validPassword('kort')).toBe(false);
    expect(validPassword('langtnok')).toBe(true);
  });
});
