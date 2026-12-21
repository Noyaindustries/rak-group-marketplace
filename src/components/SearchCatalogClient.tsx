'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { useMarketplace } from '@/components/MarketplaceContext';
import { getBrandOrFallback } from '@/lib/brands';
import { formatFcfa, priceFrom } from '@/lib/pricing';
import { filterAndSortMarketplaceProducts, type MarketplaceSort } from '@/lib/search';
import type { BrandId, Product } from '@/lib/types';

export function SearchCatalogClient({
  products,
  initialQuery = '',
}: {
  products: Product[];
  initialQuery?: string;
}) {
  const { brands: availableBrands, brandMap } = useMarketplace();
  const priceCeiling = useMemo(
    () =>
      Math.max(
        200000,
        ...products.map((p) => Math.ceil(priceFrom(p) / 5000) * 5000)
      ),
    [products]
  );
  const [q, setQ] = useState(initialQuery);
  const [brands, setBrands] = useState<BrandId[]>([]);
  const [onlyNew, setOnlyNew] = useState(false);
  const [onlyLimited, setOnlyLimited] = useState(false);
  const [onlyPromo, setOnlyPromo] = useState(false);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyGifts, setOnlyGifts] = useState(false);
  const [maxPrice, setMaxPrice] = useState(priceCeiling);
  const [sort, setSort] = useState<MarketplaceSort>('relevance');
  const [groupByBrand, setGroupByBrand] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setMaxPrice((prev) => (prev < priceCeiling ? priceCeiling : prev));
  }, [priceCeiling]);

  function toggleBrand(b: BrandId) {
    setBrands((prev) => (prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]));
  }

  function resetAll() {
    setQ('');
    setBrands([]);
    setOnlyNew(false);
    setOnlyLimited(false);
    setOnlyPromo(false);
    setOnlyInStock(false);
    setOnlyGifts(false);
    setMaxPrice(priceCeiling);
    setSort('relevance');
  }

  const results = useMemo(
    () =>
      filterAndSortMarketplaceProducts(
        products,
        {
          q,
          brands,
          onlyNew,
          onlyLimited,
          onlyPromo,
          onlyInStock,
          onlyGifts,
          maxPrice,
          sort,
        },
        brandMap
      ),
    [products, q, brands, onlyNew, onlyLimited, onlyPromo, onlyInStock, onlyGifts, maxPrice, sort, brandMap]
  );

  const hasActiveFilters =
    Boolean(q.trim()) ||
    brands.length > 0 ||
    onlyNew ||
    onlyLimited ||
    onlyPromo ||
    onlyInStock ||
    onlyGifts ||
    maxPrice < priceCeiling;

  return (
    <div className="container" style={{ paddingBottom: 70 }}>
      <div className="page-title">
        <h1>{q.trim() ? `Résultats pour « ${q.trim()} »` : 'Explorer toute la Maison'}</h1>
        <p className="muted">
          {results.length} création{results.length > 1 ? 's' : ''} sur nos {availableBrands.length} univers
        </p>
      </div>

      {/* Big inline search bar */}
      <div className="search-hero-bar">
        <Search size={19} color="#7A6F66" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Parfum ambré, perruque body wave, sandale dorée, coffret…"
          aria-label="Rechercher dans le catalogue"
        />
        {q && (
          <button type="button" className="link" onClick={() => setQ('')}>
            Effacer
          </button>
        )}
      </div>

      <div className="shop" style={{ paddingLeft: 0, paddingRight: 0 }}>
        <aside className={`filters ${mobileFiltersOpen ? '' : 'mobile-hidden'}`}>
          <h3>Affiner</h3>

          <div className="filter-group">
            <h4>Univers</h4>
            {availableBrands.map((brand) => (
              <label key={brand.id} className="check">
                <input
                  type="checkbox"
                  checked={brands.includes(brand.id)}
                  onChange={() => toggleBrand(brand.id)}
                />
                <span style={{ color: brand.color, fontWeight: 500 }}>{brand.name}</span>
              </label>
            ))}
          </div>

          <div className="filter-group">
            <h4>Sélections</h4>
            <label className="check">
              <input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} />
              Nouveautés
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={onlyLimited}
                onChange={(e) => setOnlyLimited(e.target.checked)}
              />
              Séries limitées
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={onlyPromo}
                onChange={(e) => setOnlyPromo(e.target.checked)}
              />
              Promotions
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={onlyGifts}
                onChange={(e) => setOnlyGifts(e.target.checked)}
              />
              Coffrets &amp; Packs
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={onlyInStock}
                onChange={(e) => setOnlyInStock(e.target.checked)}
              />
              En stock uniquement
            </label>
          </div>

          <div className="filter-group">
            <h4>Prix maximum : {formatFcfa(maxPrice)}</h4>
            <input
              type="range"
              min={10000}
              max={priceCeiling}
              step={5000}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--ink)' }}
            />
          </div>

          {hasActiveFilters && (
            <div className="filter-group" style={{ border: 'none' }}>
              <button type="button" className="link" onClick={resetAll}>
                Tout réinitialiser
              </button>
            </div>
          )}
        </aside>

        <div>
          <button
            type="button"
            className="btn btn-outline mobile-filter-toggle"
            onClick={() => setMobileFiltersOpen((v) => !v)}
          >
            <SlidersHorizontal size={16} />
            {mobileFiltersOpen ? 'Masquer les filtres' : 'Filtrer la recherche'}
          </button>

          {hasActiveFilters && (
            <div className="active-filters">
              {brands.map((b) => (
                <button
                  key={b}
                  type="button"
                  className="active-filter-chip"
                  onClick={() => toggleBrand(b)}
                >
                  {getBrandOrFallback(b, brandMap).name} <X size={13} />
                </button>
              ))}
              {onlyNew && (
                <button type="button" className="active-filter-chip" onClick={() => setOnlyNew(false)}>
                  Nouveautés <X size={13} />
                </button>
              )}
              {onlyLimited && (
                <button type="button" className="active-filter-chip" onClick={() => setOnlyLimited(false)}>
                  Séries limitées <X size={13} />
                </button>
              )}
              {onlyPromo && (
                <button type="button" className="active-filter-chip" onClick={() => setOnlyPromo(false)}>
                  Promotions <X size={13} />
                </button>
              )}
              {onlyGifts && (
                <button type="button" className="active-filter-chip" onClick={() => setOnlyGifts(false)}>
                  Coffrets <X size={13} />
                </button>
              )}
              {onlyInStock && (
                <button type="button" className="active-filter-chip" onClick={() => setOnlyInStock(false)}>
                  En stock <X size={13} />
                </button>
              )}
            </div>
          )}

          <div className="toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
            <span>
              <b>{results.length}</b> résultat{results.length > 1 ? 's' : ''}
            </span>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`showcase-tab ${groupByBrand ? 'active' : ''}`}
                style={{ padding: '7px 14px', fontSize: 12.5 }}
                onClick={() => setGroupByBrand((v) => !v)}
              >
                {groupByBrand ? 'Groupé par marque' : 'Grille unifiée'}
              </button>
              <select
                className="sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as MarketplaceSort)}
              >
                <option value="relevance">Pertinence</option>
                <option value="pop">Meilleures ventes</option>
                <option value="new">Nouveautés</option>
                <option value="asc">Prix croissant</option>
                <option value="desc">Prix décroissant</option>
                <option value="rating">Mieux notés</option>
              </select>
            </div>
          </div>

          {results.length === 0 ? (
            <div className="empty">
              <p>Aucun produit trouvé pour votre sélection.</p>
              <button type="button" className="link" style={{ marginTop: 10 }} onClick={resetAll}>
                Réinitialiser la recherche
              </button>
            </div>
          ) : groupByBrand && sort === 'relevance' ? (
            availableBrands
              .filter((brand) => results.some((p) => p.brand === brand.id))
              .map((brand) => (
                <section key={brand.id} style={{ marginBottom: 42 }}>
                  <div className="section-head" style={{ marginBottom: 16 }}>
                    <h2 style={{ fontSize: 'clamp(22px, 3.6vw, 30px)', color: brand.color }}>{brand.name}</h2>
                    <Link className="link" href={`/marques/${brand.id}`}>
                      Voir tout l&apos;univers →
                    </Link>
                  </div>
                  <div className="grid">
                    {results
                      .filter((p) => p.brand === brand.id)
                      .map((p) => (
                        <ProductCard key={p.id} product={p} />
                      ))}
                  </div>
                </section>
              ))
          ) : (
            <div className="grid">
              {results.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
