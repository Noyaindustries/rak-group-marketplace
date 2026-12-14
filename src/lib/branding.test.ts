import { describe, expect, it } from 'vitest';
import { MAIN_BRAND } from '@/data/seed';
import { resolveBrandIdentity, sanitizeBrandLogoUrl } from './branding';

describe('Brand Identity resolution & sanitization', () => {
  it('falls back to MAIN_BRAND defaults when settings are missing', () => {
    const resolved = resolveBrandIdentity(undefined);
    expect(resolved.name).toBe(MAIN_BRAND.name);
    expect(resolved.subtitle).toBe(MAIN_BRAND.subtitle);
    expect(resolved.fullName).toBe(MAIN_BRAND.fullName);
    expect(resolved.logo).toBe(MAIN_BRAND.logo);
    expect(resolved.showName).toBe(true);
    expect(resolved.showLogo).toBe(true);
  });

  it('supports editing brand name, subtitle, and custom logo', () => {
    const resolved = resolveBrandIdentity({
      brandName: 'Maison Lumière',
      brandSubtitle: 'Abidjan',
      brandLogo: '/api/uploads/branding/custom-logo.png',
      showBrandName: true,
      showBrandLogo: true,
    });
    expect(resolved.name).toBe('Maison Lumière');
    expect(resolved.subtitle).toBe('Abidjan');
    expect(resolved.fullName).toBe('Maison Lumière — Abidjan');
    expect(resolved.logo).toBe('/api/uploads/branding/custom-logo.png');
    expect(resolved.showName).toBe(true);
    expect(resolved.showLogo).toBe(true);
  });

  it('respects intentional deletion of [Rak\'ne] (empty string) without falling back', () => {
    const resolved = resolveBrandIdentity({
      brandName: '',
      brandSubtitle: '',
      brandLogo: MAIN_BRAND.logo,
      showBrandName: true,
      showBrandLogo: true,
    });
    expect(resolved.name).toBe('');
    expect(resolved.subtitle).toBe('');
    expect(resolved.fullName).toBe('');
    expect(resolved.showName).toBe(false);
    expect(resolved.showLogo).toBe(true);
  });

  it('respects intentional deletion or hiding of the logo', () => {
    const deletedLogo = resolveBrandIdentity({
      brandName: "Rak'ne",
      brandSubtitle: 'Belle Allure',
      brandLogo: '',
      showBrandName: true,
      showBrandLogo: true,
    });
    expect(deletedLogo.logo).toBe('');
    expect(deletedLogo.showLogo).toBe(false);
    expect(deletedLogo.showName).toBe(true);

    const hiddenLogo = resolveBrandIdentity({
      brandName: "Rak'ne",
      brandSubtitle: 'Belle Allure',
      brandLogo: MAIN_BRAND.logo,
      showBrandName: false,
      showBrandLogo: false,
    });
    expect(hiddenLogo.logo).toBe('');
    expect(hiddenLogo.name).toBe('');
    expect(hiddenLogo.showLogo).toBe(false);
    expect(hiddenLogo.showName).toBe(false);
  });

  it('sanitizes logo URLs and blocks unsafe schemes', () => {
    expect(sanitizeBrandLogoUrl('')).toBe('');
    expect(sanitizeBrandLogoUrl('  /images/logos/rakne-belle-allure.jpg  ')).toBe(
      '/images/logos/rakne-belle-allure.jpg'
    );
    expect(sanitizeBrandLogoUrl('https://cdn.example.com/logo.png')).toBe(
      'https://cdn.example.com/logo.png'
    );
    expect(sanitizeBrandLogoUrl('javascript:alert(1)')).toBe('');
  });
});
