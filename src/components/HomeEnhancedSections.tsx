'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  Crown,
  Flame,
  Gift,
  HelpCircle,
  MessageCircle,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { getBrandOrFallback } from '@/lib/brands';
import {
  FREE_SHIPPING_THRESHOLD,
  defaultSelection,
  formatFcfa,
  priceFrom,
  unitPrice,
  variantLabel,
} from '@/lib/pricing';
import type { CuratedLook, Product } from '@/lib/types';
import { useMarketplace } from './MarketplaceContext';
import { ProductArt } from './ProductArt';
import { AnimatedCounter, ScrollReveal } from './ScrollReveal';

/* ============================================================================
 * 1. MAISON STATS BAND (Animated Executive Key Numbers)
 * ========================================================================== */
export function MaisonStatsBand({
  productCount,
  lookDiscountPct,
  reviewsCount,
}: {
  productCount: number;
  lookDiscountPct: number;
  reviewsCount: number;
}) {
  return (
    <ScrollReveal variant="up">
      <section className="home-section-slot" aria-label="Chiffres clés de la Maison Rak Group">
        <div className="container">
          <div className="home-section-frame home-section-frame-tight">
            <div className="home-stats-band">
          <div className="home-stat-item">
            <span className="eyebrow" style={{ color: '#E2C48B' }}>
              Satisfaction vérifiée
            </span>
            <b>
              <AnimatedCounter end={4.8} decimals={1} suffix="/5" />
            </b>
            <small>
              <AnimatedCounter end={reviewsCount} suffix="+" /> avis authentiques
            </small>
          </div>

          <div className="home-stat-item">
            <span className="eyebrow" style={{ color: '#E2C48B' }}>
              Maisons réunies
            </span>
            <b>
              <AnimatedCounter end={3} /> Univers
            </b>
            <small>
              <AnimatedCounter end={productCount} /> créations curatées
            </small>
          </div>

          <div className="home-stat-item">
            <span className="eyebrow" style={{ color: '#E2C48B' }}>
              Privilège Look complet
            </span>
            <b>
              −<AnimatedCounter end={lookDiscountPct} suffix=" %" />
            </b>
            <small>Automatique dès 3 marques</small>
          </div>

          <div className="home-stat-item">
            <span className="eyebrow" style={{ color: '#E2C48B' }}>
              Expédition soignée
            </span>
            <b>24–72 h</b>
            <small>Offerte dès {formatFcfa(FREE_SHIPPING_THRESHOLD)}</small>
          </div>
        </div>
        </div>
        </div>
      </section>
    </ScrollReveal>
  );
}

/* ============================================================================
 * 2. INTERACTIVE RITUAL BUILDER (Le Rituel De la Tête aux Pieds)
 * ========================================================================== */
export function InteractiveRitualBuilder({
  looks,
  products,
  lookDiscountRate,
}: {
  looks: CuratedLook[];
  products: Product[];
  lookDiscountRate: number;
}) {
  const { addToCart, openCartDrawer, notify, brandMap } = useMarketplace();
  const [selectedSlug, setSelectedSlug] = useState<string>(looks[0]?.slug ?? 'soiree');

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const fallbackHair = products.find((p) => p.brand === 'hair') ?? products[0];
  const fallbackEssence = products.find((p) => p.brand === 'essence') ?? products[0];
  const fallbackSandale = products.find((p) => p.brand === 'sandale') ?? products[0];

  const activeLook =
    looks.find((l) => l.slug === selectedSlug) ?? looks[0] ?? null;

  const ritualItems = useMemo(() => {
    const hair = (activeLook && byId.get(activeLook.hairId)) || fallbackHair;
    const essence = (activeLook && byId.get(activeLook.essenceId)) || fallbackEssence;
    const sandale = (activeLook && byId.get(activeLook.sandaleId)) || fallbackSandale;
    return [
      { step: '01', zone: 'La Tête', brand: getBrandOrFallback('hair', brandMap), product: hair },
      { step: '02', zone: 'Le Sillage', brand: getBrandOrFallback('essence', brandMap), product: essence },
      { step: '03', zone: 'Les Pieds', brand: getBrandOrFallback('sandale', brandMap), product: sandale },
    ].filter((item): item is { step: string; zone: string; brand: ReturnType<typeof getBrandOrFallback>; product: Product } =>
      Boolean(item.product)
    );
  }, [activeLook, byId, fallbackEssence, fallbackHair, fallbackSandale, brandMap]);

  const rawTotal = ritualItems.reduce(
    (sum, entry) => sum + unitPrice(entry.product, defaultSelection(entry.product)),
    0
  );
  const discount = Math.round(rawTotal * lookDiscountRate);
  const netTotal = Math.max(0, rawTotal - discount);
  const lookPct = Math.round(lookDiscountRate * 100);

  function addFullRitualToCart() {
    if (ritualItems.length === 0) return;
    for (const entry of ritualItems) {
      const sel = defaultSelection(entry.product);
      const label = variantLabel(entry.product, sel);
      const price = unitPrice(entry.product, sel);
      addToCart(
        {
          key: `${entry.product.id}|${label}`,
          id: entry.product.id,
          name: entry.product.name,
          brand: entry.product.brand,
          label,
          price,
          qty: 1,
        },
        true
      );
    }
    notify(`Look complet « ${activeLook?.name ?? 'Signature'} » ajouté (−${lookPct} % appliqués).`, true);
    openCartDrawer();
  }

  if (ritualItems.length === 0) return null;

  return (
    <ScrollReveal variant="up">
      <section className="home-section-slot home-ritual-section">
        <div className="container">
          <div className="home-section-frame">
          <div className="section-head">
            <div>
              <h2>
                Votre rituel d&apos;allure, selon l&apos;occasion
              </h2>
            </div>
            <Link href={`/look${activeLook ? `?preset=${activeLook.slug}` : ''}`} className="link">
              Ouvrir l&apos;atelier complet →
            </Link>
          </div>

          {looks.length > 0 && (
            <div className="home-ritual-tabs" role="tablist" aria-label="Choisir une occasion">
              {looks.map((lk) => (
                <button
                  key={lk.id}
                  type="button"
                  role="tab"
                  aria-selected={activeLook?.slug === lk.slug}
                  className={`home-ritual-tab${activeLook?.slug === lk.slug ? ' active' : ''}`}
                  onClick={() => setSelectedSlug(lk.slug)}
                >
                  <span>{lk.name}</span>
                  <small>{lk.occasion}</small>
                </button>
              ))}
            </div>
          )}

          <div key={activeLook?.slug ?? 'default'} className="home-ritual-grid">
            <div className="home-ritual-steps">
              {ritualItems.map((entry, idx) => {
                const p = entry.product;
                const bg = p.bg ?? entry.brand.bg;
                const sel = defaultSelection(p);
                const price = unitPrice(p, sel);
                return (
                  <Link
                    key={`${p.id}-${idx}`}
                    href={`/produits/${p.id}`}
                    className="home-ritual-card"
                    style={{ '--brand-c': entry.brand.color } as React.CSSProperties}
                  >
                    <div className="home-ritual-step-head">
                      <span className="home-step-dot" style={{ background: entry.brand.color }} aria-hidden="true" />
                      <div>
                        <small style={{ color: entry.brand.color }}>{entry.brand.name}</small>
                        <b>{entry.zone}</b>
                      </div>
                    </div>

                    <div
                      className="home-ritual-art"
                      style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                    >
                      <ProductArt product={p} size="76%" />
                    </div>

                    <div className="home-ritual-card-foot">
                      <b>{p.name}</b>
                      <small className="muted">{variantLabel(p, sel)}</small>
                      <span className="home-ritual-price">{formatFcfa(price)}</span>
                    </div>
                  </Link>
                );
              })}
            </div>

            <aside className="home-ritual-summary">
              <h3>Look {activeLook?.name ?? 'Rak Group'}</h3>
              <p>{activeLook?.description ?? 'Un trio pensé pour rayonner en une seule commande.'}</p>

              <div className="home-ritual-calc">
                <div>
                  <span>Total séparé</span>
                  <s>{formatFcfa(rawTotal)}</s>
                </div>
                <div className="disc">
                  <span>Remise Look complet (−{lookPct} %)</span>
                  <b>−{formatFcfa(discount)}</b>
                </div>
                <div className="total">
                  <span>Prix du trio</span>
                  <b>{formatFcfa(netTotal)}</b>
                </div>
              </div>

              <button type="button" className="btn btn-gold" onClick={addFullRitualToCart}>
                <ShoppingBag size={16} /> Ajouter le trio au panier
              </button>
              <Link
                href={`/look${activeLook ? `?preset=${activeLook.slug}` : ''}`}
                className="home-ritual-custom-link"
              >
                Personnaliser chaque pièce <ArrowRight size={14} />
              </Link>
            </aside>
          </div>
        </div>
        </div>
      </section>
    </ScrollReveal>
  );
}

/* ============================================================================
 * 3. LIMITED EDITIONS & PRESTIGE SPOTLIGHT
 * ========================================================================== */
export function LimitedEditionsSpotlight({ products }: { products: Product[] }) {
  const { addToCart, openCartDrawer, brandMap } = useMarketplace();

  const featuredList = useMemo(() => {
    const priorityIds = ['s5', 'e5', 'h1', 's6'];
    const picked: Product[] = [];
    for (const id of priorityIds) {
      const found = products.find((p) => p.id === id);
      if (found) picked.push(found);
    }
    for (const p of products) {
      if (picked.length >= 4) break;
      if (!picked.some((x) => x.id === p.id) && (p.limited || p.cat === 'Coffrets' || p.badge)) {
        picked.push(p);
      }
    }
    return picked.slice(0, 4);
  }, [products]);

  const [activeId, setActiveId] = useState<string>(featuredList[0]?.id ?? '');
  const activeProduct = featuredList.find((p) => p.id === activeId) ?? featuredList[0];

  if (!activeProduct) return null;

  const brand = getBrandOrFallback(activeProduct.brand, brandMap);
  const bg = activeProduct.bg ?? brand.bg;
  const sel = defaultSelection(activeProduct);
  const currentPrice = unitPrice(activeProduct, sel);
  const label = variantLabel(activeProduct, sel);
  const limitedTotal = activeProduct.limited?.total ?? Math.max(activeProduct.stock + 12, 30);
  const limitedLeft = activeProduct.limited?.left ?? activeProduct.stock;
  const scarcityPct = Math.max(12, Math.min(100, Math.round((limitedLeft / limitedTotal) * 100)));

  return (
    <ScrollReveal variant="up">
      <section className="home-section-slot home-limited-section">
        <div className="container">
          <div className="home-section-frame">
          <div className="section-head">
            <div>
              <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Flame size={13} color="#7A3E5C" /> Pièces numérotées &amp; Écrins
              </div>
              <h2>Séries limitées &amp; éditions d&apos;exception</h2>
            </div>
            <Link href="/recherche" className="link">
              Voir toutes les éditions →
            </Link>
          </div>

          <div className="home-limited-grid">
            <div key={activeProduct.id} className="home-limited-feature">
              <div
                className="home-limited-visual"
                style={{ background: `linear-gradient(155deg, ${bg[0]}, ${bg[1]})` }}
              >
                <span className="home-limited-pulse">
                  <Crown size={12} /> {activeProduct.limited?.no ? `Série ${activeProduct.limited.no}` : activeProduct.badge ?? 'Édition Maison'}
                </span>
                <div className="home-limited-art-float">
                  <ProductArt product={activeProduct} size="82%" />
                </div>
              </div>

              <div className="home-limited-body">
                <span className="ux-brand-chip" style={{ background: brand.soft, color: brand.color }}>
                  {brand.name} · {activeProduct.cat}
                </span>
                <h3>{activeProduct.name}</h3>
                <p className="muted">{activeProduct.desc}</p>

                <div className="home-scarcity-box">
                  <div className="home-scarcity-top">
                    <span>Disponibilité atelier</span>
                    <b>
                      {limitedLeft} pièce{limitedLeft > 1 ? 's' : ''} restante{limitedLeft > 1 ? 's' : ''}
                    </b>
                  </div>
                  <div className="home-scarcity-track">
                    <span style={{ width: `${scarcityPct}%`, background: brand.color }} />
                  </div>
                </div>

                <div className="home-limited-foot">
                  <div>
                    <small className="muted" style={{ display: 'block', fontSize: 11.5 }}>
                      Configuration : {label}
                    </small>
                    <b className="home-limited-price">{formatFcfa(currentPrice)}</b>
                  </div>
                  <div className="home-limited-btns">
                    <button
                      type="button"
                      className="btn btn-dark"
                      onClick={() => {
                        addToCart({
                          key: `${activeProduct.id}|${label}`,
                          id: activeProduct.id,
                          label,
                          price: currentPrice,
                          qty: 1,
                        });
                        openCartDrawer();
                      }}
                    >
                      <ShoppingBag size={15} /> Ajouter
                    </button>
                    <Link href={`/produits/${activeProduct.id}`} className="btn btn-outline">
                      Fiche complète
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            <div className="home-limited-picker">
              {featuredList.map((p) => {
                const b = getBrandOrFallback(p.brand, brandMap);
                const pBg = p.bg ?? b.bg;
                const isSelected = p.id === activeProduct.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`home-limited-option${isSelected ? ' active' : ''}`}
                    onClick={() => setActiveId(p.id)}
                  >
                    <div
                      className="home-limited-thumb"
                      style={{ background: `linear-gradient(150deg, ${pBg[0]}, ${pBg[1]})` }}
                    >
                      <ProductArt product={p} size="78%" />
                    </div>
                    <div className="home-limited-option-info">
                      <small style={{ color: b.color }}>{b.name}</small>
                      <b>{p.name}</b>
                      <span>{formatFcfa(priceFrom(p))}</span>
                    </div>
                    <ArrowRight size={15} className="home-limited-arrow" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        </div>
      </section>
    </ScrollReveal>
  );
}

/* ============================================================================
 * 4. SAVOIR-FAIRE EDITORIAL BENTO GRID
 * ========================================================================== */
export function SavoirFaireBentoSection() {
  const { openAdviceModal, openSizeGuide } = useMarketplace();

  return (
    <ScrollReveal variant="up">
      <section className="home-section-slot home-bento-section">
        <div className="container">
          <div className="home-section-frame">
          <div className="section-head">
            <div>
              <div className="eyebrow">Atelier &amp; Transparence</div>
              <h2>Savoir-faire d&apos;exception &amp; accompagnement</h2>
            </div>
            <Link href="/maison" className="link">
              Découvrir la Maison Rak →
            </Link>
          </div>

          <div className="home-bento-grid">
            <div className="home-bento-card home-bento-tall">
              <img src="/images/brands/essence.png" alt="Parfumerie Rak'Essence" />
              <div className="home-bento-overlay" />
              <div className="home-bento-content">
                <span className="home-bento-tag" style={{ background: getBrandOrFallback('essence').color }}>
                  Rak&apos;Essence
                </span>
                <h3>Sillages haute concentration</h3>
                <p>
                  Notes de tête, de cœur et de fond détaillées sur chaque création pour choisir
                  votre signature olfactive sans hésiter.
                </p>
                <Link href="/marques/essence" className="home-bento-link">
                  Explorer les parfums <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            <div className="home-bento-card">
              <img src="/images/brands/hair.png" alt="Coiffures Rak'hair" />
              <div className="home-bento-overlay" />
              <div className="home-bento-content">
                <span className="home-bento-tag" style={{ background: getBrandOrFallback('hair').color }}>
                  Rak&apos;hair · Service Conseil
                </span>
                <h3>Longueur &amp; densité certifiées</h3>
                <p>
                  150 %, 180 % ou 250 % — nos expertes vous guident gratuitement sous 24 h.
                </p>
                <button
                  type="button"
                  className="home-bento-btn"
                  onClick={() => openAdviceModal()}
                >
                  <MessageCircle size={14} /> Demander un conseil gratuit
                </button>
              </div>
            </div>

            <div className="home-bento-card">
              <img src="/images/brands/sandale.png" alt="Chaussures Mô Sandales" />
              <div className="home-bento-overlay" />
              <div className="home-bento-content">
                <span className="home-bento-tag" style={{ background: getBrandOrFallback('sandale').color }}>
                  Mô Sandales · Sur-mesure
                </span>
                <h3>Pointure juste &amp; échange offert</h3>
                <p>
                  Mesurez votre pied en cm avec notre calculateur instantané EU / UK / US.
                </p>
                <button type="button" className="home-bento-btn" onClick={openSizeGuide}>
                  <Ruler size={14} /> Ouvrir le guide pointures
                </button>
              </div>
            </div>

            <div className="home-bento-card home-bento-concierge">
              <img src="/images/products/e5.png" alt="Coffret cadeau signature Rak Group" />
              <div className="home-bento-overlay home-bento-overlay-strong" />
              <div className="home-bento-concierge-inner">
                <h3>Écrin cadeau &amp; carte manuscrite</h3>
                <p>
                  Option emballage premium disponible dans votre panier unique, avec suivi en temps
                  réel et points fidélité cumulés.
                </p>
                <div className="home-bento-perks">
                  <span>
                    <ShieldCheck size={14} color="#52B79A" /> Paiement protégé 3-D Secure &amp; Mobile Money
                  </span>
                  <span>
                    <Truck size={14} color="#E2C48B" /> Suivi centralisé pour nos 4 univers
                  </span>
                  <span>
                    <Gift size={14} color="#C77DA0" /> Pack découverte remboursé en bon d&apos;achat
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
        </div>
      </section>
    </ScrollReveal>
  );
}

/* ============================================================================
 * 5. PRIVILEGE LOYALTY SIMULATOR + EXPRESS ANIMATED FAQ
 * ========================================================================== */
const EXPRESS_FAQS = [
  {
    q: 'Comment fonctionne la remise −10 % Look complet ?',
    a: "Dès que votre panier réunit au moins un article de chacune des trois maisons (Rak'Essence, Rak Hair et Mo Sandale), la remise de 10 % s'applique automatiquement au total, en une seule transaction.",
  },
  {
    q: 'Quels sont les délais et frais de livraison ?',
    a: 'La livraison à domicile (2 à 3 jours ouvrés) et le point relais sont offerts dès 40 000 FCFA. Une option Express 24 h est disponible pour toute commande validée avant 13 h, ainsi que le retrait en boutique prêt en 2 h.',
  },
  {
    q: 'Puis-je échanger une paire Mo Sandale si la pointure ne convient pas ?',
    a: "Oui. Si la pointure ne convient pas, le premier échange de pointure est simplifié et offert sur présentation de la paire non portée en extérieur.",
  },
  {
    q: 'Comment recevoir un avis personnalisé avant de commander une perruque Rak Hair ?',
    a: 'Cliquez sur « Conseil Rak Hair » à tout moment depuis le menu ou une fiche produit : nos spécialistes vous conseillent sur la texture, la longueur et la densité sous 24 h ouvrées par WhatsApp, visio ou e-mail.',
  },
  {
    q: 'Quels moyens de paiement acceptez-vous ?',
    a: 'Vous réglez vos trois univers en un seul paiement sécurisé via Mobile Money (Orange Money, Wave, MTN MoMo), Carte bancaire (Visa, Mastercard 3-D Secure), PayPal ou paiement en 3× sans frais dès 60 000 FCFA.',
  },
];

export function PrivilegeClubAndFaqSection({
  loyaltyFcfaPerPoint,
  lookDiscountPct,
}: {
  loyaltyFcfaPerPoint: number;
  lookDiscountPct: number;
}) {
  const { notify } = useMarketplace();
  const [simAmount, setSimAmount] = useState(120000);
  const [vipEmail, setVipEmail] = useState('');
  const [vipJoined, setVipJoined] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);

  const earnedPoints = Math.max(1, Math.floor(simAmount / Math.max(100, loyaltyFcfaPerPoint)));
  const lookSaving = Math.round(simAmount * (lookDiscountPct / 100));
  const tier =
    simAmount >= 180000
      ? 'Cercle Or · Livraison VIP & Accès Flash prioritaire'
      : simAmount >= 80000
        ? 'Ambassadrice · Avantages multi-marques activés'
        : 'Initiée · Cumul points dès le 1er franc';

  function handleVipSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!vipEmail.trim()) return;
    setVipJoined(true);
    setVipEmail('');
    notify('Bienvenue dans le Cercle Privilège Rak Group.');
  }

  return (
    <ScrollReveal variant="up">
      <section className="home-section-slot home-club-section">
        <div className="container">
          <div className="home-section-frame">
            <div className="home-club-grid">
            {/* Left: Interactive Loyalty & Cercle Prive Card */}
            <div className="home-club-card">
              <div className="eyebrow" style={{ color: '#E2C48B', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Award size={13} /> Club Privilège Unifié
              </div>
              <h3>Simulez vos avantages fidélité</h3>
              <p>
                Chaque franc dépensé dans l&apos;un de nos trois univers crédite votre compte
                unique Rak Group.
              </p>

              <div className="home-sim-box">
                <div className="home-sim-head">
                  <span>Montant de commande estimé</span>
                  <b>{formatFcfa(simAmount)}</b>
                </div>
                <input
                  type="range"
                  min={25000}
                  max={350000}
                  step={5000}
                  value={simAmount}
                  onChange={(e) => setSimAmount(Number(e.target.value))}
                  aria-label="Simuler un montant de commande en FCFA"
                  className="home-sim-range"
                />

                <div className="home-sim-results">
                  <div>
                    <small>Points crédités</small>
                    <b>+{earnedPoints} pts</b>
                  </div>
                  <div>
                    <small>Économie Look −{lookDiscountPct} %</small>
                    <b>{formatFcfa(lookSaving)}</b>
                  </div>
                  <div>
                    <small>Livraison domicile</small>
                    <b>{simAmount >= FREE_SHIPPING_THRESHOLD ? 'Offerte' : '3 000 FCFA'}</b>
                  </div>
                </div>
                <div className="home-sim-tier">
                  <Sparkles size={13} color="#E2C48B" />
                  <span>{tier}</span>
                </div>
              </div>

              <form className="home-vip-form" onSubmit={handleVipSubmit}>
                <input
                  type="email"
                  required
                  value={vipEmail}
                  onChange={(e) => setVipEmail(e.target.value)}
                  placeholder="Votre e-mail pour les ventes privées…"
                  aria-label="Votre e-mail pour rejoindre le Cercle Privilège"
                />
                <button type="submit" className="btn btn-gold">
                  {vipJoined ? (
                    <>
                      <Check size={15} /> Inscrite
                    </>
                  ) : (
                    'Rejoindre le cercle'
                  )}
                </button>
              </form>
            </div>

            {/* Right: Animated Express FAQ */}
            <div className="home-faq-card">
              <div className="home-faq-head">
                <div>
                  <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <HelpCircle size={13} color="#7A3E5C" /> Questions fréquentes
                  </div>
                  <h3>Tout comprendre en un coup d&apos;œil</h3>
                </div>
                <Link href="/aide" className="link">
                  Centre d&apos;aide →
                </Link>
              </div>

              <div className="home-faq-list">
                {EXPRESS_FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q} className={`home-faq-item${isOpen ? ' is-open' : ''}`}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        className="home-faq-trigger"
                        onClick={() => setOpenFaq((cur) => (cur === idx ? -1 : idx))}
                      >
                        <span>{item.q}</span>
                        <ChevronDown size={16} className="home-faq-chev" />
                      </button>
                      <div className="home-faq-panel">
                        <div className="home-faq-answer">{item.a}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        </div>
      </section>
    </ScrollReveal>
  );
}
