'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  Check,
  Clock,
  Gift,
  Lock,
  Package,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Truck,
  Zap,
} from 'lucide-react';
import { PaymentSecurityBadges } from '@/components/PaymentSecurityBadges';
import { ProductArt } from '@/components/ProductArt';
import { ProductCard } from '@/components/ProductCard';
import { RatingStars } from '@/components/RatingStars';
import { useMarketplace } from '@/components/MarketplaceContext';
import { getBrandOrFallback } from '@/lib/brands';
import {
  FREE_SHIPPING_THRESHOLD,
  SHIPPING_OPTIONS,
  calculateTotals,
  evaluatePromoCode,
  formatFcfa,
} from '@/lib/pricing';
import type { BrandId, Product, Promotion, ShippingId, StoreSettings } from '@/lib/types';

function shipIcon(id: ShippingId) {
  if (id === 'express') return <Zap size={16} />;
  if (id === 'relais') return <Package size={16} />;
  if (id === 'boutique') return <Store size={16} />;
  return <Truck size={16} />;
}

function productSpecsList(p: Product, selectedLabel: string): Array<{ k: string; v: string }> {
  const specs: Array<{ k: string; v: string }> = [{ k: 'Choix', v: selectedLabel }];
  if (p.brand === 'essence') {
    if (p.family) specs.push({ k: 'Famille', v: p.family });
    if (p.conc) specs.push({ k: 'Concentration', v: p.conc });
    if (p.tenue) specs.push({ k: 'Tenue', v: p.tenue });
  } else if (p.brand === 'hair') {
    if (p.texture) specs.push({ k: 'Texture', v: p.texture });
    if (p.lace) specs.push({ k: 'Finition', v: p.lace });
    if (p.hairType) specs.push({ k: 'Qualité', v: p.hairType });
  } else if (p.brand === 'epices') {
    if (p.origin) specs.push({ k: 'Origine', v: p.origin });
    if (p.bioCert) specs.push({ k: 'Label', v: p.bioCert });
    if (p.intensity) specs.push({ k: 'Intensité', v: p.intensity });
  } else {
    if (p.material) specs.push({ k: 'Matière', v: p.material });
    if (p.heel) specs.push({ k: 'Talon', v: p.heel });
    if (p.fit) specs.push({ k: 'Chaussant', v: p.fit });
  }
  return specs;
}

export function CartClient({
  products,
  promotions,
  settings,
}: {
  products: Product[];
  promotions?: Promotion[];
  settings?: StoreSettings;
}) {
  const {
    cart,
    savedForLater,
    branding,
    brands,
    brandMap,
    updateQty,
    removeFromCart,
    saveForLater,
    moveSavedToCart,
    removeSaved,
    clearCart,
    notify,
  } = useMarketplace();
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [selectedShipId, setSelectedShipId] = useState<ShippingId>('domicile');
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const byId = new Map(products.map((p) => [p.id, p]));
  const totals = calculateTotals(cart, byId, {
    shipId: selectedShipId,
    promoCode: appliedPromo,
    promotions,
    settings,
  });

  const freeThreshold = settings?.freeShippingThreshold ?? FREE_SHIPPING_THRESHOLD;
  const lookPct = Math.round((settings?.lookDiscountRate ?? 0.1) * 100);
  const loyaltyStep = Math.max(1, settings?.loyaltyFcfaPerPoint ?? 100);
  const earnedPoints = Math.floor(totals.total / loyaltyStep);
  const brandSet = new Set<BrandId>(totals.brands);
  const missing = brands.filter((b) => !brandSet.has(b.id));
  const remain = Math.max(0, freeThreshold - totals.base);
  const shipProgressPct = Math.min(100, Math.round((totals.base / Math.max(1, freeThreshold)) * 100));
  const selectedShipOption = SHIPPING_OPTIONS.find((o) => o.id === selectedShipId) ?? SHIPPING_OPTIONS[0];

  const catalogDiscountTotal = cart.reduce((sum, item) => {
    const p = byId.get(item.id);
    if (!p?.old || p.old <= item.price) return sum;
    return sum + (p.old - item.price) * item.qty;
  }, 0);

  const shippingSaving =
    selectedShipOption.free && selectedShipOption.price > 0 && totals.ship === 0
      ? selectedShipOption.price
      : 0;
  const totalSavings = totals.look + totals.promo + catalogDiscountTotal + shippingSaving;

  const activePromoChips = (promotions ?? [])
    .filter((pr) => pr.active && !pr.code.startsWith('VIP'))
    .slice(0, 3);

  const orphanItems = cart.filter((item) => !byId.get(item.id));
  const suggestions =
    missing.length > 0
      ? missing.flatMap((b) => products.filter((p) => p.brand === b.id && p.active !== false).slice(0, 2)).slice(0, 4)
      : products.filter((p) => p.active !== false && !cart.some((c) => c.id === p.id)).slice(0, 4);

  const checkoutQuery = new URLSearchParams();
  if (appliedPromo) checkoutQuery.set('promo', appliedPromo);
  if (selectedShipId !== 'domicile') checkoutQuery.set('ship', selectedShipId);
  if (giftWrap) checkoutQuery.set('gift', '1');
  if (giftWrap && giftMessage.trim()) checkoutQuery.set('giftMsg', giftMessage.trim());
  const checkoutHref = checkoutQuery.toString() ? `/commande?${checkoutQuery.toString()}` : '/commande';

  function applyPromoCode(rawCode: string) {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setAppliedPromo(null);
      notify('Code retiré');
      return;
    }
    if (promotions && promotions.length > 0) {
      const res = evaluatePromoCode(
        code,
        totals.sub,
        cart,
        byId,
        promotions,
        totals.look > 0,
        settings
      );
      if (res.valid) {
        setAppliedPromo(code);
        setPromoInput(code);
        notify(
          res.freeShipping
            ? `Code ${code} appliqué : livraison offerte`
            : `Code ${code} appliqué : −${formatFcfa(res.discount)}`
        );
      } else {
        setAppliedPromo(null);
        notify(res.error || 'Ce code n’est pas valide.');
      }
      return;
    }
    if (code === 'BIENVENUE') {
      setAppliedPromo(code);
      setPromoInput(code);
      notify('Code BIENVENUE appliqué : −3 000 FCFA');
    } else {
      setAppliedPromo(null);
      notify('Ce code n’est pas valide.');
    }
  }

  function handlePromoSubmit(e: React.FormEvent) {
    e.preventDefault();
    applyPromoCode(promoInput);
  }

  if (!cart.length) {
    const curatedEmpty = products.filter((p) => p.active !== false).slice(0, 4);
    return (
      <div className="container" style={{ paddingBottom: 72 }}>
        <div className="page-title">
          <h1>Mon panier</h1>
          <p className="muted">Un panier unique réunissant nos quatre maisons officielles.</p>
        </div>

        <div className="cart-empty-hero">
          {branding.showName && branding.fullName && (
            <span className="eyebrow">{branding.fullName}</span>
          )}
          <h2>Votre panier attend votre première sélection</h2>
          <p className="muted">
            Associez nos quatre univers — parfum, coiffure, sandales et épices bio — dans un seul
            colis groupé et un paiement unique 100 % sécurisé.
          </p>

          <div className="cart-empty-brands">
            {brands.map((brand) => {
              const b = brand.id;
              return (
                <Link key={b} href={`/marques/${b}`} className="cart-empty-brand-card">
                  <span
                    className={`cart-group-logo is-${b}`}
                    style={!brand.logo ? { background: brand.color, color: '#fff' } : undefined}
                  >
                    {brand.logo ? (
                      <img src={brand.logo} alt={`Logo ${brand.name}`} />
                    ) : (
                      <b style={{ fontSize: 12 }}>{brand.shortName.slice(0, 2).toUpperCase()}</b>
                    )}
                  </span>
                  <div>
                    <b>{brand.name}</b>
                    <small>{brand.zone}</small>
                  </div>
                  <ArrowRight size={14} />
                </Link>
              );
            })}
          </div>

          <div className="hero-actions" style={{ justifyContent: 'center', marginTop: 18 }}>
            <Link className="btn btn-dark" href="/look">
              <Sparkles size={15} /> Composer mon look (−{lookPct} %)
            </Link>
            <Link className="btn btn-outline" href="/categories">
              Explorer les catégories
            </Link>
          </div>
        </div>

        {savedForLater.length > 0 && (
          <section className="cart-saved-section" style={{ marginTop: 28 }}>
            <div className="cart-section-head">
              <h3>Sauvegardés pour plus tard ({savedForLater.length})</h3>
            </div>
            <div className="cart-saved-grid">
              {savedForLater.map((item) => {
                const p = byId.get(item.id);
                if (!p) return null;
                const brand = getBrandOrFallback(p.brand, brandMap);
                const bg = p.bg ?? brand.bg;
                return (
                  <div key={item.key} className="cart-saved-card">
                    <Link
                      href={`/produits/${p.id}`}
                      className="cart-saved-thumb"
                      style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                    >
                      <ProductArt product={p} size="76%" />
                    </Link>
                    <div className="cart-saved-info">
                      <span style={{ color: brand.color }}>{brand.name}</span>
                      <b>{p.name}</b>
                      <small>
                        {item.label} · {formatFcfa(item.price)}
                      </small>
                    </div>
                    <div className="cart-saved-actions">
                      <button
                        type="button"
                        className="btn btn-dark"
                        style={{ padding: '8px 13px', fontSize: 12 }}
                        onClick={() => moveSavedToCart(item.key)}
                      >
                        Remettre
                      </button>
                      <button
                        type="button"
                        className="remove"
                        onClick={() => removeSaved(item.key)}
                        aria-label="Supprimer des articles sauvegardés"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {curatedEmpty.length > 0 && (
          <section style={{ marginTop: 36 }}>
            <div className="section-head" style={{ marginBottom: 16 }}>
              <div>
                <div className="eyebrow">Sélection de la maison</div>
                <h2>Coups de cœur à découvrir</h2>
              </div>
              <Link href="/recherche" className="link">
                Voir tout le catalogue
              </Link>
            </div>
            <div className="grid four">
              {curatedEmpty.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingBottom: 60 }}>
      <div className="checkout-stepper" aria-label="Étapes de commande">
        <span className="cs-step active">
          <i>1</i>
          <span>Mon panier</span>
        </span>
        <span className="cs-line" aria-hidden="true" />
        <span className="cs-step">
          <i>2</i>
          <span>Livraison &amp; paiement</span>
        </span>
        <span className="cs-line" aria-hidden="true" />
        <span className="cs-step">
          <i>3</i>
          <span>Confirmation</span>
        </span>
      </div>

      <div className="cart-top-bar">
        <div className="cart-top-main">
          <h1>Mon panier</h1>
          <div className="cart-meta-pills">
            <span className="cart-meta-pill">
              <Package size={13} /> {totals.count} article{totals.count > 1 ? 's' : ''}
            </span>
            <span className="cart-meta-pill">
              <Sparkles size={13} /> {totals.brands.length} / {brands.length} univers
            </span>
            <span className="cart-meta-pill">
              <Truck size={13} /> 1 colis unique assuré
            </span>
            <span className="cart-meta-pill">
              <Clock size={13} /> Expédition estimée 24–48 h
            </span>
          </div>
        </div>

        <div className="cart-top-actions">
          <Link href="/recherche" className="btn btn-outline" style={{ padding: '9px 14px', fontSize: 12.5 }}>
            <ArrowLeft size={14} /> Continuer mes achats
          </Link>
          {confirmClear ? (
            <div className="cart-clear-confirm">
              <span>Vider tout ?</span>
              <button
                type="button"
                className="cart-clear-yes"
                onClick={() => {
                  clearCart();
                  setConfirmClear(false);
                }}
              >
                Confirmer
              </button>
              <button
                type="button"
                className="cart-clear-no"
                onClick={() => setConfirmClear(false)}
              >
                Annuler
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="cart-clear-btn"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={14} /> Vider
            </button>
          )}
        </div>
      </div>

      <div className="cart-layout">
        <div className="cart-main-col">
          {/* Double jauge avantages : Livraison offerte + Remise Look Complet */}
          <div className="cart-benefits-grid">
            <div className={`cart-benefit-card ${remain === 0 ? 'is-unlocked' : ''}`}>
              <div className="cart-benefit-head">
                <span className="cart-benefit-ic">
                  <Truck size={16} />
                </span>
                <div>
                  <b>{remain === 0 ? 'Livraison offerte débloquée' : 'Livraison à domicile offerte'}</b>
                  <small>
                    {remain === 0
                      ? `Seuil de ${formatFcfa(freeThreshold)} atteint`
                      : `Plus que ${formatFcfa(remain)} d’achats`}
                  </small>
                </div>
                <span className="cart-benefit-pct">{shipProgressPct}%</span>
              </div>
              <div className="cart-progress-track" aria-hidden="true">
                <i style={{ width: `${shipProgressPct}%` }} />
              </div>
            </div>

            <div className={`cart-benefit-card ${totals.look > 0 ? 'is-unlocked' : ''}`}>
              <div className="cart-benefit-head">
                <span className="cart-benefit-ic is-gold">
                  <Sparkles size={16} />
                </span>
                <div>
                  <b>
                    {totals.look > 0
                      ? `Remise Look Complet (−${lookPct} %) active`
                      : `Offre Look Complet (−${lookPct} %)`}
                  </b>
                  <small>
                    {totals.look > 0
                      ? `Vous économisez −${formatFcfa(totals.look)} dès maintenant`
                      : `${totals.brands.length}/3 univers réunis · Ajoutez ${Math.max(1, 3 - totals.brands.length)} univers`}
                  </small>
                </div>
                <span className="cart-benefit-pct">{Math.min(100, Math.round((totals.brands.length / 3) * 100))}%</span>
              </div>
              <div className="cart-look-chips">
                {brands.map((brand) => {
                  const b = brand.id;
                  const on = brandSet.has(b);
                  return (
                    <Link
                      key={b}
                      href={`/marques/${b}`}
                      className={`cart-brand-chip ${on ? 'on' : ''}`}
                      style={{ '--c': brand.color } as React.CSSProperties}
                      title={on ? `${brand.name} inclus` : `Ajouter un article ${brand.name}`}
                    >
                      <span
                        className={`cart-brand-dot-logo is-${b}`}
                        style={!brand.logo ? { background: brand.color, color: '#fff' } : undefined}
                      >
                        {brand.logo ? (
                          <img src={brand.logo} alt="" />
                        ) : (
                          <b style={{ fontSize: 9 }}>{brand.shortName.slice(0, 2).toUpperCase()}</b>
                        )}
                      </span>
                      <span>{brand.shortName}</span>
                      {on && <Check size={12} />}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Groupes par marque officielle */}
          {Array.from(brandSet).map((b) => {
            const brand = getBrandOrFallback(b, brandMap);
            const items = cart.filter((item) => byId.get(item.id)?.brand === b);
            const brandCount = items.reduce((s, i) => s + i.qty, 0);
            const brandSub = items.reduce((s, i) => s + i.price * i.qty, 0);
            return (
              <section key={b} className="cart-group">
                <header
                  className="cart-group-head"
                  style={{ background: brand.soft, color: brand.color }}
                >
                  <div className="cart-group-identity">
                    <span
                      className={`cart-group-logo is-${b}`}
                      style={!brand.logo ? { background: brand.color, color: '#fff' } : undefined}
                    >
                      {brand.logo ? (
                        <img src={brand.logo} alt={`Logo ${brand.name}`} />
                      ) : (
                        <b style={{ fontSize: 12 }}>{brand.shortName.slice(0, 2).toUpperCase()}</b>
                      )}
                    </span>
                    <div>
                      <div className="cart-group-title-row">
                        <b>{brand.name}</b>
                        <span className="cart-group-count">
                          {brandCount} article{brandCount > 1 ? 's' : ''}
                        </span>
                      </div>
                      <small>{brand.tagline}</small>
                    </div>
                  </div>
                  <div className="cart-group-right">
                    <strong>{formatFcfa(brandSub)}</strong>
                    <Link href={`/marques/${b}`} className="cart-group-add">
                      + Ajouter
                    </Link>
                  </div>
                </header>

                <div className="cart-group-items">
                  {items.map((item) => {
                    const p = byId.get(item.id);
                    if (!p) return null;
                    const bg = p.bg ?? brand.bg;
                    const specs = productSpecsList(p, item.label);
                    const oldUnit = p.old && p.old > item.price ? p.old : null;
                    const pctOff = oldUnit ? Math.round(((oldUnit - item.price) / oldUnit) * 100) : 0;
                    const lineSaving = oldUnit ? (oldUnit - item.price) * item.qty : 0;
                    const lowThresh = p.lowStockThreshold ?? settings?.defaultLowStockThreshold ?? 12;
                    const stockState = p.preorder
                      ? { label: `Précommande${p.preorderDate ? ` · ${p.preorderDate}` : ''}`, tone: 'pre' }
                      : p.stock <= lowThresh
                        ? { label: `Stock limité · ${p.stock} restants`, tone: 'low' }
                        : { label: 'En stock · Expédié sous 24 h', tone: 'ok' };

                    return (
                      <article key={item.key} className="cart-item">
                        <Link
                          href={`/produits/${p.id}`}
                          className="cart-item-art"
                          style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                        >
                          <ProductArt product={p} size="76%" />
                          {p.badge && (
                            <span className="cart-item-badge" style={{ background: brand.color }}>
                              {p.badge}
                            </span>
                          )}
                        </Link>

                        <div className="cart-item-body">
                          <div className="cart-item-meta-top">
                            <span className="cart-item-cat">{p.cat}</span>
                            <span className="cart-item-sku">Réf. {p.sku ?? p.id.toUpperCase()}</span>
                            <span className={`cart-stock-pill is-${stockState.tone}`}>
                              {stockState.label}
                            </span>
                          </div>

                          <div className="cart-item-head-row">
                            <div>
                              <Link href={`/produits/${p.id}`} className="cart-item-title">
                                <h4>{p.name}</h4>
                              </Link>
                              <p className="cart-item-sub">{p.sub}</p>
                            </div>
                            <div className="cart-item-rating">
                              <RatingStars rating={p.rating} size={12} />
                              <span>
                                {p.rating.toString().replace('.', ',')} ({p.reviews})
                              </span>
                            </div>
                          </div>

                          <div className="cart-item-specs">
                            {specs.map((sp) => (
                              <span key={sp.k} className="cart-spec-chip">
                                <small>{sp.k} :</small> <b>{sp.v}</b>
                              </span>
                            ))}
                          </div>

                          <div className="cart-item-controls">
                            <div className="qty small">
                              <button
                                type="button"
                                onClick={() => updateQty(item.key, -1)}
                                aria-label={`Diminuer la quantité de ${p.name}`}
                              >
                                −
                              </button>
                              <span>{item.qty}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!p.preorder && item.qty >= p.stock) {
                                    notify(`Stock maximum disponible atteint (${p.stock} unités).`);
                                    return;
                                  }
                                  updateQty(item.key, 1);
                                }}
                                aria-label={`Augmenter la quantité de ${p.name}`}
                              >
                                +
                              </button>
                            </div>

                            <Link href={`/produits/${p.id}`} className="remove">
                              Voir fiche
                            </Link>
                            <button
                              type="button"
                              className="remove"
                              onClick={() => saveForLater(item.key)}
                            >
                              <Bookmark size={13} /> Sauvegarder
                            </button>
                            <button
                              type="button"
                              className="remove"
                              onClick={() => removeFromCart(item.key)}
                            >
                              <Trash2 size={14} /> Retirer
                            </button>
                          </div>
                        </div>

                        <div className="cart-item-pricing">
                          <div className="cart-item-line-total">
                            {formatFcfa(item.price * item.qty)}
                          </div>
                          <div className="cart-item-unit-row">
                            <span>{formatFcfa(item.price)} / u</span>
                            {oldUnit && <s>{formatFcfa(oldUnit)}</s>}
                            {pctOff > 0 && <em className="cart-pct-badge">−{pctOff}%</em>}
                          </div>
                          {lineSaving > 0 && (
                            <div className="cart-item-saving">
                              Économie : {formatFcfa(lineSaving)}
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {orphanItems.length > 0 && (
            <section className="cart-group">
              <header className="cart-group-head" style={{ background: 'var(--cream)', color: 'var(--ink)' }}>
                <div className="cart-group-identity">
                  <div>
                    <div className="cart-group-title-row">
                      <b>Articles sélectionnés</b>
                      <span className="cart-group-count">
                        {orphanItems.reduce((s, i) => s + i.qty, 0)} article(s)
                      </span>
                    </div>
                  </div>
                </div>
                <div className="cart-group-right">
                  <strong>{formatFcfa(orphanItems.reduce((s, i) => s + i.price * i.qty, 0))}</strong>
                </div>
              </header>
              <div className="cart-group-items">
                {orphanItems.map((item) => (
                  <article key={item.key} className="cart-item">
                    <div className="cart-item-art" style={{ background: 'var(--cream)' }}>
                      <Package size={28} color="#B08D57" />
                    </div>
                    <div className="cart-item-body">
                      <div className="cart-item-head-row">
                        <div>
                          <h4>{item.label}</h4>
                          <p className="cart-item-sub">Référence {item.id.toUpperCase()}</p>
                        </div>
                      </div>
                      <div className="cart-item-controls">
                        <div className="qty small">
                          <button type="button" onClick={() => updateQty(item.key, -1)}>
                            −
                          </button>
                          <span>{item.qty}</span>
                          <button type="button" onClick={() => updateQty(item.key, 1)}>
                            +
                          </button>
                        </div>
                        <button type="button" className="remove" onClick={() => saveForLater(item.key)}>
                          <Bookmark size={13} /> Sauvegarder
                        </button>
                        <button type="button" className="remove" onClick={() => removeFromCart(item.key)}>
                          <Trash2 size={14} /> Retirer
                        </button>
                      </div>
                    </div>
                    <div className="cart-item-pricing">
                      <div className="cart-item-line-total">{formatFcfa(item.price * item.qty)}</div>
                      <div className="cart-item-unit-row">
                        <span>{formatFcfa(item.price)} / u</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Options de livraison estimée & emballage cadeau signature */}
          <section className="cart-extras-card">
            <div className="cart-extras-head">
              <div>
                <span className="eyebrow">Logistique unifiée</span>
                <h3>Mode de livraison &amp; préparation</h3>
              </div>
              <span className="cart-extras-badge">
                <Package size={13} /> Colis unique multi-marques
              </span>
            </div>

            <div className="cart-ship-grid" role="radiogroup" aria-label="Choisir un mode de livraison">
              {SHIPPING_OPTIONS.map((opt) => {
                const isFree = (opt.free && totals.base >= freeThreshold) || opt.price === 0;
                const cost = isFree ? 0 : opt.price;
                const active = selectedShipId === opt.id;
                return (
                  <label key={opt.id} className={`cart-ship-card ${active ? 'active' : ''}`}>
                    <input
                      type="radio"
                      name="cartShip"
                      checked={active}
                      onChange={() => setSelectedShipId(opt.id)}
                    />
                    <span className="cart-ship-ic">{shipIcon(opt.id)}</span>
                    <div className="cart-ship-info">
                      <b>{opt.t}</b>
                      <small>{opt.d}</small>
                    </div>
                    <span className={`cart-ship-price ${cost === 0 ? 'is-free' : ''}`}>
                      {cost === 0 ? 'Offerte' : formatFcfa(cost)}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="cart-gift-box">
              <label className="cart-gift-toggle">
                <input
                  type="checkbox"
                  checked={giftWrap}
                  onChange={(e) => setGiftWrap(e.target.checked)}
                />
                <span className="cart-gift-ic">
                  <Gift size={16} />
                </span>
                <div>
                  <b>
                    {branding.showName && branding.name
                      ? `Emballage cadeau signature ${branding.name} (Offert)`
                      : 'Emballage cadeau signature (Offert)'}
                  </b>
                  <small>
                    Écrin satiné, carte personnalisée calligraphiée et facture sans prix dans le colis.
                  </small>
                </div>
              </label>

              {giftWrap && (
                <div className="cart-gift-msg-wrap">
                  <textarea
                    rows={2}
                    maxLength={180}
                    value={giftMessage}
                    onChange={(e) => setGiftMessage(e.target.value)}
                    placeholder="Ajoutez votre mot doux ou dédicace (transmis à l'étape de commande)…"
                  />
                  <small>{giftMessage.length} / 180 caractères</small>
                </div>
              )}
            </div>
          </section>

          {savedForLater.length > 0 && (
            <section className="cart-saved-section">
              <div className="cart-section-head">
                <h3>Sauvegardés pour plus tard ({savedForLater.length})</h3>
              </div>
              <div className="cart-saved-grid">
                {savedForLater.map((item) => {
                  const p = byId.get(item.id);
                  if (!p) return null;
                  const brand = getBrandOrFallback(p.brand, brandMap);
                  const bg = p.bg ?? brand.bg;
                  return (
                    <div key={item.key} className="cart-saved-card">
                      <Link
                        href={`/produits/${p.id}`}
                        className="cart-saved-thumb"
                        style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                      >
                        <ProductArt product={p} size="76%" />
                      </Link>
                      <div className="cart-saved-info">
                        <span style={{ color: brand.color }}>{brand.name}</span>
                        <b>{p.name}</b>
                        <small>
                          {item.label} · {formatFcfa(item.price)}
                        </small>
                      </div>
                      <div className="cart-saved-actions">
                        <button
                          type="button"
                          className="btn btn-dark"
                          style={{ padding: '8px 13px', fontSize: 12 }}
                          onClick={() => moveSavedToCart(item.key)}
                        >
                          Remettre
                        </button>
                        <button
                          type="button"
                          className="remove"
                          onClick={() => removeSaved(item.key)}
                          aria-label="Supprimer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {suggestions.length > 0 && (
            <section className="cart-cross-sell">
              <div className="section-head" style={{ marginBottom: 16 }}>
                <div>
                  <div className="eyebrow">Sélection complémentaire</div>
                  <h2>
                    Complétez <span style={{ color: 'var(--gold)' }}>votre look</span>
                  </h2>
                </div>
                <Link href="/look" className="link">
                  Ouvrir le studio Look
                </Link>
              </div>
              <div className="grid four">
                {suggestions.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Colonne récapitulatif ultra-détaillée */}
        <aside className="summary cart-summary">
          <div className="cart-summary-head">
            <h3>Récapitulatif</h3>
            <span className="cart-summary-pill">
              {totals.brands.length} marque{totals.brands.length > 1 ? 's' : ''}
            </span>
          </div>

          {totalSavings > 0 && (
            <div className="savings-banner" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={15} />
              <span>
                Économie totale : <b>{formatFcfa(totalSavings)}</b> sur cette commande
              </span>
            </div>
          )}

          <div className="cart-summary-lines">
            <div className="sum-row">
              <span>
                Sous-total ({totals.count} article{totals.count > 1 ? 's' : ''})
              </span>
              <span>{formatFcfa(totals.sub)}</span>
            </div>
            {catalogDiscountTotal > 0 && (
              <div className="sum-row disc">
                <span>Remises catalogue incluses</span>
                <span>−{formatFcfa(catalogDiscountTotal)}</span>
              </div>
            )}
            {totals.look > 0 && (
              <div className="sum-row disc">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Sparkles size={13} /> Look complet (−{lookPct} %)
                </span>
                <span>−{formatFcfa(totals.look)}</span>
              </div>
            )}
            {totals.promo > 0 && (
              <div className="sum-row disc">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Tag size={13} /> Code {appliedPromo || 'BIENVENUE'}
                  <button
                    type="button"
                    className="cart-promo-remove"
                    onClick={() => {
                      setAppliedPromo(null);
                      setPromoInput('');
                      notify('Code promo retiré');
                    }}
                    aria-label="Retirer le code promo"
                  >
                    ×
                  </button>
                </span>
                <span>−{formatFcfa(totals.promo)}</span>
              </div>
            )}
            <div className="sum-row">
              <span>Livraison ({selectedShipOption.t})</span>
              <span>{totals.ship ? formatFcfa(totals.ship) : 'Offerte'}</span>
            </div>
            {giftWrap && (
              <div className="sum-row disc">
                <span>Emballage cadeau signature</span>
                <span>Offert</span>
              </div>
            )}
          </div>

          <div className="sum-row sum-total">
            <span>Total TTC</span>
            <span>{formatFcfa(totals.total)}</span>
          </div>

          <div className="cart-summary-perks">
            <div>
              <span>
                <Award size={13} /> Club Fidélité
              </span>
              <b>+{earnedPoints} points offerts</b>
            </div>
            {totals.total >= 60000 && (
              <div>
                <span>
                  <Sparkles size={13} /> Paiement 3× sans frais
                </span>
                <b>3 × {formatFcfa(Math.ceil(totals.total / 3))}</b>
              </div>
            )}
          </div>

          <form className="promo" onSubmit={handlePromoSubmit}>
            <input
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value)}
              placeholder="Code promo ou carte cadeau"
              aria-label="Code promo"
            />
            <button type="submit">OK</button>
          </form>

          {activePromoChips.length > 0 ? (
            <div className="cart-promo-chips">
              {activePromoChips.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  className={`cart-promo-chip ${appliedPromo === pr.code ? 'active' : ''}`}
                  onClick={() => applyPromoCode(pr.code)}
                >
                  <Tag size={11} /> <b>{pr.code}</b> · {pr.name}
                </button>
              ))}
            </div>
          ) : (
            <p className="hint">
              Essayez le code{' '}
              <button
                type="button"
                className="link"
                onClick={() => applyPromoCode('BIENVENUE')}
              >
                <b>BIENVENUE</b>
              </button>{' '}
              (−3 000 FCFA)
            </p>
          )}

          <Link href={checkoutHref} className="btn btn-dark btn-block" style={{ marginTop: 14 }}>
            <Lock size={15} /> Passer commande · {formatFcfa(totals.total)}{' '}
            <ArrowRight size={16} />
          </Link>

          <Link
            href="/look"
            className="btn btn-outline btn-block"
            style={{ marginTop: 8, padding: '11px 16px', fontSize: 12.5 }}
          >
            <Sparkles size={14} /> Optimiser mon look (−{lookPct} %)
          </Link>

          <div style={{ marginTop: 14 }}>
            <PaymentSecurityBadges variant="light" showHeader showTrustRow />
          </div>

          <div className="cart-reassurance-grid">
            <div>
              <Truck size={14} />
              <span>1 seul colis assuré &amp; suivi en temps réel</span>
            </div>
            <div>
              <RefreshCw size={14} />
              <span>Échange pointure Mô Sandales offert 30 j</span>
            </div>
            <div>
              <ShieldCheck size={14} />
              <span>Cheveux 100 % humains &amp; épices certifiées bio</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
