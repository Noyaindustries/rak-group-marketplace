'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  Check,
  Heart,
  HelpCircle,
  MessageCircle,
  RefreshCw,
  Ruler,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { ProductArt } from '@/components/ProductArt';
import { ProductCard } from '@/components/ProductCard';
import { PaymentSecurityBadges } from '@/components/PaymentSecurityBadges';
import { RatingStars } from '@/components/RatingStars';
import { useMarketplace } from '@/components/MarketplaceContext';
import { REVIEWS_BY_BRAND } from '@/data/seed';
import { getBrandOrFallback } from '@/lib/brands';
import { formatFcfa, unitPrice, variantLabel } from '@/lib/pricing';
import type { Product, ProductReview, StoreSettings, VariantSelection } from '@/lib/types';

const BRAND_QA: Record<string, Array<{ q: string; a: string }>> = {
  essence: [
    {
      q: 'Comment prolonger la tenue du sillage toute la journée ?',
      a: 'Vaporisez sur une peau hydratée (idéalement après une huile sèche parfumée) sur les points de pulsation sans frotter.',
    },
    {
      q: 'Puis-je retourner le flacon s’il ne me convient pas ?',
      a: 'Le retour est accepté sous 14 jours si le flacon est non ouvert et son scellé intact.',
    },
  ],
  hair: [
    {
      q: 'Les mèches peuvent-elles être colorées ou lissées à chaud ?',
      a: 'Oui, nos gammes 100 % cheveux humains Remy supportent le coiffage à chaud (avec protecteur thermique) et la coloration professionnelle.',
    },
    {
      q: 'Comment mesurer mon tour de tête avant de commander ?',
      a: 'Utilisez un mètre ruban souple en partant du front, au-dessus des oreilles jusqu’à la nuque. Nos conseillères vous guident gratuitement sous 24 h.',
    },
  ],
  sandale: [
    {
      q: 'L’échange de pointure est-il vraiment gratuit ?',
      a: 'Oui, Mô Sandales offre l’échange de pointure pendant 30 jours avec réservation immédiate de la nouvelle taille.',
    },
    {
      q: 'Que signifie la numérotation sur les séries limitées ?',
      a: 'Chaque paire est gravée et produite en quantité restreinte (ex. 150 exemplaires) avec un maximum de 2 paires par cliente.',
    },
  ],
  epices: [
    {
      q: 'Vos épices contiennent-elles du sel, des colorants ou des conservateurs ?',
      a: 'Non, toutes les créations Vos Épices 100% BIO by Rak’ne sont 100 % pures, issues de l’agriculture biologique, sans sel ajouté ni additif.',
    },
    {
      q: 'Comment préserver la fraîcheur après ouverture ?',
      a: 'Refermez soigneusement le pot en verre hermétique et conservez-le dans un endroit sec, à l’abri de la lumière directe et de la chaleur.',
    },
  ],
};

export function ProductDetailClient({
  product,
  complements,
  initialReviews = [],
  settings,
}: {
  product: Product;
  complements: Product[];
  initialReviews?: ProductReview[];
  settings?: StoreSettings;
}) {
  const { favs, toggleFav, addToCart, notify, openSizeGuide, openAdviceModal, brandMap } = useMarketplace();
  const brand = getBrandOrFallback(product.brand, brandMap);

  const [sel, setSel] = useState<VariantSelection>({
    v: 0,
    len: 0,
    o2: 0,
    size: null,
  });
  const [qty, setQty] = useState(1);
  const [thumb, setThumb] = useState(0);
  const [tab, setTab] = useState<'desc' | 'specs' | 'ship' | 'reviews' | 'qa'>('desc');
  const [sizeError, setSizeError] = useState('');
  const [showStickyBar, setShowStickyBar] = useState(false);

  const [dbReviews, setDbReviews] = useState<ProductReview[]>(initialReviews);
  const [ratingFilter, setRatingFilter] = useState<number | 'all'>('all');
  const [reviewForm, setReviewForm] = useState({ n: '', r: 5, t: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  const [restockTarget, setRestockTarget] = useState<string | null>(
    product.stock === 0 ? 'Produit complet' : null
  );
  const [restockEmail, setRestockEmail] = useState('');
  const [restockSent, setRestockSent] = useState(false);

  const [qaList, setQaList] = useState<Array<{ q: string; a: string }>>(
    BRAND_QA[product.brand] ?? []
  );
  const [questionInput, setQuestionInput] = useState('');
  const addRowRef = useRef<HTMLDivElement>(null);

  const maxLimitedQty = product.limited ? settings?.limitedMaxQtyPerCustomer ?? 2 : 99;

  useEffect(() => {
    const el = addRowRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const bg = product.bg ?? brand.bg;
  const transforms = [
    'scale(1)',
    'scale(1.18)',
    'scale(1.3)',
    'scale(1.12)',
  ];
  const origins = [
    'center center',
    'center top',
    'center bottom',
    'left center',
  ];
  const angles = [160, 200, 120, 240];
  const currentPrice = unitPrice(product, sel);
  const isFav = favs.includes(product.id);

  async function submitRestockAlert(e: React.FormEvent) {
    e.preventDefault();
    if (!restockEmail.trim() || !restockTarget) return;
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add_alert',
        productId: product.id,
        variantLabel: restockTarget,
        email: restockEmail.trim(),
      }),
    });
    if (res.ok) {
      setRestockSent(true);
      setRestockEmail('');
      notify(`Alerte enregistrée pour ${restockTarget}.`);
    }
  }

  async function handleShare() {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, text: product.sub, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      notify('Lien de la fiche produit copié.');
    } catch {
      notify('Lien prêt à partager.');
    }
  }

  function handleAdd() {
    if (product.stock <= 0) {
      notify('Produit en rupture : inscrivez-vous à l’alerte retour en stock.');
      return;
    }
    if (product.sizes && !sel.size) {
      setSizeError('Veuillez choisir votre pointure avant d’ajouter au panier.');
      return;
    }
    setSizeError('');
    const label = variantLabel(product, sel);
    addToCart({
      key: `${product.id}|${label}`,
      id: product.id,
      name: product.name,
      brand: product.brand,
      label,
      price: currentPrice,
      qty: Math.min(qty, maxLimitedQty),
    });
  }

  return (
    <div className="container">
      <div className="breadcrumb">
        <Link href="/">Accueil</Link> / <Link href={`/marques/${product.brand}`}>{brand.name}</Link> /{' '}
        {product.cat} / <span style={{ color: 'var(--ink)' }}>{product.name}</span>
      </div>

      <div className="pdp">
        <div className="gallery">
          <div
            className="gallery-main"
            style={{ background: `linear-gradient(${angles[thumb]}deg, ${bg[0]}, ${bg[1]})` }}
          >
            {product.badge && (
              <span className={`tag ${product.limited ? 'limited' : ''}`}>{product.badge}</span>
            )}
            <ProductArt
              product={product}
              transform={transforms[thumb]}
              transformOrigin={origins[thumb]}
            />
          </div>
          <div className="thumbs">
            {transforms.map((tf, i) => (
              <button
                key={i}
                type="button"
                className={`thumb ${thumb === i ? 'active' : ''}`}
                style={{ background: `linear-gradient(${angles[i]}deg, ${bg[0]}, ${bg[1]})` }}
                onClick={() => setThumb(i)}
                aria-label={`Vue ${i + 1}`}
              >
                <ProductArt product={product} transform={tf} transformOrigin={origins[i]} />
              </button>
            ))}
          </div>
        </div>

        <div className="pdp-info">
          <Link
            href={`/marques/${product.brand}`}
            className="brand-pill"
            style={{ background: brand.soft, color: brand.color }}
          >
            {brand.name} · {product.cat}
          </Link>
          <h1>{product.name}</h1>
          <div className="pdp-sub">{product.sub}</div>

          <div className="rating-row">
            {product.reviews > 0 || dbReviews.length > 0 ? (
              <>
                <RatingStars rating={product.rating} />
                <span>
                  {product.rating.toString().replace('.', ',')} ·{' '}
                  <button type="button" className="link" onClick={() => setTab('reviews')}>
                    {Math.max(product.reviews, dbReviews.length)} avis vérifiés
                  </button>
                </span>
              </>
            ) : (
              <button type="button" className="link" onClick={() => setTab('reviews')}>
                Aucun avis pour le moment · Donner votre avis
              </button>
            )}
          </div>

          <div className="pdp-price">
            {formatFcfa(currentPrice)}
            {product.old && <s>{formatFcfa(product.old)}</s>}
          </div>
          <div className="tax">
            TTC · Livraison offerte dès {formatFcfa(settings?.freeShippingThreshold ?? 40000)} ·{' '}
            {product.preorder
              ? `Précommande (${product.preorderDate || 'sous 10 jours'})`
              : product.stock > 0
                ? `Stock : ${product.stock} unités`
                : 'Momentanément épuisé'}
          </div>

          {product.brand === 'essence' && product.notes && product.variants && (
            <>
              <div className="specs">
                <div className="spec">
                  <span>Famille</span>
                  <b>{product.family}</b>
                </div>
                <div className="spec">
                  <span>Tenue</span>
                  <b>{product.tenue}</b>
                </div>
                <div className="spec">
                  <span>Sillage</span>
                  <b>{product.sillage}</b>
                </div>
              </div>
              <div className="pyramid">
                <div className="tier" style={{ background: brand.soft }}>
                  <span style={{ color: brand.color }}>Tête</span>
                  {product.notes.top}
                </div>
                <div className="tier" style={{ background: brand.soft }}>
                  <span style={{ color: brand.color }}>Cœur</span>
                  {product.notes.heart}
                </div>
                <div className="tier" style={{ background: brand.soft }}>
                  <span style={{ color: brand.color }}>Fond</span>
                  {product.notes.base}
                </div>
              </div>
              <div className="pdp-gauges">
                <div className="pdp-gauge">
                  <span className="eyebrow">Tenue · {product.tenue}</span>
                  <div className="pdp-gauge-dots">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <i
                        key={n}
                        className={n <= (product.tenue?.includes('8') ? 5 : product.tenue?.includes('6') ? 4 : 3) ? 'on' : ''}
                      />
                    ))}
                  </div>
                </div>
                <div className="pdp-gauge">
                  <span className="eyebrow">Sillage · {product.sillage}</span>
                  <div className="pdp-gauge-dots">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <i
                        key={n}
                        className={n <= (product.sillage === 'Intense' ? 5 : product.sillage === 'Modéré' ? 4 : 3) ? 'on' : ''}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div className="opt-label">
                <span>{product.variants.length > 1 ? 'Contenance' : 'Format'}</span>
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

          {product.brand === 'hair' && (
            <>
              {product.lengths && product.opt2 ? (
                <>
                  <div className="specs two">
                    <div className="spec">
                      <span>Texture</span>
                      <b>{product.texture}</b>
                    </div>
                    <div className="spec">
                      <span>Type de cheveux</span>
                      <b>{product.hairType}</b>
                    </div>
                    <div className="spec">
                      <span>Lace</span>
                      <b>{product.lace}</b>
                    </div>
                    <div className="spec">
                      <span>Couleur</span>
                      <b>{product.color}</b>
                    </div>
                  </div>
                  <div className="opt-label">
                    <span>Longueur</span>
                    <span className="muted">
                      {product.lengths[sel.len]}&quot; · {Math.round(product.lengths[sel.len] * 2.54)} cm (
                      {product.lengths[sel.len] <= 14
                        ? 'niveau épaules'
                        : product.lengths[sel.len] <= 20
                          ? 'milieu du dos'
                          : 'bas du dos'}
                      )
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
                        <small>{Math.round(l * 2.54)} cm</small>
                      </button>
                    ))}
                  </div>
                  <div className="opt-label">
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
                        <small>{i ? `+${formatFcfa(i * (product.di ?? 0))}` : 'inclus'}</small>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                product.variants && (
                  <>
                    <div className="specs two">
                      <div className="spec">
                        <span>Pour</span>
                        <b>{product.hairType}</b>
                      </div>
                      <div className="spec">
                        <span>Texture</span>
                        <b>{product.texture}</b>
                      </div>
                    </div>
                    <div className="opt-label">
                      <span>Format</span>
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
                )
              )}

              <div className="advice" style={{ background: brand.soft }}>
                <span className="ic" style={{ color: brand.color }}>
                  <MessageCircle size={20} />
                </span>
                <div>
                  <b>Besoin d&apos;aide pour choisir ?</b>
                  <p>Nos expertes vous conseillent gratuitement, réponse sous 24 h.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-dark"
                  onClick={() => openAdviceModal(product.name)}
                >
                  Conseil personnalisé
                </button>
              </div>
            </>
          )}

          {product.brand === 'sandale' && product.sizes && (
            <>
              <div className="specs">
                <div className="spec">
                  <span>Matière</span>
                  <b>{product.material}</b>
                </div>
                <div className="spec">
                  <span>Semelle</span>
                  <b>{product.sole}</b>
                </div>
                <div className="spec">
                  <span>Talon</span>
                  <b>{product.heel}</b>
                </div>
              </div>

              {product.limited && (
                <div className="limited-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                    <span>
                      Série limitée · Paire n° <b>{product.limited.no}/{product.limited.total}</b>
                    </span>
                    <span>
                      Plus que <b>{product.limited.left} paires</b>
                    </span>
                  </div>
                  <div className="progress">
                    <i style={{ width: `${(product.limited.left / product.limited.total) * 100}%` }} />
                  </div>
                  <span style={{ fontSize: 12, opacity: 0.7 }}>2 paires maximum par cliente</span>
                </div>
              )}

              <div className="opt-label">
                <span>Pointure (EU) {sel.size ? `· ${sel.size}` : ''}</span>
                <button type="button" className="link" onClick={openSizeGuide}>
                  <Ruler size={15} /> Guide des pointures
                </button>
              </div>
              <div className="opts">
                {product.sizes.map((z) => {
                  const isOut = product.out?.includes(z);
                  return (
                    <button
                      key={z}
                      type="button"
                      className={`opt ${sel.size === z ? 'active' : ''} ${isOut ? 'disabled' : ''}`}
                      onClick={() => {
                        if (isOut) {
                          setRestockTarget(`Pointure ${z}`);
                          setRestockSent(false);
                          notify(`Pointure ${z} épuisée : entrez votre e-mail ci-dessous pour être alertée.`);
                          return;
                        }
                        setRestockTarget(null);
                        setSizeError('');
                        setSel((prev) => ({ ...prev, size: z }));
                      }}
                    >
                      {z}
                    </button>
                  );
                })}
              </div>
              <p className="hint" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Ruler size={14} /> {product.fit}. Pointure barrée = épuisée (cliquez pour recevoir une alerte).
              </p>
            </>
          )}

          {product.brand === 'epices' && product.variants && (
            <>
              <div className="specs">
                <div className="spec">
                  <span>Origine</span>
                  <b>{product.origin || 'Terroirs bio'}</b>
                </div>
                <div className="spec">
                  <span>Certification</span>
                  <b>{product.bioCert || '100 % BIO'}</b>
                </div>
                <div className="spec">
                  <span>Intensité</span>
                  <b>{product.intensity || 'Aromatique'}</b>
                </div>
              </div>
              {product.usage && (
                <p className="hint" style={{ marginTop: 8 }}>
                  <b>En cuisine :</b> {product.usage}.
                </p>
              )}
              <div className="opt-label">
                <span>{product.variants.length > 1 ? 'Format / Poids' : 'Conditionnement'}</span>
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

          {product.brand !== 'essence' &&
            product.brand !== 'hair' &&
            product.brand !== 'sandale' &&
            product.brand !== 'epices' &&
            product.variants &&
            product.variants.length > 0 && (
              <>
                <div className="opt-label">
                  <span>{product.variants.length > 1 ? 'Options / Formats' : 'Format'}</span>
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

          {restockTarget && (
            <form className="pdp-restock-box" onSubmit={submitRestockAlert}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 500 }}>
                <Bell size={15} color="#B08D57" />
                <span>Alerte retour en stock — {restockTarget}</span>
              </div>
              {restockSent ? (
                <p style={{ fontSize: 13, color: 'var(--sandale)', marginTop: 6 }}>
                  Merci ! Vous serez prévenue par e-mail dès le réassort.
                </p>
              ) : (
                <div className="promo" style={{ marginTop: 10, marginBottom: 0 }}>
                  <input
                    type="email"
                    required
                    value={restockEmail}
                    onChange={(e) => setRestockEmail(e.target.value)}
                    placeholder="Votre e-mail pour être alertée…"
                  />
                  <button type="submit">M&apos;alerter</button>
                </div>
              )}
            </form>
          )}

          {sizeError && <div className="err">{sizeError}</div>}

          <div className="add-row" ref={addRowRef}>
            <div className="qty">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}>
                −
              </button>
              <span>{qty}</span>
              <button type="button" onClick={() => setQty((q) => Math.min(maxLimitedQty, q + 1))}>
                +
              </button>
            </div>
            <button type="button" className="btn btn-dark" onClick={handleAdd}>
              <ShoppingBag size={17} /> {product.preorder ? 'Précommander' : 'Ajouter'} ·{' '}
              {formatFcfa(currentPrice * qty)}
            </button>
            <button
              type="button"
              className={`icon-square ${isFav ? 'on' : ''}`}
              onClick={() => toggleFav(product.id)}
              aria-label="Favori"
            >
              <Heart size={20} fill={isFav ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              className="icon-square"
              onClick={handleShare}
              aria-label="Partager"
              title="Partager ce produit"
            >
              <Share2 size={18} />
            </button>
          </div>

          <div className="assurances">
            <div>
              <Truck size={19} color="#B08D57" />
              <span>Livraison offerte dès 40 000 FCFA, même en mélangeant les trois marques</span>
            </div>
            <div>
              <RefreshCw size={19} color="#B08D57" />
              <span>{brand.returns}</span>
            </div>
            <div>
              <ShieldCheck size={19} color="#B08D57" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <span>Paiement unique et sécurisé : à la livraison, Mobile Money, carte, PayPal ou 3× sans frais</span>
                <div style={{ marginTop: 8 }}>
                  <PaymentSecurityBadges variant="compact" showHeader={false} />
                </div>
              </div>
            </div>
          </div>

          <div
            className="advice"
            style={{ background: 'linear-gradient(120deg, #1B1613, #3A2E26)', color: '#fff' }}
          >
            <span className="ic" style={{ color: '#B08D57' }}>
              <Sparkles size={19} />
            </span>
            <div>
              <b>Composez votre look complet (−10 %)</b>
              <p style={{ color: '#E5D9CB' }}>
                Associez coiffure, parfum et chaussures en une seule commande.
              </p>
            </div>
            <Link href="/look" className="btn btn-gold">
              Composer
            </Link>
          </div>

          <div className="tabs">
            {(
              [
                ['desc', 'Description'],
                ['specs', 'Caractéristiques'],
                ['ship', 'Livraison & retours'],
                ['reviews', `Avis (${product.reviews + dbReviews.length})`],
                ['qa', 'Questions & Réponses'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={`tab ${tab === k ? 'active' : ''}`}
                onClick={() => setTab(k)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="tab-panel">
            {tab === 'desc' && <p>{product.desc}</p>}
            {tab === 'specs' && (
              <table>
                <tbody>
                  <tr>
                    <td>Marque</td>
                    <td>{brand.name}</td>
                  </tr>
                  <tr>
                    <td>Catégorie</td>
                    <td>{product.cat}</td>
                  </tr>
                  {product.family && (
                    <tr>
                      <td>Famille olfactive</td>
                      <td>{product.family}</td>
                    </tr>
                  )}
                  {product.texture && (
                    <tr>
                      <td>Texture</td>
                      <td>{product.texture}</td>
                    </tr>
                  )}
                  {product.hairType && (
                    <tr>
                      <td>Type de cheveux</td>
                      <td>{product.hairType}</td>
                    </tr>
                  )}
                  {product.material && (
                    <tr>
                      <td>Matière</td>
                      <td>{product.material}</td>
                    </tr>
                  )}
                  {product.fit && (
                    <tr>
                      <td>Chaussant</td>
                      <td>{product.fit}</td>
                    </tr>
                  )}
                  {product.origin && (
                    <tr>
                      <td>Origine</td>
                      <td>{product.origin}</td>
                    </tr>
                  )}
                  {product.bioCert && (
                    <tr>
                      <td>Certification</td>
                      <td>{product.bioCert}</td>
                    </tr>
                  )}
                  {product.usage && (
                    <tr>
                      <td>Utilisation</td>
                      <td>{product.usage}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
            {tab === 'ship' && (
              <table>
                <tbody>
                  <tr>
                    <td>Domicile</td>
                    <td>2 à 3 jours ouvrés · 3 000 FCFA (offerte dès 40 000 FCFA)</td>
                  </tr>
                  <tr>
                    <td>Express 24 h</td>
                    <td>6 500 FCFA</td>
                  </tr>
                  <tr>
                    <td>Point relais</td>
                    <td>3 à 4 jours ouvrés · 2 500 FCFA (offert dès 40 000 FCFA)</td>
                  </tr>
                  <tr>
                    <td>Retrait en boutique</td>
                    <td>Gratuit, prêt en 2 h</td>
                  </tr>
                  <tr>
                    <td>Retours {brand.name}</td>
                    <td>{brand.returns}</td>
                  </tr>
                </tbody>
              </table>
            )}
            {tab === 'reviews' && (
              <>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                  {(['all', 5, 4] as const).map((rf) => (
                    <button
                      key={String(rf)}
                      type="button"
                      className={`showcase-tab ${ratingFilter === rf ? 'active' : ''}`}
                      style={{ padding: '6px 14px', fontSize: 12.5 }}
                      onClick={() => setRatingFilter(rf)}
                    >
                      {rf === 'all' ? 'Tous les avis' : `${rf} étoiles`}
                    </button>
                  ))}
                </div>

                {(() => {
                  const combinedReviews = [
                    ...dbReviews.map((r) => ({
                      n: r.authorName,
                      r: r.rating,
                      t: r.comment,
                      reply: r.reply,
                    })),
                    ...(REVIEWS_BY_BRAND[product.brand] ?? []).map((r) => ({
                      ...r,
                      reply: undefined,
                    })),
                  ].filter((r) => ratingFilter === 'all' || r.r === ratingFilter);

                  if (combinedReviews.length === 0) {
                    return (
                      <p className="muted" style={{ padding: '14px 0', fontSize: 14 }}>
                        Aucun avis publié pour ce produit. Soyez la première à partager votre
                        expérience ci-dessous.
                      </p>
                    );
                  }

                  return combinedReviews.map((r, idx) => (
                    <div key={`${r.n}-${idx}`} className="review">
                      <RatingStars rating={r.r} /> <b style={{ marginLeft: 6 }}>{r.n}</b>
                      <span className="verified" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Check size={12} /> Achat vérifié
                      </span>
                      <p>{r.t}</p>
                      {r.reply && (
                        <div
                          style={{
                            marginTop: 8,
                            padding: '8px 12px',
                            borderRadius: 10,
                            background: 'var(--cream)',
                            fontSize: 13,
                          }}
                        >
                          <b>Maison Rak Group :</b> {r.reply}
                        </div>
                      )}
                    </div>
                  ));
                })()}
                <form
                  className="form-card"
                  style={{ marginTop: 18, padding: 18 }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!reviewForm.n.trim() || !reviewForm.t.trim()) return;
                    setSubmittingReview(true);
                    try {
                      const res = await fetch('/api/reviews', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          productId: product.id,
                          authorName: reviewForm.n.trim(),
                          rating: reviewForm.r,
                          comment: reviewForm.t.trim(),
                        }),
                      });
                      if (res.ok) {
                        const data = await res.json();
                        setDbReviews((prev) => [data.review, ...prev]);
                        setReviewForm({ n: '', r: 5, t: '' });
                        notify('Merci ! Votre avis vérifié a été publié.');
                      }
                    } finally {
                      setSubmittingReview(false);
                    }
                  }}
                >
                  <h4 style={{ fontSize: 22, marginBottom: 10 }}>Laisser un avis</h4>
                  <div className="fields">
                    <div className="field">
                      <label>Votre prénom</label>
                      <input
                        required
                        value={reviewForm.n}
                        onChange={(e) => setReviewForm({ ...reviewForm, n: e.target.value })}
                        placeholder="ex. Aïcha K."
                      />
                    </div>
                    <div className="field">
                      <label>Note</label>
                      <select
                        value={reviewForm.r}
                        onChange={(e) => setReviewForm({ ...reviewForm, r: Number(e.target.value) })}
                      >
                        <option value={5}>5 étoiles</option>
                        <option value={4}>4 étoiles</option>
                        <option value={3}>3 étoiles</option>
                      </select>
                    </div>
                    <div className="field full">
                      <label>Votre retour d&apos;expérience</label>
                      <textarea
                        rows={2}
                        required
                        value={reviewForm.t}
                        onChange={(e) => setReviewForm({ ...reviewForm, t: e.target.value })}
                        placeholder="Partagez votre avis sur la qualité, la tenue ou le confort…"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="btn btn-outline"
                    style={{ marginTop: 12 }}
                  >
                    {submittingReview ? 'Publication…' : 'Publier mon avis'}
                  </button>
                </form>
              </>
            )}
            {tab === 'qa' && (
              <div>
                <div style={{ display: 'grid', gap: 12 }}>
                  {qaList.map((item, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '12px 14px',
                        background: '#fff',
                        border: '1px solid var(--line)',
                        borderRadius: 12,
                      }}
                    >
                      <b style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
                        <HelpCircle size={15} color="#B08D57" /> {item.q}
                      </b>
                      <p className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>
                        {item.a}
                      </p>
                    </div>
                  ))}
                </div>
                <form
                  className="promo"
                  style={{ marginTop: 16 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!questionInput.trim()) return;
                    setQaList((prev) => [
                      {
                        q: questionInput.trim(),
                        a: 'Question transmise à notre équipe conseil. Réponse sous 24 h ouvrées.',
                      },
                      ...prev,
                    ]);
                    setQuestionInput('');
                    notify('Votre question a bien été enregistrée.');
                  }}
                >
                  <input
                    value={questionInput}
                    onChange={(e) => setQuestionInput(e.target.value)}
                    placeholder="Poser une question sur ce produit…"
                  />
                  <button type="submit">Envoyer</button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>

      <section style={{ paddingBottom: 80 }}>
        <div className="section-head">
          <div>
            <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={12} /> De la tête aux pieds
            </div>
            <h2 style={{ fontSize: 'clamp(24px, 4.2vw, 42px)' }}>
              Complétez <em style={{ color: 'var(--gold)' }}>le look</em>
            </h2>
          </div>
          <span className="muted">−10 % automatiquement avec un article de chaque marque</span>
        </div>
        <div className="grid four">
          {complements.map((c) => (
            <ProductCard key={c.id} product={c} />
          ))}
        </div>
      </section>

      {showStickyBar && (
        <div className="pdp-sticky-bar">
          <div className="pdp-sticky-inner">
            <div className="pdp-sticky-prod">
              <div
                className="pdp-sticky-thumb"
                style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
              >
                <ProductArt product={product} size="76%" />
              </div>
              <div>
                <b style={{ display: 'block', fontSize: 15 }}>{product.name}</b>
                <span className="muted" style={{ fontSize: 12.5 }}>
                  {variantLabel(product, sel)} · <b>{formatFcfa(currentPrice)}</b>
                </span>
              </div>
            </div>
            <button type="button" className="btn btn-dark" onClick={handleAdd}>
              <ShoppingBag size={16} /> Ajouter · {formatFcfa(currentPrice * qty)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
