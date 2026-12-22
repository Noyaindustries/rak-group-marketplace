'use client';

import Link from 'next/link';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { getBrandOrFallback } from '@/lib/brands';
import {
  defaultSelection,
  formatFcfa,
  hasPriceRange,
  priceFrom,
  unitPrice,
  variantLabel,
} from '@/lib/pricing';
import type { Product } from '@/lib/types';
import { useMarketplace } from './MarketplaceContext';
import { ProductArt } from './ProductArt';
import { RatingStars } from './RatingStars';

export function ProductCard({ product }: { product: Product }) {
  const { favs, toggleFav, addToCart, openQuickView, brandMap } = useMarketplace();
  const brand = getBrandOrFallback(product.brand, brandMap);
  const bg = product.bg ?? brand.bg;
  const isFav = favs.includes(product.id);

  function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (product.sizes || hasPriceRange(product)) {
      openQuickView(product);
      return;
    }
    const sel = defaultSelection(product);
    const label = variantLabel(product, sel);
    addToCart({
      key: `${product.id}|${label}`,
      id: product.id,
      name: product.name,
      brand: product.brand,
      label,
      price: unitPrice(product, sel),
      qty: 1,
    });
  }

  function handleOpenQuickView(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    openQuickView(product);
  }

  function metaLine(): string {
    if (product.brand === 'essence') return `${product.sub} · ${product.family ?? ''}`;
    if (product.brand === 'epices') {
      return product.origin ? `${product.sub} · ${product.origin}` : product.sub;
    }
    if (product.lengths && product.opt2) {
      return `${product.texture} · ${product.lengths[0]}"–${product.lengths[product.lengths.length - 1]}"`;
    }
    if (product.brand === 'hair') return product.sub;
    return product.sizes?.length
      ? `${product.sub} · ${product.sizes[0]}–${product.sizes[product.sizes.length - 1]}`
      : product.sub;
  }

  return (
    <Link
      href={`/produits/${product.id}`}
      className="card"
      style={{ '--card-accent': brand.color } as React.CSSProperties}
    >
      <div
        className="card-art"
        style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
      >
        {product.badge && (
          <span className={`tag ${product.limited ? 'limited' : ''}`}>{product.badge}</span>
        )}
        <button
          type="button"
          className={`fav ${isFav ? 'on' : ''}`}
          aria-label="Ajouter aux favoris"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleFav(product.id);
          }}
        >
          <Heart size={17} fill={isFav ? 'currentColor' : 'none'} />
        </button>

        <ProductArt product={product} />

        {product.limited && (
          <span className="card-limited-pill">Plus que {product.limited.left} paires</span>
        )}

        <div className="card-overlay-actions">
          <button
            type="button"
            className="card-action-btn"
            onClick={handleOpenQuickView}
            aria-label={`Aperçu rapide ${product.name}`}
          >
            <Eye size={14} /> Aperçu
          </button>
          <button
            type="button"
            className="card-action-btn"
            onClick={handleQuickAdd}
            aria-label={`Ajouter ${product.name}`}
          >
            <ShoppingBag size={14} /> Ajouter
          </button>
        </div>
      </div>

      <div className="card-body">
        <span className="card-brand" style={{ color: brand.color }}>
          {brand.name}
        </span>
        <h3 className="card-name">{product.name}</h3>
        <span className="card-meta">{metaLine()}</span>
        {product.reviews > 0 && (
          <span className="card-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <RatingStars rating={product.rating} size={12} />
            <span>
              {product.rating.toString().replace('.', ',')} ({product.reviews})
            </span>
          </span>
        )}
        <div className="card-foot">
          <span className="price">
            {hasPriceRange(product) && <small>dès </small>}
            {formatFcfa(priceFrom(product))}
            {product.old && <s>{formatFcfa(product.old)}</s>}
          </span>
          <button
            type="button"
            className="add-mini"
            aria-label="Ajouter au panier"
            onClick={handleQuickAdd}
          >
            +
          </button>
        </div>
      </div>
    </Link>
  );
}
