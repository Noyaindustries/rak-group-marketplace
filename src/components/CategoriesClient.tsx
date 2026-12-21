'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FolderOpen, Search, Sparkles } from 'lucide-react';
import { getBrandOrFallback } from '@/lib/brands';
import { useMarketplace } from '@/components/MarketplaceContext';
import { formatFcfa, priceFrom } from '@/lib/pricing';
import type { BrandId, Category, Product } from '@/lib/types';

export function CategoriesClient({
  categories,
  products,
}: {
  categories: Category[];
  products: Product[];
}) {
  const { branding, brands, brandMap } = useMarketplace();
  const [brandFilter, setBrandFilter] = useState<'all' | BrandId>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories.filter((c) => {
      if (!c.active) return false;
      if (brandFilter !== 'all' && c.brand !== brandFilter) return false;
      if (q && !`${c.name} ${c.description} ${getBrandOrFallback(c.brand, brandMap).name}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [categories, brandFilter, query, brandMap]);

  return (
    <div className="container" style={{ paddingBottom: 84 }}>
      <div className="page-title">
        <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <FolderOpen size={12} color="#B08D57" /> Collections &amp; Catégories
        </div>
        <h1>
          {branding.showName && branding.name
            ? `Toutes les catégories ${branding.name}`
            : 'Toutes nos catégories'}
        </h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 640 }}>
          Explorez nos quatre maisons par catégorie : eaux de parfum, perruques 100 % Remy,
          sandales artisanales, séries limitées et épices 100 % bio.
        </p>
      </div>

      <div className="cat-toolbar">
        <div className="showcase-tabs" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`showcase-tab ${brandFilter === 'all' ? 'active' : ''}`}
            onClick={() => setBrandFilter('all')}
          >
            Toutes ({categories.filter((c) => c.active).length})
          </button>
          {brands.map((brand) => (
            <button
              key={brand.id}
              type="button"
              className={`showcase-tab ${brandFilter === brand.id ? 'active' : ''}`}
              onClick={() => setBrandFilter(brand.id)}
            >
              <i className="ux-dot" style={{ background: brand.color }} />
              {brand.name}
            </button>
          ))}
        </div>

        <div className="cat-search-box">
          <Search size={15} color="#7A6F66" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer une catégorie…"
            aria-label="Filtrer une catégorie"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty">Aucune catégorie ne correspond à votre recherche.</div>
      ) : (
        <div className="cat-grid">
          {filtered.map((cat) => {
            const b = getBrandOrFallback(cat.brand, brandMap);
            const matchingProducts = products.filter(
              (p) => p.active !== false && p.brand === cat.brand && p.cat === cat.name
            );
            const minPrice = matchingProducts.length
              ? Math.min(...matchingProducts.map((p) => priceFrom(p)))
              : null;

            return (
              <Link
                key={cat.id}
                href={`/marques/${cat.brand}?cat=${encodeURIComponent(cat.name)}`}
                className="cat-card"
                style={{ '--cat-accent': b.color } as React.CSSProperties}
              >
                <div className="cat-card-media">
                  <img src={cat.image} alt={cat.name} />
                  <span className="pill" style={{ background: b.soft, color: b.color }}>
                    {b.name}
                  </span>
                  {cat.featured && (
                    <span className="cat-card-featured">
                      <Sparkles size={11} /> Phare
                    </span>
                  )}
                </div>

                <div className="cat-card-body">
                  <div className="cat-card-head">
                    <h3>{cat.name}</h3>
                    <span className="cat-card-count">
                      {matchingProducts.length} pièce{matchingProducts.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  <p className="muted">{cat.description}</p>
                  <div className="cat-card-foot">
                    <span>
                      {minPrice !== null ? `Dès ${formatFcfa(minPrice)}` : 'Nouvelle sélection'}
                    </span>
                    <span className="link" style={{ color: b.color }}>
                      Explorer <ArrowRight size={14} />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
