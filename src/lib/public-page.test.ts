import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PUBLIC_PAGE_CONTENT,
  resolvePublicPageContent,
  sanitizePublicImageUrl,
  sanitizePublicPageContent,
} from './public-page';

describe('Public Page CMS Content & Sanitizer', () => {
  it('resolves complete defaults when settings.publicPage is absent', () => {
    const resolved = resolvePublicPageContent(undefined);
    expect(resolved.heroTitle).toBe(DEFAULT_PUBLIC_PAGE_CONTENT.heroTitle);
    expect(resolved.promises).toHaveLength(4);
    expect(resolved.bentoCards).toHaveLength(4);
    expect(resolved.lookBannerImages).toEqual(['', '', '']);
    expect(resolved.faqs).toHaveLength(5);
  });

  it('overrides texts, images, and FAQs while blocking unsafe image URLs', () => {
    expect(sanitizePublicImageUrl('javascript:alert(1)', '/fallback.png')).toBe('/fallback.png');
    expect(sanitizePublicImageUrl('data:text/html,<b>x</b>', '')).toBe('');
    expect(
      sanitizePublicImageUrl('https://pxwkoj0qecy30tzw.public.blob.vercel-storage.com/hero.webp')
    ).toBe('https://pxwkoj0qecy30tzw.public.blob.vercel-storage.com/hero.webp');
    expect(sanitizePublicImageUrl('/api/uploads/branding/custom.jpg')).toBe(
      '/api/uploads/branding/custom.jpg'
    );

    const sanitized = sanitizePublicPageContent({
      heroBgImage: 'https://cdn.example.com/hero.jpg',
      heroTitle: 'Nouvelle Collection',
      heroTitleAccent: '2026',
      promises: [
        { image: '/api/uploads/branding/p1.png', title: 'Livraison Express', description: 'En 24 h' },
        { image: 'javascript:bad', title: 'Panier Unique', description: 'Multi-marques' },
      ],
      faqs: [
        { q: 'Livrez-vous à Abidjan ?', a: 'Oui, sous 24 h.' },
        { q: '   ', a: 'ignored' },
      ],
      footerTagline: 'Maison officielle Rak’ne à Abidjan.',
    });

    expect(sanitized.heroBgImage).toBe('https://cdn.example.com/hero.jpg');
    expect(sanitized.heroTitle).toBe('Nouvelle Collection');
    expect(sanitized.heroTitleAccent).toBe('2026');
    expect(sanitized.promises[0].image).toBe('/api/uploads/branding/p1.png');
    expect(sanitized.promises[0].title).toBe('Livraison Express');
    expect(sanitized.promises[1].image).toBe(DEFAULT_PUBLIC_PAGE_CONTENT.promises[1].image);
    expect(sanitized.faqs).toEqual([{ q: 'Livrez-vous à Abidjan ?', a: 'Oui, sous 24 h.' }]);
    expect(sanitized.footerTagline).toBe('Maison officielle Rak’ne à Abidjan.');
  });
});
