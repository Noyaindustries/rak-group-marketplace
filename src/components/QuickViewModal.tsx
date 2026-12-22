'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Ruler, ShoppingBag, X } from 'lucide-react';
import { getBrandOrFallback } from '@/lib/brands';
import { formatFcfa, unitPrice, variantLabel } from '@/lib/pricing';
import type { Product, VariantSelection } from '@/lib/types';
import { useMarketplace } from './MarketplaceContext';
import { ProductArt } from './ProductArt';
import { RatingStars } from './RatingStars';

export function QuickViewModal({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const { addToCart, openCartDrawer, openSizeGuide, notify, brandMap } = useMarketplace();
  const brand = getBrandOrFallback(product.brand, brandMap);
  const bg = product.bg ?? brand.bg;

  const [sel, setSel] = useState<VariantSelection>({
    v: 0,
    len: 0,
    o2: 0,
    size: null,
  });
  const [qty, setQty] = useState(1);
  const [err, setErr] = useState('');

  const price = unitPrice(product, sel);

  function handleAdd() {
    if (product.sizes && !sel.size) {
      setErr('Veuillez sélectionner votre pointure.');
      return;
    }
    setErr('');
    const label = variantLabel(product, sel);
    addToCart(
      {
        key: `${product.id}|${label}`,
        id: product.id,
        name: product.name,
        brand: product.brand,
        label,
        price,
        qty,
      },
      true
    );
    onClose();
    openCartDrawer();
  }

  return (
    <div className="modal" onClick={onClose}>
      <div
        className="modal-box qv-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Aperçu rapide ${product.name}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Fermer">
          <X size={18} />
        </button>

        <div className="qv-grid">
          <div
            className="qv-visual"
            style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
          >
            {product.badge && (
              <span className={`tag ${product.limited ? 'limited' : ''}`}>{product.badge}</span>
            )}
            <ProductArt product={product} />
            <span className="qv-stock-pill">
              Stock disponible : {product.stock} unités
            </span>
          </div>

          <div className="qv-info">
            <span
              className="brand-pill"
              style={{ background: brand.soft, color: brand.color }}
            >
              {brand.name} · {product.cat}
            </span>
            <h2 style={{ fontSize: 'clamp(22px, 4vw, 34px)', marginTop: 10 }}>{product.name}</h2>
            <p
              className="muted"
              style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
            >
              <span>{product.sub}</span>
              {product.reviews > 0 && (
                <>
                  <RatingStars rating={product.rating} size={13} />
                  <span>
                    {product.rating.toString().replace('.', ',')} ({product.reviews} avis)
                  </span>
                </>
              )}
            </p>

            <div className="pdp-price" style={{ margin: '14px 0 6px' }}>
              {formatFcfa(price)}
              {product.old && <s>{formatFcfa(product.old)}</s>}
            </div>

            <p style={{ fontSize: 13.5, color: 'var(--ink2)', marginBottom: 14 }}>{product.desc}</p>

            {product.brand === 'essence' && product.variants && (
              <>
                <div className="opt-label" style={{ marginTop: 12 }}>
                  <span>Contenance</span>
                  <span className="muted">{product.variants[sel.v].l}</span>
                </div>
                <div className="opts">
                  {product.variants.map((v, i) => (
                    <button
                      key={v.l}
                      type="button"
                      className={`opt ${sel.v === i ? 'active' : ''}`}
                      onClick={() => setSel((prev) => ({ ...prev, v: i }))}
                    >
                      {v.l}
                      <small>{formatFcfa(v.p)}</small>
                    </button>
                  ))}
                </div>
              </>
            )}

            {product.brand === 'hair' && product.lengths && product.opt2 && (
              <>
                <div className="opt-label" style={{ marginTop: 12 }}>
                  <span>Longueur</span>
                  <span className="muted">
                    {product.lengths[sel.len]}&quot; ({Math.round(product.lengths[sel.len] * 2.54)} cm)
                  </span>
                </div>
                <div className="opts">
                  {product.lengths.map((l, i) => (
                    <button
                      key={l}
                      type="button"
                      className={`opt ${sel.len === i ? 'active' : ''}`}
                      onClick={() => setSel((prev) => ({ ...prev, len: i }))}
                    >
                      {l}&quot;
                    </button>
                  ))}
                </div>
                <div className="opt-label" style={{ marginTop: 14 }}>
                  <span>{product.opt2.label}</span>
                  <span className="muted">{product.opt2.values[sel.o2]}</span>
                </div>
                <div className="opts">
                  {product.opt2.values.map((val, i) => (
                    <button
                      key={val}
                      type="button"
                      className={`opt ${sel.o2 === i ? 'active' : ''}`}
                      onClick={() => setSel((prev) => ({ ...prev, o2: i }))}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </>
            )}

            {product.brand === 'sandale' && product.sizes && (
              <>
                <div className="opt-label" style={{ marginTop: 12 }}>
                  <span>Pointure (EU) {sel.size ? `· ${sel.size}` : ''}</span>
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      onClose();
                      openSizeGuide();
                    }}
                  >
                    <Ruler size={14} /> Guide
                  </button>
                </div>
                <div className="opts">
                  {product.sizes.map((z) => {
                    const out = product.out?.includes(z);
                    return (
                      <button
                        key={z}
                        type="button"
                        className={`opt ${sel.size === z ? 'active' : ''} ${out ? 'disabled' : ''}`}
                        onClick={() => {
                          if (out) {
                            notify(`Pointure ${z} épuisée.`);
                            return;
                          }
                          setErr('');
                          setSel((prev) => ({ ...prev, size: z }));
                        }}
                      >
                        {z}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {product.brand !== 'essence' &&
              product.brand !== 'hair' &&
              product.brand !== 'sandale' &&
              product.variants &&
              product.variants.length > 0 && (
                <>
                  <div className="opt-label" style={{ marginTop: 12 }}>
                    <span>Format</span>
                    <span className="muted">{product.variants[sel.v]?.l}</span>
                  </div>
                  <div className="opts">
                    {product.variants.map((v, i) => (
                      <button
                        key={v.l}
                        type="button"
                        className={`opt ${sel.v === i ? 'active' : ''}`}
                        onClick={() => setSel((prev) => ({ ...prev, v: i }))}
                      >
                        {v.l}
                        <small>{formatFcfa(v.p)}</small>
                      </button>
                    ))}
                  </div>
                </>
              )}

            {err && <div className="err">{err}</div>}

            <div className="add-row" style={{ marginTop: 18 }}>
              <div className="qty">
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}>
                  −
                </button>
                <span>{qty}</span>
                <button type="button" onClick={() => setQty((q) => q + 1)}>
                  +
                </button>
              </div>
              <button type="button" className="btn btn-dark" onClick={handleAdd}>
                <ShoppingBag size={16} /> Ajouter · {formatFcfa(price * qty)}
              </button>
            </div>

            <div style={{ marginTop: 16 }}>
              <Link
                href={`/produits/${product.id}`}
                className="link"
                onClick={onClose}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                Voir la fiche complète <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
