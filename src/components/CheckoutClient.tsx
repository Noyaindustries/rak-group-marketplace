'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Banknote,
  Check,
  Gift,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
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
  COD_PAYMENT_MODES,
  FREE_SHIPPING_THRESHOLD,
  PAYMENT_OPTIONS,
  SHIPPING_OPTIONS,
  calculateTotals,
  formatFcfa,
} from '@/lib/pricing';
import type {
  CodPaymentMode,
  PaymentId,
  PaymentMethodConfig,
  Product,
  Promotion,
  ShippingId,
  StoreSettings,
} from '@/lib/types';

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
  const effSettings = storeSettings ?? settings;
  const configuredMethods = resolvePaymentMethods(effSettings);

  const orangeConfig: PaymentMethodConfig = configuredMethods.find(
    (m) => m.id === 'orange-money'
  ) ?? {
    id: 'orange-money',
    name: 'Orange Money',
    description: 'Paiement mobile Orange Money instantané',
    category: 'momo',
    icon: 'orange-money',
    accentColor: '#FF6600',
    active: true,
  };
  const waveConfig: PaymentMethodConfig = configuredMethods.find((m) => m.id === 'wave') ?? {
    id: 'wave',
    name: 'Wave',
    description: 'Paiement mobile Wave instantané',
    category: 'momo',
    icon: 'wave',
    accentColor: '#1DC4FF',
    active: true,
  };
  const cashDeliveryConfig = configuredMethods.find((m) => m.id === 'cash-delivery');
  const isCodAvailable =
    (effSettings?.codEnabled ?? true) &&
    (cashDeliveryConfig ? cashDeliveryConfig.active : true);
  const codMaxAmount = effSettings?.codMaxAmount ?? 0;
  const codBadgeConfig: PaymentMethodConfig = cashDeliveryConfig ?? {
    id: 'cash-delivery',
    name: 'Paiement à la livraison',
    description: 'Espèces, Orange Money ou Wave à la réception du colis',
    category: 'cash',
    icon: 'cash',
    accentColor: '#2F6B5E',
    active: true,
  };
  const checkoutBadgeMethods: PaymentMethodConfig[] = [
    { ...orangeConfig, active: true },
    { ...waveConfig, active: true },
    ...(isCodAvailable ? [{ ...codBadgeConfig, active: true }] : []),
  ];

  const visiblePaymentOptions = PAYMENT_OPTIONS.filter(
    (opt) => opt.id !== 'cod' || isCodAvailable
  );
  const checkoutCodModes = COD_PAYMENT_MODES.filter(
    (m) => m.id === 'cash' || m.id === 'momo_delivery'
  );

  const [shipId, setShipId] = useState<ShippingId>(initialShipId);
  const [payId, setPayId] = useState<PaymentId>('orange-money');
  const [momoPhone, setMomoPhone] = useState('+225 07 12 34 56 78');
  const [codMode, setCodMode] = useState<CodPaymentMode>('cash');
  const [deliveryNote, setDeliveryNote] = useState('');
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
  const momoPhoneEditedRef = useRef(false);
  const cgvRef = useRef<HTMLLabelElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const rawSavedPay = localStorage.getItem('rak_preferred_pay') as PaymentId | null;
      const normalizedPay = rawSavedPay === 'momo' ? 'orange-money' : rawSavedPay;
      if (normalizedPay && visiblePaymentOptions.some((o) => o.id === normalizedPay)) {
        setPayId(normalizedPay);
      }
    } catch {
      // ignore storage errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (payId === 'cod' && !isCodAvailable) {
      setPayId('orange-money');
    }
  }, [payId, isCodAvailable]);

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
    if (!momoPhoneEditedRef.current && authUser.phone) {
      setMomoPhone(authUser.phone);
    }
  }, [authUser]);

  const byId = new Map(products.map((p) => [p.id, p]));
  const isCodSelected = payId === 'cod';

  const totals = calculateTotals(cart, byId, {
    shipId,
    payId: isCodSelected ? 'cod' : payId,
    promoCode,
    promotions,
    settings: effSettings,
  });
  const freeThreshold = effSettings?.freeShippingThreshold ?? FREE_SHIPPING_THRESHOLD;
  const codExceedsCeiling = isCodSelected && codMaxAmount > 0 && totals.total > codMaxAmount;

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

    if (isCodSelected) {
      const compactPhone = form.phone.replace(/\s+/g, '');
      if (compactPhone.length < 8) {
        const msg =
          'Veuillez indiquer un numéro de téléphone joignable (min. 8 chiffres) pour la confirmation du livreur.';
        setSubmitError(msg);
        notify(msg);
        phoneInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        phoneInputRef.current?.focus();
        return;
      }
      if (codExceedsCeiling) {
        const msg = `Le paiement à la livraison est limité à ${formatFcfa(codMaxAmount)}. Veuillez choisir Orange Money ou Wave pour ce montant.`;
        setSubmitError(msg);
        notify(msg);
        return;
      }
    } else {
      const compactMomoPhone = (momoPhone || form.phone).replace(/\s+/g, '');
      if (compactMomoPhone.length < 8) {
        const methodName = payId === 'wave' ? 'Wave' : 'Orange Money';
        const msg = `Veuillez indiquer un numéro ${methodName} valide (min. 8 chiffres).`;
        setSubmitError(msg);
        notify(msg);
        return;
      }
    }

    if (!acceptCgv) {
      const msg =
        'Veuillez accepter les conditions générales de vente avant de valider votre commande.';
      setSubmitError(msg);
      notify(msg);
      cgvRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    try {
      const codModeEntry = checkoutCodModes.find((m) => m.id === codMode) ?? checkoutCodModes[0];
      const payLabel =
        payId === 'cod'
          ? `Paiement à la livraison (${codModeEntry.shortLabel})`
          : payId === 'wave'
            ? 'Wave'
            : 'Orange Money';

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart,
          shipId,
          payId,
          payLabel,
          isCod: isCodSelected,
          codMode: isCodSelected ? codMode : undefined,
          deliveryNote: isCodSelected ? deliveryNote.trim() : undefined,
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
    if (id === 'cod') return <PaymentMethodIcon method={codBadgeConfig} />;
    if (id === 'wave') return <PaymentMethodIcon method={waveConfig} />;
    return <PaymentMethodIcon method={orangeConfig} />;
  };

  const configuredCodFee = shipId === 'boutique' ? 0 : Math.max(0, effSettings?.codFee ?? 0);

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
                <label>
                  Téléphone ({isCodSelected ? 'obligatoire pour le livreur' : 'suivi SMS'})
                </label>
                <input
                  ref={phoneInputRef}
                  required={isCodSelected}
                  value={form.phone}
                  onChange={(e) => {
                    const nextPhone = e.target.value;
                    setForm({ ...form, phone: nextPhone });
                    if (!momoPhoneEditedRef.current) {
                      setMomoPhone(nextPhone);
                    }
                  }}
                  placeholder="+225 07 00 00 00 00"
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
            {visiblePaymentOptions.map((opt) => (
              <div key={opt.id}>
                <label className={`radio-card ${payId === opt.id ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name="pay"
                    checked={payId === opt.id}
                    onChange={() => {
                      setPayId(opt.id);
                      setSubmitError(null);
                    }}
                  />
                  <span className="rc-ic">{payIcon(opt.id)}</span>
                  <div style={{ flex: 1 }}>
                    <b style={{ display: 'block', fontSize: 14.5 }}>{opt.t}</b>
                    <small className="muted">
                      {opt.id === 'cod' && shipId === 'boutique'
                        ? 'Règlement sur place au comptoir boutique lors du retrait'
                        : opt.d}
                    </small>
                  </div>
                  {opt.id === 'cod' && (
                    <span
                      className="rc-price"
                      style={{
                        color: configuredCodFee === 0 ? '#2F6B5E' : 'var(--ink)',
                        fontSize: 12.5,
                      }}
                    >
                      {configuredCodFee === 0 ? 'Sans frais' : `+${formatFcfa(configuredCodFee)}`}
                    </span>
                  )}
                </label>
                {payId === opt.id && (
                  <div style={{ padding: '10px 4px 14px' }}>
                    {opt.id === 'cod' && (
                      <div
                        style={{
                          padding: 14,
                          borderRadius: 12,
                          border: '1px solid rgba(47, 107, 94, 0.25)',
                          background: '#F4FAF8',
                          display: 'grid',
                          gap: 12,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              fontWeight: 600,
                              fontSize: 13.5,
                              color: '#1F5A4D',
                            }}
                          >
                            <Banknote size={16} /> 0 FCFA à payer en ligne aujourd&apos;hui
                          </span>
                          <span
                            style={{
                              fontSize: 11.5,
                              fontWeight: 600,
                              padding: '3px 9px',
                              borderRadius: 999,
                              background: '#E2EFEA',
                              color: '#1F5A4D',
                            }}
                          >
                            {configuredCodFee === 0
                              ? 'Contre-remboursement offert'
                              : `Frais livreur : ${formatFcfa(configuredCodFee)}`}
                          </span>
                        </div>

                        <div>
                          <label
                            style={{
                              display: 'block',
                              fontSize: 12,
                              color: 'var(--ink2)',
                              fontWeight: 500,
                              marginBottom: 6,
                            }}
                          >
                            {shipId === 'boutique'
                              ? 'Mode de règlement prévu en boutique'
                              : 'Comment souhaitez-vous régler à la réception ?'}
                          </label>
                          <div className="momo-grid">
                            {checkoutCodModes.map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                className={`momo-op ${codMode === m.id ? 'active' : ''}`}
                                onClick={() => setCodMode(m.id)}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>
                          <p className="hint" style={{ marginTop: 4 }}>
                            {checkoutCodModes.find((m) => m.id === codMode)?.desc}
                          </p>
                        </div>

                        <div className="field">
                          <label>
                            Instructions pour le livreur (optionnel — point de repère, créneau, monnaie)
                          </label>
                          <input
                            maxLength={200}
                            value={deliveryNote}
                            onChange={(e) => setDeliveryNote(e.target.value)}
                            placeholder="Ex. Appeler devant le portail, prévoir la monnaie sur 50 000 FCFA…"
                          />
                        </div>

                        <div
                          style={{
                            display: 'grid',
                            gap: 5,
                            fontSize: 12.5,
                            color: 'var(--ink2)',
                            paddingTop: 6,
                            borderTop: '1px dashed rgba(47, 107, 94, 0.25)',
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Check size={13} color="#2F6B5E" /> 1. Votre commande est réservée immédiatement sans débit bancaire.
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Phone size={13} color="#2F6B5E" /> 2. Notre livreur vous appelle au <b>{form.phone || 'numéro renseigné'}</b> avant passage.
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Package size={13} color="#2F6B5E" /> 3. Vous réglez <b>{formatFcfa(totals.total)}</b> uniquement à la remise de votre colis.
                          </span>
                        </div>

                        {codExceedsCeiling && (
                          <div className="err" role="alert">
                            Le paiement à la livraison est disponible jusqu&apos;à{' '}
                            <b>{formatFcfa(codMaxAmount)}</b>. Veuillez choisir Orange Money ou
                            Wave pour ce montant.
                          </div>
                        )}
                      </div>
                    )}
                    {(opt.id === 'orange-money' || opt.id === 'wave') && (
                      <div style={{ display: 'grid', gap: 8 }}>
                        <div className="field">
                          <label>Numéro {opt.t}</label>
                          <input
                            type="tel"
                            required
                            value={momoPhone}
                            onChange={(e) => {
                              momoPhoneEditedRef.current = true;
                              setMomoPhone(e.target.value);
                            }}
                            placeholder="+225 07 00 00 00 00"
                          />
                        </div>
                        <p className="hint" style={{ marginTop: 0 }}>
                          Validation mobile sécurisée via {opt.t} à la confirmation de votre
                          commande.
                        </p>
                      </div>
                    )}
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
              <PaymentSecurityBadges
                variant="light"
                showHeader
                showTrustRow
                methods={checkoutBadgeMethods}
              />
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
          {isCodSelected && (
            <div className="sum-row">
              <span>Frais paiement livraison</span>
              <span style={{ color: totals.codFee === 0 ? '#2F6B5E' : undefined, fontWeight: 500 }}>
                {totals.codFee > 0 ? formatFcfa(totals.codFee) : 'Offerts'}
              </span>
            </div>
          )}
          <div className="sum-row sum-total">
            <span>{isCodSelected ? 'À régler à la livraison' : 'Total TTC'}</span>
            <span>{formatFcfa(totals.total)}</span>
          </div>

          {isCodSelected && (
            <div
              style={{
                marginTop: 10,
                padding: '8px 11px',
                borderRadius: 10,
                background: '#F4FAF8',
                border: '1px solid rgba(47, 107, 94, 0.22)',
                fontSize: 12.5,
                color: '#1F5A4D',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>À régler en ligne aujourd&apos;hui</span>
              <b>0 FCFA</b>
            </div>
          )}

          {submitError && (
            <div className="err" role="alert" style={{ marginTop: 12 }}>
              {submitError}
            </div>
          )}

          <button
            type="submit"
            form="chkForm"
            disabled={submitting || codExceedsCeiling}
            className="btn btn-dark btn-block"
            style={{ marginTop: 18 }}
          >
            {isCodSelected ? <Banknote size={17} /> : <ShieldCheck size={17} />}
            {submitting
              ? 'Validation en cours…'
              : isCodSelected
                ? `Confirmer · ${formatFcfa(totals.total)} à la livraison`
                : `Payer ${formatFcfa(totals.total)}`}
          </button>
          <div className="secure">
            {isCodSelected
              ? 'Aucun débit aujourd’hui · Règlement uniquement à la remise du colis'
              : `Un seul paiement pour ${Math.max(1, totals.brands.length)} marque${totals.brands.length > 1 ? 's' : ''} · SSL 256-bit · Paiement mobile sécurisé`}
          </div>
          <div style={{ marginTop: 10 }}>
            <PaymentSecurityBadges
              variant="compact"
              showHeader={false}
              methods={checkoutBadgeMethods}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
