'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Clock, Copy, Flame, Gift, Sparkles, Tag } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { useMarketplace } from '@/components/MarketplaceContext';
import { getBrandOrFallback } from '@/lib/brands';
import { formatFcfa } from '@/lib/pricing';
import type { FlashSale, Product, Promotion, StoreSettings } from '@/lib/types';

function formatCountdown(targetIso: string, nowMs: number): string {
  const target = new Date(targetIso).getTime();
  if (!Number.isFinite(target) || target <= nowMs) return 'Bientôt terminée';
  const diff = Math.floor((target - nowMs) / 1000);
  const days = Math.floor(diff / 86400);
  const hrs = Math.floor((diff % 86400) / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  const secs = diff % 60;
  return `${days}j ${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export function OffersClient({
  products,
  flashSales,
  promotions,
  settings,
}: {
  products: Product[];
  flashSales: FlashSale[];
  promotions: Promotion[];
  settings: StoreSettings;
}) {
  const { notify, brandMap } = useMarketplace();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const publicPromos = useMemo(
    () =>
      promotions.filter(
        (p) =>
          p.active &&
          !p.code.startsWith('AVOIR-') &&
          !p.code.startsWith('SAV-') &&
          p.type !== 'gift_card'
      ),
    [promotions]
  );

  const activeFlashSales = useMemo(
    () => flashSales.filter((f) => f.active),
    [flashSales]
  );

  const limitedProducts = useMemo(
    () => products.filter((p) => Boolean(p.limited) || p.badge === 'Série limitée'),
    [products]
  );

  const giftAndDiscovery = useMemo(
    () =>
      products.filter(
        (p) =>
          p.cat === 'Coffrets' ||
          p.cat === 'Packs découverte' ||
          p.badge === 'Idée cadeau' ||
          p.old
      ),
    [products]
  );

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // clipboard unavailable
    }
    setCopiedCode(code);
    notify(`Code ${code} copié dans votre presse-papiers`);
    setTimeout(() => setCopiedCode(null), 2500);
  }

  return (
    <div className="container" style={{ paddingBottom: 80 }}>
      <div className="page-title">
        <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={12} color="#B08D57" /> Privilèges Maison Rak Group
        </div>
        <h1>Offres, coffrets &amp; ventes privées</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 640 }}>
          Retrouvez nos ventes flash en cours, les codes privilèges de la Maison, les séries
          limitées numérotées et l&apos;avantage permanent{' '}
          <b>−{Math.round(settings.lookDiscountRate * 100)} % Look complet</b>.
        </p>
      </div>

      {/* Look Complexe Banner */}
      <div className="offers-hero-strip">
        <div>
          <h2 style={{ fontSize: 'clamp(28px, 3.6vw, 42px)', margin: '0 0 8px' }}>
            −{Math.round(settings.lookDiscountRate * 100)} % dès qu&apos;un article de chaque marque est réuni
          </h2>
          <p style={{ opacity: 0.85, fontSize: 14.5 }}>
            Livraison offerte dès <b>{formatFcfa(settings.freeShippingThreshold)}</b>, même en
            panachant Rak&apos;Essence, Rak Hair et Mo Sandale.
          </p>
        </div>
        <Link href="/look" className="btn btn-gold">
          Composer mon look <ArrowRight size={16} />
        </Link>
      </div>

      {/* Active Flash Sales */}
      {activeFlashSales.length > 0 && (
        <section style={{ marginTop: 44 }}>
          <div className="section-head" style={{ marginBottom: 22 }}>
            <div>
              <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Flame size={13} color="#b3261e" /> Éphémère
              </div>
              <h2>
                Ventes flash <em>en cours</em>
              </h2>
            </div>
          </div>

          {activeFlashSales.map((flash) => {
            const flashProducts = flash.productIds
              .map((id) => byId.get(id))
              .filter((p): p is Product => Boolean(p));
            return (
              <div key={flash.id} className="offers-flash-box">
                <div className="offers-flash-head">
                  <div>
                    <span className="tag limited" style={{ position: 'static', display: 'inline-block', marginBottom: 8 }}>
                      −{flash.discountPercent} % ·{' '}
                      {flash.brand === 'all' ? 'Multi-marques' : getBrandOrFallback(flash.brand, brandMap).name}
                    </span>
                    <h3 style={{ fontSize: 'clamp(20px, 4vw, 30px)' }}>{flash.name}</h3>
                  </div>
                  <div className="offers-countdown">
                    <Clock size={15} color="#B08D57" />
                    <span>Se termine dans : <b>{formatCountdown(flash.endsAt, nowMs)}</b></span>
                  </div>
                </div>
                {flashProducts.length > 0 && (
                  <div className="grid four" style={{ marginTop: 18 }}>
                    {flashProducts.map((p) => (
                      <ProductCard key={p.id} product={p} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Promo Codes */}
      <section style={{ marginTop: 48 }}>
        <div className="section-head" style={{ marginBottom: 20 }}>
          <div>
            <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Tag size={12} /> Codes à appliquer au panier
            </div>
            <h2>
              Codes <em>privilèges</em>
            </h2>
          </div>
          <Link href="/panier" className="link">
            Aller au panier →
          </Link>
        </div>

        <div className="offers-promo-grid">
          {publicPromos.map((promo) => {
            const promoImg =
              promo.scope === 'all'
                ? '/images/products/e5.png'
                : getBrandOrFallback(promo.scope, brandMap).cover;
            return (
              <div key={promo.id} className="offers-promo-card">
                <div className="offers-promo-media">
                  <img src={promoImg} alt={promo.name} />
                  <span className="pill">
                    {promo.scope === 'all' ? 'Tout le groupe' : getBrandOrFallback(promo.scope, brandMap).name}
                  </span>
                </div>
                <div className="offers-promo-body">
                  <small className="muted">Jusqu&apos;au {promo.endsAt}</small>
                  <div className="offers-promo-value">
                    {promo.type === 'percent' && `−${promo.value} %`}
                    {promo.type === 'fixed' && `−${formatFcfa(promo.value)}`}
                    {promo.type === 'free_shipping' && 'Livraison offerte'}
                  </div>
                  <b style={{ fontSize: 16 }}>{promo.name}</b>
                  <p className="muted" style={{ fontSize: 13 }}>
                    {promo.minOrder > 0 ? `Dès ${formatFcfa(promo.minOrder)} d'achat · ` : ''}
                    {promo.stackableWithLook ? 'Cumulable Look complet' : 'Hors remise Look complet'}
                  </p>
                  <div className="offers-code-row">
                    <code>{promo.code}</code>
                    <button
                      type="button"
                      className="btn btn-dark"
                      style={{ padding: '9px 16px', fontSize: 11.5 }}
                      onClick={() => copyCode(promo.code)}
                    >
                      {copiedCode === promo.code ? (
                        <>
                          <Check size={14} /> Copié
                        </>
                      ) : (
                        <>
                          <Copy size={14} /> Copier
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Limited Editions */}
      {limitedProducts.length > 0 && (
        <section style={{ marginTop: 52 }}>
          <div className="section-head" style={{ marginBottom: 20 }}>
            <div>
              <div className="eyebrow">Éditions numérotées</div>
              <h2>
                Séries <em>limitées</em>
              </h2>
            </div>
          </div>
          <div className="grid four">
            {limitedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Gifts & Discovery */}
      {giftAndDiscovery.length > 0 && (
        <section style={{ marginTop: 52 }}>
          <div className="section-head" style={{ marginBottom: 20 }}>
            <div>
              <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Gift size={12} /> Offrir &amp; découvrir
              </div>
              <h2>
                Coffrets, packs &amp; <em>bons plans</em>
              </h2>
            </div>
          </div>
          <div className="grid four">
            {giftAndDiscovery.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
