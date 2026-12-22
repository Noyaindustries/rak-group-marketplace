'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { resolvePublicPageContent } from '@/lib/public-page';
import type { BrandId, Product, PublicPageContent } from '@/lib/types';
import { useMarketplace } from './MarketplaceContext';
import { ProductCard } from './ProductCard';

type ShowcaseTab = 'all' | BrandId | 'special';

export function HomeInteractiveShowcase({
  products,
  publicPage,
}: {
  products: Product[];
  publicPage?: PublicPageContent;
}) {
  const { brands, storeSettings } = useMarketplace();
  const pageContent = publicPage ?? resolvePublicPageContent(storeSettings);
  const [tab, setTab] = useState<ShowcaseTab>('all');

  const activeProducts = useMemo(
    () => products.filter((p) => p.active !== false),
    [products]
  );

  const counts = useMemo(() => {
    const byBrand: Record<string, number> = {};
    for (const p of activeProducts) {
      byBrand[p.brand] = (byBrand[p.brand] ?? 0) + 1;
    }
    const special = activeProducts.filter(
      (p) =>
        p.cat === 'Coffrets' ||
        p.cat === 'Coffrets bio' ||
        p.cat === 'Séries limitées' ||
        p.cat === 'Packs découverte'
    ).length;
    return {
      all: activeProducts.length,
      byBrand,
      special,
    };
  }, [activeProducts]);

  const visible = useMemo(() => {
    if (tab === 'all') {
      return activeProducts.slice(0, 12);
    }
    if (tab === 'special') {
      return activeProducts.filter(
        (p) =>
          p.cat === 'Coffrets' ||
          p.cat === 'Coffrets bio' ||
          p.cat === 'Séries limitées' ||
          p.cat === 'Packs découverte'
      );
    }
    return activeProducts.filter((p) => p.brand === tab);
  }, [activeProducts, tab]);

  const tabs: Array<{ id: ShowcaseTab; label: string; count: number; dot?: string }> = [
    { id: 'all', label: 'Toute la Maison', count: counts.all },
    ...brands.map((b) => ({
      id: b.id,
      label: b.name,
      count: counts.byBrand[b.id] ?? 0,
      dot: b.color,
    })),
    { id: 'special', label: 'Coffrets & Séries limitées', count: counts.special },
  ];

  return (
    <section className="home-section-slot">
      <div className="container">
        <div className="home-section-frame">
          <div className="section-head">
            <div>
              <h2>
                {pageContent.showcaseTitle}
                {pageContent.showcaseTitleAccent ? (
                  <>
                    {' '}
                    <em>{pageContent.showcaseTitleAccent}</em>
                  </>
                ) : null}
              </h2>
            </div>
            <Link className="link" href="/recherche">
              Explorer tout le catalogue ({activeProducts.length}) →
            </Link>
          </div>

          <div className="showcase-tabs" role="tablist" aria-label="Filtrer par univers">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`showcase-tab ${tab === t.id ? 'active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                {t.dot && <i className="ux-dot" style={{ background: t.dot }} />}
                <span>{t.label}</span>
                <small>({t.count})</small>
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="empty">Aucune création disponible dans cette sélection pour le moment.</div>
          ) : (
            <div className="grid four">
              {visible.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
