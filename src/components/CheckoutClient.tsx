'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Check,
  CreditCard,
  Gift,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Truck,
  Zap,
} from 'lucide-react';
import { ProductArt } from '@/components/ProductArt';
import { PaymentMethodIcon, PaymentSecurityBadges } from '@/components/PaymentSecurityBadges';
import { useMarketplace } from '@/components/MarketplaceContext';
import { getBrandOrFallback } from '@/lib/brands';
import { resolvePaymentMethods } from '@/lib/payments';
import {
  FREE_SHIPPING_THRESHOLD,
  PAYMENT_OPTIONS,
  SHIPPING_OPTIONS,
  calculateTotals,
  formatFcfa,
} from '@/lib/pricing';
import type { PaymentId, Product, Promotion, ShippingId, StoreSettings } from '@/lib/types';

export function CheckoutClient({
  products,
  promotions,
  settings,
}: {
  products: Product[];
  promotions?: Promotion[];
  settings?: StoreSettings;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const promoCode = searchParams.get('promo');
  const rawShip = searchParams.get('ship');
  const initialShipId: ShippingId = SHIPPING_OPTIONS.some((o) => o.id === rawShip)
    ? (rawShip as ShippingId)
    : 'domicile';
  const initialGiftWrap = searchParams.get('gift') === '1';
  const initialGiftMsg = searchParams.get('giftMsg') ?? '';
  const { cart, clearCart, notify, brandMap, storeSettings, authUser } = useMarketplace();
  const activePayMethods = resolvePaymentMethods(storeSettings ?? settings).filter((m) => m.active);
  const momoMethods = activePayMethods.filter((m) => m.category === 'momo');
  const momoOperators =
    momoMethods.length > 0
      ? momoMethods.map((m) => m.name)
      : ['Orange Money', 'Wave', 'MTN MoMo', 'Moov Money'];
  const extraCheckoutMethods = activePayMethods.filter(
    (m) =>
      m.category === 'cash' ||
      m.category === 'bank' ||
      (m.category === 'wallet' && m.id !== 'paypal' && m.id !== 'apple-pay') ||
      (m.category === 'card' && m.id !== 'visa' && m.id !== 'mastercard')
  );

  const [shipId, setShipId] = useState<ShippingId>(initialShipId);
  const [payId, setPayId] = useState<PaymentId>('momo');
  const [momoOperator, setMomoOperator] = useState(momoOperators[0] ?? 'Orange Money');
  const [submitting, setSubmitting] = useState(false);
  const [completedOrderNo, setCompletedOrderNo] = useState<string | null>(null);
  const [acceptCgv, setAcceptCgv] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [giftWrap, setGiftWrap] = useState(initialGiftWrap);
  const [giftMessage, setGiftMessage] = useState(initialGiftMsg);
  const [form, setForm] = useState({
    email: 'mireille.k@email.com',
    phone: '+225 07 12 34 56 78',
    firstName: 'Mireille',
    lastName: 'Kouassi',
    address: 'Cocody Riviera Palmeraie',
    zip: '01 BP',
    city: 'Abidjan',
    country: "Côte d'Ivoire",
  });
  const prefilledForUserRef = useRef<string | null>(null);
  const cgvRef = useRef<HTMLLabelElement>(null);

  useEffect(() => {
    if (!authUser || prefilledForUserRef.current === authUser.id) return;
    prefilledForUserRef.current = authUser.id;
    const parts = (authUser.fullName || '').trim().split(/\s+/).filter(Boolean);
    const firstName = parts[0] || '';
    const lastName = parts.slice(1).join(' ');
    setForm((prev) => ({
      ...prev,
      email: authUser.email || prev.email,
      phone: authUser.phone || prev.phone,
      firstName: firstName || prev.firstName,
      lastName: lastName || prev.lastName,
      city: authUser.city || prev.city,
    }));
  }, [authUser]);

  const byId = new Map(products.map((p) => [p.id, p]));
  const totals = calculateTotals(cart, byId, { shipId, promoCode, promotions, settings });
  const freeThreshold = settings?.freeShippingThreshold ?? FREE_SHIPPING_THRESHOLD;

  if (completedOrderNo) {
    return (
      <div className="container" style={{ padding: '72px 24px', textAlign: 'center', maxWidth: 560 }}>
        <div className="big-check" style={{ margin: '0 auto 18px' }}>
          <Check size={36} />
        </div>
        <div className="eyebrow">Commande {completedOrderNo}</div>
        <h1 style={{ fontSize: 'clamp(24px, 4.5vw, 36px)', marginTop: 10 }}>
          Commande validée avec succès !
        </h1>
        <p className="muted" style={{ marginTop: 10 }}>
          Redirection vers votre récapitulatif de commande…
        </p>
        <Link
          href={`/confirmation/${encodeURIComponent(completedOrderNo)}`}
          className="btn btn-dark"
          style={{ marginTop: 22 }}
        >
          Voir ma confirmation
        </Link>
      </div>
    );
  }

  if (!cart.length) {
    return (
      <div className="container" style={{ padding: '70px 24px', textAlign: 'center' }}>
        <h1 style={{ fontSize: 'clamp(26px, 5vw, 42px)' }}>Votre panier est vide</h1>
        <p className="muted" style={{ marginTop: 10 }}>
          Ajoutez des articles avant de passer commande.
        </p>
        <Link href="/" className="btn btn-dark" style={{ marginTop: 22 }}>
          Retour à l&apos;accueil
        </Link>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!acceptCgv) {
      const msg = 'Veuillez accepter les conditions générales de vente avant de valider votre commande.';
      setSubmitError(msg);
      notify(msg);
      cgvRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    try {
      const selectedExtra = extraCheckoutMethods.find((m) => m.id === payId);
      const payLabel = selectedExtra
        ? selectedExtra.name
        : payId === 'momo'
          ? `Mobile Money (${momoOperator})`
          : PAYMENT_OPTIONS.find((p) => p.id === payId)?.t;

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart,
          shipId,
          payId,
          payLabel,
          promoCode,
          customerName: `${form.firstName} ${form.lastName}`.trim(),
          email: form.email,
          phone: form.phone,
          address: form.address,
          city: `${form.zip} ${form.city}`.trim(),
          country: form.country,
          giftWrap,
          giftMessage,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        order?: { no: string };
        error?: string;
      };
      if (!res.ok || !data.order?.no) {
        const msg = data.error || 'Erreur lors de la validation de votre commande.';
        setSubmitError(msg);
        notify(msg);
        return;
      }
      setCompletedOrderNo(data.order.no);
      clearCart();
      router.push(`/confirmation/${encodeURIComponent(data.order.no)}`);
    } catch {
      const msg = 'Erreur réseau lors du paiement. Vérifiez votre connexion et réessayez.';
      setSubmitError(msg);
      notify(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const shipIcon = (id: ShippingId) => {
    if (id === 'domicile') return <Truck size={18} />;
    if (id === 'express') return <Zap size={18} />;
    if (id === 'relais') return <MapPin size={18} />;
    return <Store size={18} />;
  };

  const payIcon = (id: PaymentId) => {
    if (id === 'card') return <CreditCard size={18} />;
    if (id === 'paypal') return <ShieldCheck size={18} />;
    if (id === 'momo') return <Smartphone size={18} />;
    return <RefreshCw size={18} />;
  };

  return (
    <div className="container">
      <div className="checkout-stepper" aria-label="Étapes de commande">
        <Link href="/panier" className="cs-step done">
          <i>
            <Check size={13} />
          </i>{' '}
          Mon panier
        </Link>
        <span className="cs-line" />
        <span className="cs-step active">
          <i>2</i> Livraison &amp; paiement
        </span>
        <span className="cs-line" />
        <span className="cs-step">
          <i>3</i> Confirmation
        </span>
      </div>

      <div className="page-title">
        <h1>Finaliser ma commande</h1>
      </div>

      <div className="cart-layout">
        <form id="chkForm" onSubmit={handleSubmit}>
          <div className="form-card">
            <h3>
              <span className="num">1</span>Coordonnées
            </h3>
            <div className="fields">
              <div className="field">
                <label>E-mail</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Téléphone (suivi SMS)</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>
            <p className="hint">
              Déjà cliente ? <Link className="link" href="/compte">Connectez-vous</Link> ou
              commandez en invitée.
            </p>
          </div>

          <div className="form-card">
            <h3>
              <span className="num">2</span>Adresse de livraison
            </h3>
            <div className="fields">
              <div className="field">
                <label>Prénom</label>
                <input
                  required
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Nom</label>
                <input
                  required
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                />
              </div>
              <div className="field full">
                <label>Adresse</label>
                <input
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Code postal</label>
                <input
                  required
                  value={form.zip}
                  onChange={(e) => setForm({ ...form, zip: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Ville</label>
                <input
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div className="field full">
                <label>Pays</label>
                <select
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                >
                  <option>France</option>
                  <option>Belgique</option>
                  <option>Côte d&apos;Ivoire</option>
                  <option>Sénégal</option>
                  <option>Cameroun</option>
                </select>
              </div>
            </div>
          </div>

          <div className="form-card">
            <h3>
              <span className="num">3</span>Mode de livraison
            </h3>
            {SHIPPING_OPTIONS.map((opt) => {
              const cost =
                (opt.free && totals.base >= freeThreshold) || opt.price === 0
                  ? 0
                  : opt.price;
              return (
                <label
                  key={opt.id}
                  className={`radio-card ${shipId === opt.id ? 'active' : ''}`}
                >
                  <input
                    type="radio"
                    name="ship"
                    checked={shipId === opt.id}
                    onChange={() => setShipId(opt.id)}
                  />
                  <span className="rc-ic">{shipIcon(opt.id)}</span>
                  <div>
                    <b style={{ display: 'block', fontSize: 14.5 }}>{opt.t}</b>
                    <small className="muted">{opt.d}</small>
                  </div>
                  <span className="rc-price">{cost === 0 ? 'Offerte' : formatFcfa(cost)}</span>
                </label>
              );
            })}
            <p className="hint">Une seule expédition regroupe vos articles de nos univers.</p>
          </div>

          <div className="form-card">
            <h3>
              <span className="num">4</span>Paiement unique
            </h3>
            {PAYMENT_OPTIONS.map((opt) => (
              <div key={opt.id}>
                <label className={`radio-card ${payId === opt.id ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name="pay"
                    checked={payId === opt.id}
                    onChange={() => setPayId(opt.id)}
                  />
                  <span className="rc-ic">{payIcon(opt.id)}</span>
                  <div>
                    <b style={{ display: 'block', fontSize: 14.5 }}>{opt.t}</b>
                    <small className="muted">{opt.d}</small>
                  </div>
                </label>
                {payId === opt.id && (
                  <div style={{ padding: '10px 4px 14px' }}>
                    {opt.id === 'card' && (
                      <div className="fields">
                        <div className="field full">
                          <label>Numéro de carte</label>
                          <input defaultValue="4242 4242 4242 4242" />
                        </div>
                        <div className="field">
                          <label>Expiration</label>
                          <input defaultValue="09 / 28" />
                        </div>
                        <div className="field">
                          <label>CVC</label>
                          <input defaultValue="123" />
                        </div>
                      </div>
                    )}
                    {opt.id === 'paypal' && (
                      <p className="hint">
                        Redirection sécurisée vers PayPal à la validation de la commande.
                      </p>
                    )}
                    {opt.id === 'momo' && (
                      <div>
                        <label style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 6 }}>
                          Choisissez votre opérateur Mobile Money
                        </label>
                        <div className="momo-grid">
                          {momoOperators.map((op) => (
                            <button
                              key={op}
                              type="button"
                              className={`momo-op ${momoOperator === op ? 'active' : ''}`}
                              onClick={() => setMomoOperator(op)}
                            >
                              {op}
                            </button>
                          ))}
                        </div>
                        <div className="field">
                          <label>Numéro {momoOperator}</label>
                          <input defaultValue="+225 07 00 00 00 00" />
                        </div>
                      </div>
                    )}
                    {opt.id === 'x3' && (
                      <p className="hint">
                        3 mensualités sans frais de <b>{formatFcfa(totals.total / 3)}</b>.
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}

            {extraCheckoutMethods.map((method) => (
              <div key={method.id}>
                <label className={`radio-card ${payId === method.id ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name="pay"
                    checked={payId === method.id}
                    onChange={() => setPayId(method.id)}
                  />
                  <span className="rc-ic">
                    <PaymentMethodIcon method={method} />
                  </span>
                  <div>
                    <b style={{ display: 'block', fontSize: 14.5 }}>{method.name}</b>
                    <small className="muted">{method.description}</small>
                  </div>
                </label>
                {payId === method.id && (
                  <div style={{ padding: '8px 4px 12px' }}>
                    <p className="hint">
                      {method.category === 'cash'
                        ? 'Réglez directement à la remise de votre colis (espèces ou TPE).'
                        : method.category === 'bank'
                          ? 'Les coordonnées bancaires (IBAN / RIB) vous seront affichées dès la confirmation.'
                          : `Règlement sécurisé via ${method.name} à la validation de votre commande.`}
                    </p>
                  </div>
                )}
              </div>
            ))}

            <label className="check" style={{ marginTop: 14 }}>
              <input
                type="checkbox"
                checked={giftWrap}
                onChange={(e) => setGiftWrap(e.target.checked)}
              />
              <Gift size={17} /> Emballage cadeau offert et message personnalisé
            </label>
            {giftWrap && (
              <div className="field" style={{ marginTop: 8 }}>
                <textarea
                  rows={3}
                  maxLength={250}
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  placeholder="Votre message (250 caractères max.) — les prix seront masqués."
                />
              </div>
            )}

            <label
              ref={cgvRef}
              className="check"
              style={{
                marginTop: 8,
                padding: submitError && !acceptCgv ? '8px 10px' : undefined,
                borderRadius: 10,
                border: submitError && !acceptCgv ? '1px solid #B84A39' : undefined,
                background: submitError && !acceptCgv ? '#FDF1EF' : undefined,
              }}
            >
              <input
                type="checkbox"
                checked={acceptCgv}
                onChange={(e) => {
                  setAcceptCgv(e.target.checked);
                  if (e.target.checked) setSubmitError(null);
                }}
              />{' '}
              J&apos;accepte les conditions générales de vente
            </label>
            <div style={{ marginTop: 14 }}>
              <PaymentSecurityBadges variant="light" showHeader showTrustRow />
            </div>
          </div>
        </form>

        <aside className="summary">
          <h3>Votre commande</h3>
          <div className="mini-items">
            {cart.map((item) => {
              const p = byId.get(item.id);
              if (!p) {
                const fallbackBrand = item.brand ? getBrandOrFallback(item.brand, brandMap) : null;
                return (
                  <div key={item.key} className="mini">
                    <div className="ma" style={{ background: 'var(--cream)' }}>
                      <Package size={20} color="#B08D57" />
                      <em>{item.qty}</em>
                    </div>
                    <div>
                      <b style={{ display: 'block', fontWeight: 500 }}>{item.name || item.label}</b>
                      {fallbackBrand && (
                        <small style={{ color: fallbackBrand.color }}>{fallbackBrand.name} · </small>
                      )}
                      <small className="muted">{item.label}</small>
                    </div>
                    <span>{formatFcfa(item.price * item.qty)}</span>
                  </div>
                );
              }
              const brand = getBrandOrFallback(p.brand, brandMap);
              const bg = p.bg ?? brand.bg;
              return (
                <div key={item.key} className="mini">
                  <div
                    className="ma"
                    style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                  >
                    <ProductArt product={p} size="74%" />
                    <em>{item.qty}</em>
                  </div>
                  <div>
                    <b style={{ display: 'block', fontWeight: 500 }}>{p.name}</b>
                    <small style={{ color: brand.color }}>{brand.name}</small>{' '}
                    <small className="muted">· {item.label}</small>
                  </div>
                  <span>{formatFcfa(item.price * item.qty)}</span>
                </div>
              );
            })}
          </div>

          <div className="sum-row">
            <span>Sous-total ({totals.count})</span>
            <span>{formatFcfa(totals.sub)}</span>
          </div>
          {totals.look > 0 && (
            <div className="sum-row disc">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Sparkles size={13} /> Remise look complet (−10 %)
              </span>
              <span>−{formatFcfa(totals.look)}</span>
            </div>
          )}
          {totals.promo > 0 && (
            <div className="sum-row disc">
              <span>Code {promoCode?.toUpperCase() || 'BIENVENUE'}</span>
              <span>−{formatFcfa(totals.promo)}</span>
            </div>
          )}
          <div className="sum-row">
            <span>Livraison</span>
            <span>{totals.ship ? formatFcfa(totals.ship) : 'Offerte'}</span>
          </div>
          <div className="sum-row sum-total">
            <span>Total TTC</span>
            <span>{formatFcfa(totals.total)}</span>
          </div>

          {submitError && (
            <div className="err" role="alert" style={{ marginTop: 12 }}>
              {submitError}
            </div>
          )}

          <button
            type="submit"
            form="chkForm"
            disabled={submitting}
            className="btn btn-dark btn-block"
            style={{ marginTop: 18 }}
          >
            <ShieldCheck size={17} />
            {submitting ? 'Traitement…' : `Payer ${formatFcfa(totals.total)}`}
          </button>
          <div className="secure">
            Un seul paiement pour {Math.max(1, totals.brands.length)} marque
            {totals.brands.length > 1 ? 's' : ''} · SSL · 3-D Secure
          </div>
          <div style={{ marginTop: 10 }}>
            <PaymentSecurityBadges variant="compact" showHeader={false} />
          </div>
        </aside>
      </div>
    </div>
  );
}
