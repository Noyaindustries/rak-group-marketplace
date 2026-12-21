'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { BrandId, Product } from '@/lib/types';
import { useMarketplace } from './MarketplaceContext';
import { ProductCard } from './ProductCard';

type ShowcaseTab = 'all' | BrandId | 'special';

const INITIAL_SEED_IDS = new Set([
  'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  's1', 's2', 's3', 's4', 's5', 's6',
  'p1', 'p2', 'p3', 'p4',
]);

const SIGNATURE_IDS = ['h1', 'e1', 's1', 'p1', 'e5', 'h3', 's5', 'p4'];

export function HomeInteractiveShowcase({ products }: { products: Product[] }) {
  const { brands } = useMarketplace();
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
    let list: Product[];
    if (tab === 'all') {
      const added = activeProducts.filter((p) => !INITIAL_SEED_IDS.has(p.id));
      const byId = new Map(activeProducts.map((p) => [p.id, p]));
      const seen = new Set<string>();
      list = [];

      for (const p of added) {
        if (!seen.has(p.id)) {
          list.push(p);
          seen.add(p.id);
        }
      }

      const maxCount = Math.max(8, added.length + 4);
      for (const id of SIGNATURE_IDS) {
        if (list.length >= maxCount) break;
        const p = byId.get(id);
        if (p && !seen.has(p.id)) {
          list.push(p);
          seen.add(p.id);
        }
      }

      // Ensure at least one active product per newly added custom brand is showcased
      for (const b of brands) {
        if (!list.some((p) => p.brand === b.id)) {
          const firstCustom = activeProducts.find((p) => p.brand === b.id);
          if (firstCustom && !seen.has(firstCustom.id)) {
            list.push(firstCustom);
            seen.add(firstCustom.id);
          }
        }
      }
    } else if (tab === 'special') {
      list = activeProducts.filter(
        (p) =>
          p.cat === 'Coffrets' ||
          p.cat === 'Coffrets bio' ||
          p.cat === 'Séries limitées' ||
          p.cat === 'Packs découverte'
      );
    } else {
      list = activeProducts.filter((p) => p.brand === tab);
    }
    return list;
  }, [activeProducts, tab, brands]);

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
                Best-sellers &amp; <em>coups de cœur</em>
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

          <div className="grid four">
            {visible.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
