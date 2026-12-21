'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Gift,
  MessageCircle,
  RefreshCw,
  Ruler,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { ProductArt } from '@/components/ProductArt';
import { ProductCard } from '@/components/ProductCard';
import { useMarketplace } from '@/components/MarketplaceContext';
import { formatFcfa, priceFrom } from '@/lib/pricing';
import type { Brand, BrandBanner, BrandId, Product } from '@/lib/types';

const ATTR_CONFIG: Record<
  BrandId,
  { label: string; values: string[]; grid?: boolean; test: (p: Product, v: string) => boolean }
> = {
  essence: {
    label: 'Famille olfactive',
    values: ['Orientale', 'Florale', 'Gourmande', 'Boisée'],
    test: (p, v) => p.family === v,
  },
  hair: {
    label: 'Texture',
    values: ['Body wave', 'Lisse', 'Kinky curly', 'Deep wave'],
    test: (p, v) => (p.texture ?? '').startsWith(v),
  },
  sandale: {
    label: 'Pointure disponible',
    values: ['36', '37', '38', '39', '40', '41', '42'],
    grid: true,
    test: (p, v) => Boolean(p.sizes?.includes(Number(v)) && !p.out?.includes(Number(v))),
  },
  epices: {
    label: 'Intensité aromatique',
    values: [
      'Douce & chaleureuse',
      'Aromatique & équilibrée',
      'Puissante & boisée',
      'Assortiment complet',
    ],
    test: (p, v) => p.intensity === v,
  },
};

function renderCommitIcon(name: string, color: string) {
  switch (name) {
    case 'sparkle':
      return <Sparkles size={18} color={color} />;
    case 'gift':
      return <Gift size={18} color={color} />;
    case 'box':
      return <Box size={18} color={color} />;
    case 'ruler':
      return <Ruler size={18} color={color} />;
    case 'chat':
      return <MessageCircle size={18} color={color} />;
    case 'shield':
      return <ShieldCheck size={18} color={color} />;
    case 'refresh':
      return <RefreshCw size={18} color={color} />;
    default:
      return <Star size={18} color={color} />;
  }
}

const INITIAL_SEED_IDS = new Set([
  'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  's1', 's2', 's3', 's4', 's5', 's6',
  'p1', 'p2', 'p3', 'p4',
]);

export function BrandCatalogClient({
  brand,
  products,
  initialCategory,
  banner,
}: {
  brand: Brand;
  products: Product[];
  initialCategory?: string;
  banner?: BrandBanner;
}) {
  const { openSizeGuide } = useMarketplace();
  const priceCeiling = useMemo(
    () =>
      Math.max(
        200000,
        ...products.map((p) => Math.ceil(priceFrom(p) / 5000) * 5000)
      ),
    [products]
  );
  const [cats, setCats] = useState<string[]>(
    initialCategory && brand.cats.includes(initialCategory) ? [initialCategory] : []
  );
  const [attrs, setAttrs] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState(priceCeiling);
  const [onlyNewOrLimited, setOnlyNewOrLimited] = useState(false);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [sort, setSort] = useState('pop');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setMaxPrice((prev) => (prev < priceCeiling ? priceCeiling : prev));
  }, [priceCeiling]);

  useEffect(() => {
    setCats(initialCategory && brand.cats.includes(initialCategory) ? [initialCategory] : []);
  }, [initialCategory, brand.cats]);

  const attr = ATTR_CONFIG[brand.id];

  function toggle(arr: string[], setArr: (v: string[]) => void, value: string) {
    setArr(arr.includes(value) ? arr.filter((x) => x !== value) : [...arr, value]);
  }

  const filtered = useMemo(() => {
    const list = products.filter(
      (p) =>
        p.active !== false &&
        (!cats.length || cats.includes(p.cat)) &&
        (!attrs.length || !attr || attrs.some((v) => attr.test(p, v))) &&
        (!onlyNewOrLimited || p.badge === 'Nouveau' || Boolean(p.limited) || p.badge === 'Série limitée') &&
        (!onlyInStock || p.stock > 0) &&
        priceFrom(p) <= maxPrice
    );
    const sorted = [...list];
    if (sort === 'asc') sorted.sort((a, b) => priceFrom(a) - priceFrom(b));
    else if (sort === 'desc') sorted.sort((a, b) => priceFrom(b) - priceFrom(a));
    else if (sort === 'rating') sorted.sort((a, b) => b.rating - a.rating);
    else if (sort === 'new')
      sorted.sort(
        (a, b) =>
          Number(!INITIAL_SEED_IDS.has(b.id)) - Number(!INITIAL_SEED_IDS.has(a.id)) ||
          Number(b.badge === 'Nouveau') - Number(a.badge === 'Nouveau')
      );
    else
      sorted.sort(
        (a, b) =>
          Number(!INITIAL_SEED_IDS.has(b.id)) - Number(!INITIAL_SEED_IDS.has(a.id)) ||
          b.reviews - a.reviews
      );
    return sorted;
  }, [products, cats, attrs, maxPrice, onlyNewOrLimited, onlyInStock, sort, attr]);

  return (
    <div>
      <section
        className="brand-hero"
        style={{ background: `linear-gradient(130deg, ${brand.color}, ${brand.dark})` }}
      >
        <div className="container">
          <div>
            <div className="brand-hero-identity">
              <span className={`brand-hero-logo is-${brand.id}`}>
                <img src={brand.logo} alt={`Logo ${brand.name}`} />
              </span>
              <div>
                <div className="eyebrow">
                  {brand.zone} · {brand.verb}
                </div>
                <h1>{brand.name}</h1>
              </div>
            </div>
            <div className="tagline">{banner?.headline || brand.tagline}</div>
            <p>{brand.desc}</p>
            {banner?.promoText && (
              <div className="brand-promo-callout">
                <Sparkles size={14} />
                <span>{banner.promoText}</span>
              </div>
            )}
            <div className="chips">
              {brand.cats.map((c) => (
                <button
                  key={c}
                  className={`chip ${cats.includes(c) ? 'active' : ''}`}
                  onClick={() => toggle(cats, setCats, c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="brand-hero-art">
            {products.slice(0, 3).map((p) => (
              <div key={p.id} className="bubble">
                <ProductArt product={p} size="100%" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="commit-strip">
        <div className="container">
          {brand.commits.map((c) => (
            <div key={c.title} className="commit">
              <span className="ic" style={{ background: brand.soft }}>
                {renderCommitIcon(c.icon, brand.color)}
              </span>
              <div>
                <b>{c.title}</b>
                <span>{c.subtitle}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="container shop">
        <aside className={`filters ${mobileFiltersOpen ? '' : 'mobile-hidden'}`}>
          <h3>Filtrer</h3>
          <div className="filter-group">
            <h4>Catégorie</h4>
            {brand.cats.map((c) => (
              <label key={c} className="check">
                <input
                  type="checkbox"
                  checked={cats.includes(c)}
                  onChange={() => toggle(cats, setCats, c)}
                />
                {c}
              </label>
            ))}
          </div>

          {attr && (
            <div className="filter-group">
              <h4>{attr.label}</h4>
              {attr.grid ? (
                <>
                  <div className="size-filter">
                    {attr.values.map((v) => (
                      <button
                        key={v}
                        className={`opt ${attrs.includes(v) ? 'active' : ''}`}
                        onClick={() => toggle(attrs, setAttrs, v)}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  <p className="hint">
                    Pas sûre ?{' '}
                    <button type="button" className="link" onClick={openSizeGuide}>
                      Guide des pointures
                    </button>
                  </p>
                </>
              ) : (
                attr.values.map((v) => (
                  <label key={v} className="check">
                    <input
                      type="checkbox"
                      checked={attrs.includes(v)}
                      onChange={() => toggle(attrs, setAttrs, v)}
                    />
                    {v}
                  </label>
                ))
              )}
            </div>
          )}

          <div className="filter-group">
            <h4>Disponibilité &amp; éditions</h4>
            <label className="check">
              <input
                type="checkbox"
                checked={onlyNewOrLimited}
                onChange={(e) => setOnlyNewOrLimited(e.target.checked)}
              />
              Nouveautés &amp; séries limitées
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
              min={4000}
              max={priceCeiling}
              step={2000}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--ink)' }}
            />
          </div>

          <div className="filter-group" style={{ border: 'none' }}>
            <button
              type="button"
              className="link"
              onClick={() => {
                setCats([]);
                setAttrs([]);
                setMaxPrice(priceCeiling);
              }}
            >
              Réinitialiser les filtres
            </button>
          </div>
        </aside>

        <div>
          <button
            type="button"
            className="btn btn-outline mobile-filter-toggle"
            onClick={() => setMobileFiltersOpen((v) => !v)}
          >
            <SlidersHorizontal size={16} />
            {mobileFiltersOpen ? 'Masquer les filtres' : 'Filtrer le catalogue'}
          </button>

          {(cats.length > 0 || attrs.length > 0 || maxPrice < priceCeiling) && (
            <div className="active-filters">
              {cats.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="active-filter-chip"
                  onClick={() => toggle(cats, setCats, c)}
                >
                  {c} <X size={13} />
                </button>
              ))}
              {attrs.map((a) => (
                <button
                  key={a}
                  type="button"
                  className="active-filter-chip"
                  onClick={() => toggle(attrs, setAttrs, a)}
                >
                  {a} <X size={13} />
                </button>
              ))}
              {maxPrice < priceCeiling && (
                <button
                  type="button"
                  className="active-filter-chip"
                  onClick={() => setMaxPrice(priceCeiling)}
                >
                  Max {formatFcfa(maxPrice)} <X size={13} />
                </button>
              )}
            </div>
          )}

          <div className="toolbar">
            <span>
              {filtered.length} produit{filtered.length > 1 ? 's' : ''}
            </span>
            <select className="sort" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="pop">Meilleures ventes</option>
              <option value="new">Nouveautés</option>
              <option value="asc">Prix croissant</option>
              <option value="desc">Prix décroissant</option>
              <option value="rating">Mieux notés</option>
            </select>
          </div>

          <div className="grid">
            {filtered.length ? (
              filtered.map((p) => <ProductCard key={p.id} product={p} />)
            ) : (
              <div className="empty">
                Aucun produit ne correspond à ces filtres.
                <br />
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    setCats([]);
                    setAttrs([]);
                    setMaxPrice(priceCeiling);
                  }}
                >
                  Réinitialiser les filtres
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
