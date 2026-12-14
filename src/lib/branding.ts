import { MAIN_BRAND } from '@/data/seed';
import type { BrandIdentity, StoreSettings } from './types';

/**
 * Resolves live brand identity from StoreSettings while respecting
 * intentional admin deletions (empty string "" or showBrand*: false).
 */
export function resolveBrandIdentity(
  settings?: Partial<StoreSettings> | null
): BrandIdentity {
  const name =
    typeof settings?.brandName === 'string'
      ? settings.brandName.trim()
      : MAIN_BRAND.name;
  const subtitle =
    typeof settings?.brandSubtitle === 'string'
      ? settings.brandSubtitle.trim()
      : MAIN_BRAND.subtitle;
  const logo =
    typeof settings?.brandLogo === 'string'
      ? settings.brandLogo.trim()
      : MAIN_BRAND.logo;

  const allowName =
    typeof settings?.showBrandName === 'boolean' ? settings.showBrandName : true;
  const allowLogo =
    typeof settings?.showBrandLogo === 'boolean' ? settings.showBrandLogo : true;

  const showName = allowName && Boolean(name || subtitle);
  const showLogo = allowLogo && Boolean(logo);

  const visibleName = showName ? name : '';
  const visibleSubtitle = showName ? subtitle : '';
  const fullName = [visibleName, visibleSubtitle].filter(Boolean).join(' — ');

  return {
    name: visibleName,
    subtitle: visibleSubtitle,
    fullName,
    logo: showLogo ? logo : '',
    showName,
    showLogo,
  };
}

/**
 * Validates that a logo URL is either empty (deleted) or uses a safe path/protocol.
 */
export function sanitizeBrandLogoUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  return '';
}
