'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  useSearchParams,
} from 'next/navigation';
import {
  ArrowRight,
  Award,
  Bell,
  Bookmark,
  Box,
  Check,
  CheckCircle2,
  Cookie,
  Copy,
  CreditCard,
  Crown,
  Download,
  Gift,
  Heart,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  PackageCheck,
  Plus,
  Printer,
  RefreshCw,
  Ruler,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { ProductArt } from '@/components/ProductArt';
import { ProductCard } from '@/components/ProductCard';
import { useMarketplace } from '@/components/MarketplaceContext';
import { getBrandOrFallback } from '@/lib/brands';
import {
  PAYMENT_OPTIONS,
  defaultSelection,
  formatFcfa,
  priceFrom,
  unitPrice,
  variantLabel,
} from '@/lib/pricing';
import type {
  AdviceRequest,
  BeautyProfile,
  CuratedLook,
  CustomerAddress,
  CustomerPreferences,
  Order,
  PaymentId,
  Product,
  Promotion,
  SavTicket,
} from '@/lib/types';

type AccountTabId =
  | 'overview'
  | 'orders'
  | 'loyalty'
  | 'favs'
  | 'profile'
  | 'addresses'
  | 'returns'
  | 'payments'
  | 'settings';

const VALID_TABS: readonly AccountTabId[] = [
  'overview',
  'orders',
  'loyalty',
  'favs',
  'profile',
  'addresses',
  'returns',
  'payments',
  'settings',
];

function resolveAccountTab(raw: string | null): AccountTabId | null {
  if (!raw) return null;
  if (raw === 'security') return 'settings';
  return (VALID_TABS as readonly string[]).includes(raw) ? (raw as AccountTabId) : null;
}

function computeTier(points: number): {
  name: string;
  nextName: string | null;
  nextThreshold: number;
  progressPct: number;
} {
  if (points >= 2500) {
    return { name: 'Cercle Diamant', nextName: null, nextThreshold: 2500, progressPct: 100 };
  }
  if (points >= 1200) {
    return {
      name: 'Membre Or',
      nextName: 'Cercle Diamant',
      nextThreshold: 2500,
      progressPct: Math.round(((points - 1200) / (2500 - 1200)) * 100),
    };
  }
  if (points >= 500) {
    return {
      name: 'Ambassadrice',
      nextName: 'Membre Or',
      nextThreshold: 1200,
      progressPct: Math.round(((points - 500) / (1200 - 500)) * 100),
    };
  }
  return {
    name: 'Initiée',
    nextName: 'Ambassadrice',
    nextThreshold: 500,
    progressPct: Math.round((points / 500) * 100),
  };
}

export function AccountClient({
  products,
  initialOrders,
  initialTickets,
  initialAdviceRequests = [],
  initialProfile,
  initialAddresses,
  initialLoyaltyPoints,
  initialPromotions = [],
  looks = [],
  initialConsents = { newsletter: true, sms: true, profiling: true },
  initialPreferences = {
    preferredShipping: 'standard',
    giftWrapByDefault: false,
    newsletterFrequency: 'launches',
  },
}: {
  products: Product[];
  initialOrders: Order[];
  initialTickets: SavTicket[];
  initialAdviceRequests?: AdviceRequest[];
  initialProfile: BeautyProfile;
  initialAddresses: CustomerAddress[];
  initialLoyaltyPoints: number;
  initialPromotions?: Promotion[];
  looks?: CuratedLook[];
  initialConsents?: { newsletter: boolean; sms: boolean; profiling: boolean };
  initialPreferences?: CustomerPreferences;
}) {
  const searchParams = useSearchParams();
  const resolvedParamTab = resolveAccountTab(searchParams.get('tab'));
  const initialTab: AccountTabId = resolvedParamTab ?? 'overview';

  const {
    favs,
    savedForLater,
    moveSavedToCart,
    removeSaved,
    addToCart,
    openCartDrawer,
    openSizeGuide,
    openAdviceModal,
    notify,
    authUser,
    authLoaded,
    brands,
    brandMap,
    refreshAuth,
    logout,
  } = useMarketplace();

  const [tab, setTab] = useState<AccountTabId>(initialTab);
  const [profile, setProfile] = useState<BeautyProfile>(initialProfile);
  const [addresses, setAddresses] = useState<CustomerAddress[]>(initialAddresses);
  const [loyaltyPoints, setLoyaltyPoints] = useState<number>(initialLoyaltyPoints);
  const [promotions, setPromotions] = useState<Promotion[]>(initialPromotions);
  const [tickets, setTickets] = useState<SavTicket[]>(initialTickets);
  const [consents, setConsents] = useState(initialConsents);
  const [preferences, setPreferences] = useState<CustomerPreferences>(initialPreferences);
  const [savingSettings, setSavingSettings] = useState(false);
  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  // Sync URL query ?tab=... changes
  useEffect(() => {
    if (resolvedParamTab) {
      setTab(resolvedParamTab);
    }
  }, [resolvedParamTab]);

  // Orders filters & invoice modal
  const [orderFilter, setOrderFilter] = useState<'all' | 'active' | 'delivered' | 'refunded'>('all');
  const [orderQuery, setOrderQuery] = useState('');
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Copy code feedback
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [redeeming, setRedeeming] = useState(false);

  // Preferred payment stored client-side after mount
  const [preferredPay, setPreferredPay] = useState<PaymentId>('orange-money');
  useEffect(() => {
    try {
      const rawSaved = localStorage.getItem('rak_preferred_pay') as PaymentId | null;
      const saved = rawSaved === 'momo' ? 'orange-money' : rawSaved;
      if (saved && PAYMENT_OPTIONS.some((o) => o.id === saved)) {
        setPreferredPay(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Address creation drawer
  const [addrFormOpen, setAddrFormOpen] = useState(false);
  const [newAddr, setNewAddr] = useState({
    label: 'Domicile',
    fullName: authUser?.fullName ?? 'Mireille Kouassi',
    street: '',
    zip: '01 BP',
    city: authUser?.city ?? 'Abidjan',
    country: "Côte d'Ivoire",
    phone: authUser?.phone ?? '+225 07 12 34 56 78',
    isDefault: false,
  });

  // Security / Identity info state
  const [identityForm, setIdentityForm] = useState({
    fullName: authUser?.fullName ?? 'Mireille Kouassi',
    phone: authUser?.phone ?? '+225 07 12 34 56 78',
    city: authUser?.city ?? 'Abidjan',
  });
  useEffect(() => {
    if (authUser) {
      setIdentityForm({
        fullName: authUser.fullName,
        phone: authUser.phone || '+225 07 12 34 56 78',
        city: authUser.city || 'Abidjan',
      });
    }
  }, [authUser]);

  // SAV Form
  const [savForm, setSavForm] = useState({
    orderNo: initialOrders[0]?.no ?? '',
    itemName: initialOrders[0]?.items[0]?.name ?? 'Mule Ayo',
    type: 'Échange de pointure (gratuit)',
    reason: 'Taille trop petite',
    comment: '',
  });

  const displayName = authUser?.fullName ?? identityForm.fullName;
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const favProducts = useMemo(
    () => favs.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p)),
    [favs, byId]
  );

  // Compute order totals and latest active order
  const totalSpent = useMemo(
    () => initialOrders.filter((o) => o.status !== 5).reduce((s, o) => s + o.total, 0),
    [initialOrders]
  );
  const latestOrder = initialOrders[0] ?? null;

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return initialOrders.filter((o) => {
      if (orderFilter === 'active' && (o.status === 4 || o.status === 5)) return false;
      if (orderFilter === 'delivered' && o.status !== 4) return false;
      if (orderFilter === 'refunded' && o.status !== 5) return false;
      if (q) {
        const hay = `${o.no} ${o.items.map((i) => i.name).join(' ')} ${o.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialOrders, orderFilter, orderQuery]);

  // Beauty profile completion & tailored recommendations
  const profileCompletion = useMemo(() => {
    const groups = [
      profile.olfactoryFamilies.length > 0,
      profile.hairTexture.length > 0,
      profile.hairLength.length > 0,
      profile.shoeSize.length > 0,
      profile.occasions.length > 0,
    ];
    return Math.round((groups.filter(Boolean).length / groups.length) * 100);
  }, [profile]);

  const tailoredRecommendations = useMemo(() => {
    const scored = products.map((p) => {
      let score = 0;
      if (p.brand === 'essence' && p.family && profile.olfactoryFamilies.includes(p.family)) {
        score += 3;
      }
      if (
        p.brand === 'hair' &&
        p.texture &&
        profile.hairTexture.some((t) => p.texture!.toLowerCase().includes(t.slice(0, 4).toLowerCase()))
      ) {
        score += 3;
      }
      if (
        p.brand === 'sandale' &&
        p.sizes &&
        profile.shoeSize.some((sz) => p.sizes!.includes(Number(sz)) && !p.out?.includes(Number(sz)))
      ) {
        score += 3;
      }
      if (p.badge) score += 1;
      return { product: p, score };
    });
    return scored
      .sort((a, b) => b.score - a.score || b.product.rating - a.product.rating)
      .slice(0, 4)
      .map((s) => s.product);
  }, [products, profile]);

  const tier = computeTier(loyaltyPoints);
  const pointsValueFcfa = Math.floor(loyaltyPoints * 10);

  function togglePref(field: keyof BeautyProfile, val: string) {
    setProfile((prev) => ({
      ...prev,
      [field]: prev[field].includes(val)
        ? prev[field].filter((x) => x !== val)
        : [...prev[field], val],
    }));
  }

  async function saveProfile() {
    const res = await fetch('/api/account', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ beautyProfile: profile }),
    });
    if (res.ok) notify('Profil beauté enregistré.');
  }

  async function addAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!newAddr.street.trim() || !newAddr.fullName.trim()) return;
    const res = await fetch('/api/account', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newAddress: newAddr }),
    });
    if (res.ok) {
      const data = await res.json();
      setAddresses(data.addresses);
      setAddrFormOpen(false);
      setNewAddr((prev) => ({ ...prev, street: '', isDefault: false }));
      notify('Nouvelle adresse ajoutée.');
    }
  }

  async function setDefaultAddress(id: string) {
    const res = await fetch('/api/account', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ defaultAddressId: id }),
    });
    if (res.ok) {
      const data = await res.json();
      setAddresses(data.addresses);
      notify('Adresse par défaut mise à jour.');
    }
  }

  async function removeAddress(id: string) {
    const res = await fetch('/api/account', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deleteAddressId: id }),
    });
    if (res.ok) {
      const data = await res.json();
      setAddresses(data.addresses);
      notify('Adresse supprimée.');
    }
  }

  async function redeemLoyaltyPoints(points: number) {
    setRedeeming(true);
    try {
      const res = await fetch('/api/account', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ redeemPoints: { points } }),
      });
      const data = (await res.json()) as {
        loyaltyPoints?: number;
        promotions?: Promotion[];
        createdVoucher?: Promotion;
        error?: string;
      };
      if (!res.ok) {
        notify(data.error || 'Conversion impossible.');
        return;
      }
      if (typeof data.loyaltyPoints === 'number') setLoyaltyPoints(data.loyaltyPoints);
      if (Array.isArray(data.promotions)) setPromotions(data.promotions);
      if (data.createdVoucher) {
        notify(`Bon ${data.createdVoucher.code} (−${formatFcfa(data.createdVoucher.value)}) généré !`);
      }
    } finally {
      setRedeeming(false);
    }
  }

  async function saveIdentityAndConsents(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch('/api/account', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updateProfileInfo: identityForm,
          consents,
          preferences,
        }),
      });
      if (res.ok) {
        await refreshAuth();
        notify('Paramètres enregistrés avec succès.');
      } else {
        notify('Impossible d’enregistrer vos paramètres.');
      }
    } finally {
      setSavingSettings(false);
    }
  }

  async function savePreferencesOnly() {
    setSavingSettings(true);
    try {
      const res = await fetch('/api/account', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences, consents }),
      });
      if (res.ok) {
        notify('Préférences de commande et notifications enregistrées.');
      }
    } finally {
      setSavingSettings(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (pwdForm.newPassword.trim().length < 8) {
      setPwdError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdError('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }

    setPwdSaving(true);
    try {
      const res = await fetch('/api/account', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          changePassword: {
            currentPassword: pwdForm.currentPassword,
            newPassword: pwdForm.newPassword,
          },
        }),
      });
      const data = (await res.json()) as { error?: string; passwordUpdated?: boolean };
      if (!res.ok) {
        setPwdError(data.error || 'Modification du mot de passe impossible.');
        return;
      }
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwdSuccess('Mot de passe mis à jour et sécurisé.');
      notify('Votre mot de passe a été modifié.');
    } finally {
      setPwdSaving(false);
    }
  }

  function resetCookiePreferences() {
    try {
      localStorage.removeItem('rak_cookie_consent');
    } catch {
      // ignore storage errors
    }
    notify('Préférences cookies réinitialisées. Le bandeau réapparaîtra au prochain chargement.');
  }

  function exportPersonalDataJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      account: {
        fullName: displayName,
        email: authUser?.email ?? 'mireille.kouassi@example.com',
        phone: identityForm.phone,
        city: identityForm.city,
        loyaltyPoints,
        tier: tier.name,
      },
      beautyProfile: profile,
      preferences: {
        ...preferences,
        preferredPayment: preferredPay,
      },
      consents,
      addresses,
      favorites: favProducts.map((p) => ({ id: p.id, name: p.name, brand: p.brand })),
      orders: initialOrders.map((o) => ({
        no: o.no,
        date: o.date,
        total: o.total,
        ship: o.ship,
        pay: o.pay,
        itemsCount: o.items.length,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rak-group-mes-donnees-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Export RGPD de vos données téléchargé (JSON).');
  }

  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/sav', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(savForm),
    });
    if (res.ok) {
      const data = await res.json();
      setTickets((prev) => [data.ticket, ...prev]);
      setSavForm((prev) => ({ ...prev, comment: '' }));
      notify(`Demande ${data.ticket.id} créée.`);
    }
  }

  function reorder(order: Order) {
    for (const item of order.items) {
      addToCart(
        {
          key: `${item.id}|${item.label}`,
          id: item.id,
          label: item.label,
          price: item.price,
          qty: item.qty,
        },
        true
      );
    }
    notify('Articles de la commande ajoutés au panier.', true);
    openCartDrawer();
  }

  function addAllFavsToCart() {
    if (favProducts.length === 0) return;
    for (const p of favProducts) {
      const sel = defaultSelection(p);
      const label = variantLabel(p, sel);
      addToCart(
        {
          key: `${p.id}|${label}`,
          id: p.id,
          label,
          price: unitPrice(p, sel),
          qty: 1,
        },
        true
      );
    }
    notify(`${favProducts.length} favori(s) ajoutés au panier.`, true);
    openCartDrawer();
  }

  async function copyVoucherCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // clipboard unavailable
    }
    setCopiedCode(code);
    notify(`Code ${code} copié.`);
    setTimeout(() => setCopiedCode(null), 2200);
  }

  function selectPreferredPay(id: PaymentId) {
    setPreferredPay(id);
    try {
      localStorage.setItem('rak_preferred_pay', id);
    } catch {
      // ignore storage errors
    }
    notify('Moyen de paiement favori enregistré.');
  }

  const navTabs: Array<{
    id: AccountTabId;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'overview', label: "Vue d'ensemble", icon: <LayoutDashboard size={17} /> },
    { id: 'orders', label: 'Commandes & Suivi', icon: <Box size={17} />, badge: initialOrders.length },
    { id: 'loyalty', label: 'Fidélité & Privilèges', icon: <Award size={17} /> },
    {
      id: 'favs',
      label: 'Favoris & Sauvegardes',
      icon: <Heart size={17} />,
      badge: favProducts.length + savedForLater.length,
    },
    { id: 'profile', label: 'Profil beauté', icon: <Sparkles size={17} /> },
    { id: 'addresses', label: 'Adresses', icon: <MapPin size={17} />, badge: addresses.length },
    {
      id: 'returns',
      label: 'SAV, Retours & Conseils',
      icon: <RefreshCw size={17} />,
      badge: tickets.length + initialAdviceRequests.length,
    },
    { id: 'payments', label: 'Paiements & Factures', icon: <CreditCard size={17} /> },
    { id: 'settings', label: 'Paramètres', icon: <Settings size={17} /> },
  ];

  const openSavCount = tickets.filter((t) => t.status !== 'Résolu').length;

  return (
    <div className="container acc-page">
      {/* 1. Hero Exécutif Cliente */}
      <section className="acc-hero">
        <img src="/images/brands/essence.png" alt="" className="acc-hero-bg" aria-hidden="true" />
        <div className="acc-hero-scrim" aria-hidden="true" />

        <div className="acc-hero-top">
          <div className="acc-hero-identity">
            <div className="acc-hero-avatar">
              <span>{initials}</span>
              {authUser && <i className="acc-online-dot" title="Session vérifiée" />}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="acc-hero-badges">
                <span className="acc-tier-pill">
                  <Crown size={12} /> {tier.name}
                </span>
                <span className="acc-status-pill">
                  {authUser ? 'Compte vérifié' : 'Aperçu invité'}
                </span>
              </div>
              <h1>Bonjour, {displayName}</h1>
              <p>
                {authUser ? authUser.email : 'mireille.kouassi@example.com'} ·{' '}
                {identityForm.city} · Un compte unique pour Rak&apos;Essence, Rak&apos;hair, Mô
                Sandales et Vos Épices 100% BIO
              </p>
            </div>
          </div>

          <div className="acc-hero-actions">
            {authUser?.role === 'admin' && (
              <Link href="/admin" className="btn btn-gold">
                <LayoutDashboard size={15} /> Tableau de bord
              </Link>
            )}
            <Link
              href="/look"
              className={authUser?.role === 'admin' ? 'acc-ghost-btn' : 'btn btn-gold'}
            >
              <Sparkles size={15} /> Composer mon look
            </Link>
            <button type="button" className="acc-ghost-btn" onClick={() => setTab('settings')}>
              <Settings size={15} /> Paramètres
            </button>
            <button type="button" className="acc-ghost-btn" onClick={openSizeGuide}>
              <Ruler size={15} /> Pointures
            </button>
            <button type="button" className="acc-ghost-btn" onClick={() => openAdviceModal()}>
              <MessageCircle size={15} /> Conseil Hair
            </button>
            {authUser ? (
              <button type="button" className="acc-ghost-btn" onClick={() => void logout()}>
                <LogOut size={15} /> Déconnexion
              </button>
            ) : (
              authLoaded && (
                <Link href="/connexion" className="acc-ghost-btn">
                  <UserCheck size={15} /> Se connecter
                </Link>
              )
            )}
          </div>
        </div>

        {/* 4 KPI Strip */}
        <div className="acc-kpi-grid">
          <button type="button" className="acc-kpi-card" onClick={() => setTab('orders')}>
            <small>Commandes passées</small>
            <b>{initialOrders.length}</b>
            <span>Cumul : {formatFcfa(totalSpent)}</span>
          </button>
          <button type="button" className="acc-kpi-card" onClick={() => setTab('loyalty')}>
            <small>Points fidélité</small>
            <b>{loyaltyPoints.toLocaleString('fr-FR')} pts</b>
            <span>Valeur estimée : {formatFcfa(pointsValueFcfa)}</span>
          </button>
          <button type="button" className="acc-kpi-card" onClick={() => setTab('favs')}>
            <small>Favoris &amp; Sauvegardes</small>
            <b>
              {favProducts.length} + {savedForLater.length}
            </b>
            <span>Pièces mises de côté</span>
          </button>
          <button type="button" className="acc-kpi-card" onClick={() => setTab('returns')}>
            <small>SAV &amp; Conseils</small>
            <b>{tickets.length + initialAdviceRequests.length}</b>
            <span>{openSavCount} dossier(s) en cours</span>
          </button>
        </div>
      </section>

      {/* 2. Layout Sidebar 9 onglets + Contenu */}
      <div className="acc-layout">
        <aside className="acc-side-card">
          <div className="acc-side-title">Espace personnel</div>
          <nav className="acc-nav" aria-label="Navigation espace client">
            {navTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`acc-nav-btn${tab === t.id ? ' active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                <span className="acc-nav-left">
                  {t.icon}
                  <span>{t.label}</span>
                </span>
                {typeof t.badge === 'number' && t.badge > 0 && (
                  <span className="acc-nav-badge">{t.badge}</span>
                )}
              </button>
            ))}
          </nav>

          {looks.length > 0 && (
            <div className="acc-side-look">
              <span className="eyebrow" style={{ color: '#E2C48B' }}>
                Suggestion atelier
              </span>
              <b>{looks[0].name}</b>
              <p>{looks[0].occasion} · −10 % automatiques sur les 3 marques.</p>
              <Link href={`/look?preset=${looks[0].slug}`} className="link" style={{ color: '#E2C48B', fontSize: 12.5 }}>
                Découvrir ce look →
              </Link>
            </div>
          )}
        </aside>

        <main className="acc-main">
          {/* ============ TAB 1 : OVERVIEW ============ */}
          {tab === 'overview' && (
            <div className="acc-stack">
              {!authUser && authLoaded && (
                <div className="acc-guest-banner">
                  <div>
                    <b>Mode aperçu invité</b>
                    <p className="muted" style={{ fontSize: 13 }}>
                      Connectez-vous ou créez votre compte unique pour lier vos commandes, adresses
                      et bons fidélité à votre session personnelle.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <Link href="/connexion" className="btn btn-dark" style={{ padding: '9px 16px', fontSize: 12.5 }}>
                      Connexion
                    </Link>
                    <Link href="/inscription" className="btn btn-outline" style={{ padding: '9px 16px', fontSize: 12.5 }}>
                      Créer un compte
                    </Link>
                  </div>
                </div>
              )}

              {latestOrder && (
                <section className="acc-panel">
                  <div className="acc-panel-head">
                    <div>
                      <span className="eyebrow">Suivi en direct</span>
                      <h2>Dernière commande {latestOrder.no}</h2>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ padding: '8px 14px', fontSize: 12 }}
                      onClick={() => setTab('orders')}
                    >
                      Toutes mes commandes ({initialOrders.length})
                    </button>
                  </div>

                  <div className="acc-live-order">
                    <div className="acc-live-meta">
                      <div>
                        <span className="pill green">
                          {latestOrder.isCod && latestOrder.status === 1
                            ? 'Confirmée · À régler à la livraison'
                            : latestOrder.isCod && latestOrder.status === 4
                              ? 'Livrée & réglée'
                              : ['', 'Payée', 'En préparation', 'Expédiée', 'Livrée', 'Remboursée'][latestOrder.status]}
                        </span>
                        <span className="muted" style={{ fontSize: 13, marginLeft: 10 }}>
                          {latestOrder.date} · {latestOrder.ship}
                          {latestOrder.carrier ? ` · ${latestOrder.carrier}` : ''}
                        </span>
                      </div>
                      <b style={{ fontSize: 18, fontVariantNumeric: 'tabular-nums' }}>
                        {formatFcfa(latestOrder.total)}
                      </b>
                    </div>

                    {latestOrder.status !== 5 && (
                      <div className="timeline">
                        {(latestOrder.isCod
                          ? ['Confirmée', 'En préparation', 'Expédiée', 'Livrée & réglée']
                          : ['Payée', 'En préparation', 'Expédiée', 'Livrée']
                        ).map((label, i) => (
                          <div
                            key={label}
                            className={`tl-step ${i < latestOrder.status ? 'done' : ''}`}
                          >
                            <i />
                            {label}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="acc-live-foot">
                      <div className="acc-live-thumbs">
                        {latestOrder.items.map((item, i) => {
                          const prod = byId.get(item.id);
                          return (
                            prod && (
                              <Link
                                key={`${item.id}-${i}`}
                                href={`/produits/${prod.id}`}
                                className="acc-mini-thumb"
                                title={prod.name}
                              >
                                <ProductArt product={prod} />
                              </Link>
                            )
                          );
                        })}
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: '8px 14px', fontSize: 12 }}
                          onClick={() => setInvoiceOrder(latestOrder)}
                        >
                          <Printer size={14} /> Facture
                        </button>
                        <button
                          type="button"
                          className="btn btn-dark"
                          style={{ padding: '8px 14px', fontSize: 12 }}
                          onClick={() => reorder(latestOrder)}
                        >
                          Recommander
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <span className="eyebrow">Basé sur votre profil beauté ({profileCompletion} %)</span>
                    <h2>Sélection sur mesure pour vous</h2>
                  </div>
                  <button
                    type="button"
                    className="link"
                    onClick={() => setTab('profile')}
                    style={{ fontSize: 13 }}
                  >
                    Ajuster mes préférences →
                  </button>
                </div>

                <div className="grid">
                  {tailoredRecommendations.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </section>

              <section className="acc-shortcuts-grid">
                <button type="button" className="acc-shortcut" onClick={() => setTab('loyalty')}>
                  <Award size={20} color="#B08D57" />
                  <div>
                    <b>Convertir {loyaltyPoints} points</b>
                    <small className="muted">Obtenez un bon jusqu&apos;à −12 000 FCFA</small>
                  </div>
                  <ArrowRight size={15} />
                </button>
                <button type="button" className="acc-shortcut" onClick={openSizeGuide}>
                  <Ruler size={20} color="#2F6B5E" />
                  <div>
                    <b>Guide des pointures cm</b>
                    <small className="muted">Équivalence exacte EU / UK / US</small>
                  </div>
                  <ArrowRight size={15} />
                </button>
                <button type="button" className="acc-shortcut" onClick={() => openAdviceModal()}>
                  <MessageCircle size={20} color="#8A5A2B" />
                  <div>
                    <b>Conseil Rak Hair 24 h</b>
                    <small className="muted">Longueur, texture et densité</small>
                  </div>
                  <ArrowRight size={15} />
                </button>
                <Link href="/offres" className="acc-shortcut">
                  <Gift size={20} color="#7A3E5C" />
                  <div>
                    <b>Privilèges &amp; Ventes flash</b>
                    <small className="muted">Codes promo actifs &amp; coffrets</small>
                  </div>
                  <ArrowRight size={15} />
                </Link>
              </section>
            </div>
          )}

          {/* ============ TAB 2 : ORDERS ============ */}
          {tab === 'orders' && (
            <section className="acc-panel">
              <div className="acc-panel-head">
                <div>
                  <h2>Mes commandes &amp; suivis</h2>
                </div>
              </div>

              <div className="acc-order-filters">
                <div className="showcase-tabs" style={{ marginBottom: 0 }}>
                  {(
                    [
                      ['all', `Toutes (${initialOrders.length})`],
                      ['active', 'En cours'],
                      ['delivered', 'Livrées'],
                      ['refunded', 'Remboursées'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`showcase-tab${orderFilter === key ? ' active' : ''}`}
                      onClick={() => setOrderFilter(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="cat-search-box">
                  <Search size={14} color="#7A6F66" />
                  <input
                    value={orderQuery}
                    onChange={(e) => setOrderQuery(e.target.value)}
                    placeholder="N° commande, article, ville…"
                  />
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="empty">Aucune commande ne correspond à ce filtre.</div>
              ) : (
                <div className="acc-stack" style={{ marginTop: 16 }}>
                  {filteredOrders.map((o) => (
                    <div key={o.no} className="order-card acc-order-card">
                      <div className="order-head">
                        <div>
                          <b>{o.no}</b>{' '}
                          <span className="muted" style={{ fontSize: 13 }}>
                            · {o.date} · {o.ship}
                            {o.trackingNumber ? ` · Suivi ${o.trackingNumber}` : ''}
                          </span>
                        </div>
                        <span className={`pill ${o.status === 4 ? 'green' : ''}`}>
                          {o.isCod && o.status === 1
                            ? 'Confirmée · À régler à la livraison'
                            : o.isCod && o.status === 4
                              ? 'Livrée & réglée'
                              : ['', 'Payée', 'En préparation', 'Expédiée', 'Livrée', 'Remboursée / Annulée'][o.status]}
                        </span>
                      </div>

                      <div className="order-items">
                        {o.items.map((item, idx) => {
                          const p = byId.get(item.id);
                          const bg = p?.bg ?? getBrandOrFallback(item.brand, brandMap).bg;
                          return (
                            <div
                              key={`${item.id}-${idx}`}
                              className="oi"
                              title={`${item.name} · ${item.label} × ${item.qty}`}
                              style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                            >
                              {p && <ProductArt product={p} />}
                            </div>
                          );
                        })}
                        <div className="acc-order-total-box">
                          <span className="muted" style={{ fontSize: 12 }}>
                            {o.pay}
                            {o.isCod
                              ? o.paymentStatus === 'cod_collected' || o.status === 4
                                ? ' · Encaissée'
                                : ' · À régler à la remise'
                              : ' · Paiement unique'}
                          </span>
                          <br />
                          <b style={{ fontSize: 18, fontWeight: 600 }}>{formatFcfa(o.total)}</b>
                        </div>
                      </div>

                      {o.status === 5 ? (
                        <div className="muted" style={{ fontSize: 13, padding: '8px 0' }}>
                          Commande remboursée / annulée{o.refundReason ? ` · ${o.refundReason}` : ''}.
                        </div>
                      ) : (
                        <div className="timeline">
                          {(o.isCod
                            ? ['Confirmée', 'En préparation', 'Expédiée', 'Livrée & réglée']
                            : ['Payée', 'En préparation', 'Expédiée', 'Livrée']
                          ).map((label, i) => (
                            <div key={label} className={`tl-step ${i < o.status ? 'done' : ''}`}>
                              <i />
                              {label}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="order-actions">
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => setInvoiceOrder(o)}
                        >
                          <Printer size={14} /> Facture &amp; détail
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => {
                            setSavForm((prev) => ({
                              ...prev,
                              orderNo: o.no,
                              itemName: o.items[0]?.name ?? prev.itemName,
                            }));
                            setTab('returns');
                          }}
                        >
                          Retour / échange
                        </button>
                        <button type="button" className="btn btn-dark" onClick={() => reorder(o)}>
                          Commander à nouveau
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ============ TAB 3 : LOYALTY ============ */}
          {tab === 'loyalty' && (
            <div className="acc-stack">
              <section className="acc-loyalty-card">
                <div className="acc-loyalty-top">
                  <div>
                    <span className="eyebrow" style={{ color: '#E2C48B' }}>
                      Carte Membre Digitale
                    </span>
                    <h2>{tier.name}</h2>
                  </div>
                  <div className="acc-loyalty-pts">
                    <b>{loyaltyPoints.toLocaleString('fr-FR')}</b>
                    <span>points cumulés</span>
                  </div>
                </div>

                <div className="acc-loyalty-bar-wrap">
                  <div className="acc-loyalty-bar-meta">
                    <span>
                      {tier.nextName
                        ? `Plus que ${Math.max(0, tier.nextThreshold - loyaltyPoints)} pts pour « ${tier.nextName} »`
                        : 'Niveau maximal atteint · Tous les privilèges VIP actifs'}
                    </span>
                    <b>{tier.progressPct} %</b>
                  </div>
                  <div className="progress" style={{ background: 'rgba(255,255,255,0.14)', margin: '8px 0 0' }}>
                    <i style={{ width: `${tier.progressPct}%`, background: '#E2C48B' }} />
                  </div>
                </div>

                <div className="acc-loyalty-perks">
                  <span>
                    <CheckCircle2 size={14} color="#E2C48B" /> 1 000 FCFA dépensés = 10 points
                  </span>
                  <span>
                    <Truck size={14} color="#52B79A" /> Livraison offerte dès 40 000 FCFA
                  </span>
                  <span>
                    <Gift size={14} color="#C77DA0" /> −10 % automatiques sur le look 3 marques
                  </span>
                </div>
              </section>

              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <span className="eyebrow">Convertisseur instantané</span>
                    <h2>Échanger mes points en bons d&apos;achat</h2>
                  </div>
                </div>

                <div className="acc-redeem-grid">
                  <div className="acc-redeem-card">
                    <div>
                      <span className="pill">Palier 500 pts</span>
                      <h3>Bon de {formatFcfa(5000)}</h3>
                      <p className="muted">Valable 90 jours sur les 3 marques dès 10 000 FCFA d&apos;achat.</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-dark"
                      disabled={redeeming || loyaltyPoints < 500}
                      onClick={() => void redeemLoyaltyPoints(500)}
                    >
                      Convertir 500 pts
                    </button>
                  </div>

                  <div className="acc-redeem-card">
                    <div>
                      <span className="pill" style={{ background: '#F3E6CF', color: '#1B1613' }}>
                        Meilleur ratio · 1 000 pts
                      </span>
                      <h3>Bon de {formatFcfa(12000)}</h3>
                      <p className="muted">Cumulable avec −10 % Look complet dès 24 000 FCFA.</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-gold"
                      disabled={redeeming || loyaltyPoints < 1000}
                      onClick={() => void redeemLoyaltyPoints(1000)}
                    >
                      Convertir 1 000 pts
                    </button>
                  </div>
                </div>
              </section>

              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <span className="eyebrow">Portefeuille avantages</span>
                    <h2>Mes codes &amp; bons disponibles ({promotions.length})</h2>
                  </div>
                </div>

                <div className="acc-voucher-grid">
                  {promotions.map((pr) => (
                    <div key={pr.id} className="acc-voucher-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                        <span className="pill">
                          {pr.scope === 'all' ? 'Tout le groupe' : getBrandOrFallback(pr.scope, brandMap).name}
                        </span>
                        <small className="muted">Exp. {pr.endsAt}</small>
                      </div>
                      <b>{pr.name}</b>
                      <small className="muted">
                        {pr.type === 'percent'
                          ? `−${pr.value} %`
                          : pr.type === 'free_shipping'
                            ? 'Livraison offerte'
                            : `−${formatFcfa(pr.value)}`}{' '}
                        {pr.minOrder > 0 ? `· Min. ${formatFcfa(pr.minOrder)}` : ''}
                      </small>
                      <div className="offers-code-row">
                        <code>{pr.code}</code>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: '7px 12px', fontSize: 12 }}
                          onClick={() => void copyVoucherCode(pr.code)}
                        >
                          {copiedCode === pr.code ? (
                            <>
                              <Check size={13} /> Copié
                            </>
                          ) : (
                            <>
                              <Copy size={13} /> Copier
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* ============ TAB 4 : FAVS & SAVED FOR LATER ============ */}
          {tab === 'favs' && (
            <div className="acc-stack">
              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <h2>Mes coups de cœur ({favProducts.length})</h2>
                  </div>
                  {favProducts.length > 0 && (
                    <button type="button" className="btn btn-dark" onClick={addAllFavsToCart}>
                      <ShoppingBag size={15} /> Tout ajouter au panier
                    </button>
                  )}
                </div>

                {favProducts.length > 0 ? (
                  <div className="grid">
                    {favProducts.map((p) => (
                      <ProductCard key={p.id} product={p} />
                    ))}
                  </div>
                ) : (
                  <div className="empty">
                    Aucun favori enregistré. Cliquez sur le cœur d&apos;un produit pour l&apos;ajouter.
                  </div>
                )}
              </section>

              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <span className="eyebrow">Depuis le panier</span>
                    <h2>Articles sauvegardés pour plus tard ({savedForLater.length})</h2>
                  </div>
                </div>

                {savedForLater.length === 0 ? (
                  <p className="muted" style={{ fontSize: 13.5 }}>
                    Aucun article mis de côté depuis votre panier pour le moment.
                  </p>
                ) : (
                  <div className="acc-stack">
                    {savedForLater.map((item) => {
                      const prod = byId.get(item.id);
                      return (
                        <div key={item.key} className="acc-saved-row">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                            <div className="acc-mini-thumb">
                              {prod && <ProductArt product={prod} />}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <b>{prod?.name ?? item.id}</b>
                              <div className="muted" style={{ fontSize: 12.5 }}>
                                {item.label} · Qté {item.qty} · {formatFcfa(item.price * item.qty)}
                              </div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-dark"
                              style={{ padding: '8px 14px', fontSize: 12 }}
                              onClick={() => moveSavedToCart(item.key)}
                            >
                              <Bookmark size={13} /> Remettre au panier
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline"
                              style={{ padding: '8px 12px', fontSize: 12 }}
                              onClick={() => removeSaved(item.key)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ============ TAB 5 : BEAUTY PROFILE ============ */}
          {tab === 'profile' && (
            <section className="acc-panel">
              <div className="acc-panel-head">
                <div>
                  <span className="eyebrow">Personnalisation intelligente</span>
                  <h2>Mon profil beauté ({profileCompletion} % complété)</h2>
                </div>
                <button type="button" className="btn btn-outline" onClick={openSizeGuide}>
                  <Ruler size={14} /> Calculateur pointures (cm)
                </button>
              </div>

              <div className="progress" style={{ marginBottom: 20 }}>
                <i style={{ width: `${profileCompletion}%` }} />
              </div>

              <div>
                {(
                  [
                    [
                      'olfactoryFamilies',
                      "Familles olfactives préférées (Rak'Essence)",
                      ['Orientale', 'Florale', 'Gourmande', 'Boisée', 'Fraîche'],
                    ],
                    [
                      'hairTexture',
                      'Texture de cheveux (Rak Hair)',
                      ['Lisse', 'Ondulés', 'Bouclés', 'Crépus'],
                    ],
                    [
                      'hairLength',
                      'Longueur souhaitée',
                      ['Court (8–12")', 'Mi-long (14–18")', 'Long (20–24")', 'Très long (26"+)'],
                    ],
                    [
                      'shoeSize',
                      'Pointure habituelle (Mo Sandale)',
                      ['36', '37', '38', '39', '40', '41', '42'],
                    ],
                    [
                      'occasions',
                      'Occasions à venir',
                      ['Mariage', 'Soirée', 'Vacances', 'Quotidien', 'Cadeau'],
                    ],
                  ] as const
                ).map(([field, title, values]) => (
                  <div key={field} style={{ marginBottom: 22 }}>
                    <h4 className="acc-group-title">{title}</h4>
                    <div className="opts">
                      {values.map((v) => (
                        <button
                          key={v}
                          type="button"
                          className={`opt ${profile[field].includes(v) ? 'active' : ''}`}
                          style={{ borderRadius: 999 }}
                          onClick={() => togglePref(field, v)}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <button type="button" className="btn btn-dark" onClick={saveProfile}>
                  <Check size={15} /> Enregistrer mon profil beauté
                </button>
              </div>
            </section>
          )}

          {/* ============ TAB 6 : ADDRESSES ============ */}
          {tab === 'addresses' && (
            <section className="acc-panel">
              <div className="acc-panel-head">
                <div>
                  <span className="eyebrow">Livraison &amp; Retrait</span>
                  <h2>Mon carnet d&apos;adresses ({addresses.length})</h2>
                </div>
                <button
                  type="button"
                  className="btn btn-dark"
                  onClick={() => setAddrFormOpen((v) => !v)}
                >
                  <Plus size={15} /> Ajouter une adresse
                </button>
              </div>

              {addrFormOpen && (
                <form className="acc-addr-form" onSubmit={addAddress}>
                  <div className="fields">
                    <div className="field">
                      <label>Libellé</label>
                      <select
                        value={newAddr.label}
                        onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                      >
                        <option>Domicile</option>
                        <option>Bureau</option>
                        <option>Autre</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>Nom complet</label>
                      <input
                        required
                        value={newAddr.fullName}
                        onChange={(e) => setNewAddr({ ...newAddr, fullName: e.target.value })}
                      />
                    </div>
                    <div className="field full">
                      <label>Rue / Quartier</label>
                      <input
                        required
                        value={newAddr.street}
                        onChange={(e) => setNewAddr({ ...newAddr, street: e.target.value })}
                        placeholder="ex. Cocody Angré, Rue des Jardins"
                      />
                    </div>
                    <div className="field">
                      <label>Ville</label>
                      <input
                        required
                        value={newAddr.city}
                        onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Pays</label>
                      <input
                        required
                        value={newAddr.country}
                        onChange={(e) => setNewAddr({ ...newAddr, country: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Téléphone</label>
                      <input
                        required
                        value={newAddr.phone}
                        onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
                      />
                    </div>
                    <div className="field" style={{ justifyContent: 'flex-end' }}>
                      <label className="auth-check">
                        <input
                          type="checkbox"
                          checked={newAddr.isDefault}
                          onChange={(e) =>
                            setNewAddr({ ...newAddr, isDefault: e.target.checked })
                          }
                        />
                        <span>Définir comme adresse principale</span>
                      </label>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                    <button type="submit" className="btn btn-dark">
                      Enregistrer l&apos;adresse
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setAddrFormOpen(false)}
                    >
                      Annuler
                    </button>
                  </div>
                </form>
              )}

              <div className="addr-grid">
                {addresses.map((addr) => (
                  <div key={addr.id} className="addr acc-addr-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className={`pill ${addr.isDefault ? 'green' : ''}`}>
                        {addr.isDefault ? 'Par défaut' : addr.label}
                      </span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {!addr.isDefault && (
                          <button
                            type="button"
                            className="link"
                            style={{ fontSize: 12 }}
                            onClick={() => void setDefaultAddress(addr.id)}
                          >
                            Définir par défaut
                          </button>
                        )}
                        {addresses.length > 1 && (
                          <button
                            type="button"
                            className="muted"
                            aria-label="Supprimer l'adresse"
                            onClick={() => void removeAddress(addr.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                    <p style={{ marginTop: 12 }}>
                      <b>{addr.fullName}</b>
                      <br />
                      {addr.street}
                      <br />
                      {addr.zip} {addr.city}, {addr.country}
                      <br />
                      {addr.phone}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ============ TAB 7 : RETURNS & ADVICE ============ */}
          {tab === 'returns' && (
            <div className="acc-stack">
              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <span className="eyebrow">Service attentionné</span>
                    <h2>Retours, échanges &amp; SAV</h2>
                  </div>
                </div>

                <div className="policy">
                  {brands.map((brand) => (
                    <div key={brand.id} style={{ background: brand.color }}>
                      <b>{brand.name}</b>
                      {brand.returns}
                    </div>
                  ))}
                </div>

                <form className="form-card" onSubmit={createTicket} style={{ marginTop: 16 }}>
                  <h3>Ouvrir une demande</h3>
                  <div className="fields">
                    <div className="field">
                      <label>Commande</label>
                      <select
                        value={savForm.orderNo}
                        onChange={(e) => setSavForm({ ...savForm, orderNo: e.target.value })}
                      >
                        {initialOrders.map((o) => (
                          <option key={o.no} value={o.no}>
                            {o.no} · {o.date}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Article</label>
                      <input
                        required
                        value={savForm.itemName}
                        onChange={(e) => setSavForm({ ...savForm, itemName: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Type de demande</label>
                      <select
                        value={savForm.type}
                        onChange={(e) => setSavForm({ ...savForm, type: e.target.value })}
                      >
                        <option>Échange de pointure (gratuit)</option>
                        <option>Retour et remboursement</option>
                        <option>Produit défectueux</option>
                        <option>Question sur ma commande</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>Motif</label>
                      <select
                        value={savForm.reason}
                        onChange={(e) => setSavForm({ ...savForm, reason: e.target.value })}
                      >
                        <option>Taille trop petite</option>
                        <option>Taille trop grande</option>
                        <option>Ne me convient pas</option>
                        <option>Article endommagé</option>
                      </select>
                    </div>
                    <div className="field full">
                      <label>Commentaire</label>
                      <textarea
                        rows={3}
                        value={savForm.comment}
                        onChange={(e) => setSavForm({ ...savForm, comment: e.target.value })}
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-dark" style={{ marginTop: 16 }}>
                    Valider la demande
                  </button>
                </form>

                {tickets.length > 0 && (
                  <div className="acc-stack" style={{ marginTop: 18 }}>
                    {tickets.map((t) => (
                      <div key={t.id} className="order-card">
                        <div className="order-head">
                          <div>
                            <b>{t.id}</b>{' '}
                            <span className="muted" style={{ fontSize: 13 }}>
                              · {t.type} · {t.itemName} ({t.orderNo})
                            </span>
                          </div>
                          <span className={`pill ${t.status === 'Résolu' ? 'green' : ''}`}>
                            {t.status}
                          </span>
                        </div>
                        <p className="muted" style={{ fontSize: 13 }}>
                          Motif : {t.reason}
                          {t.returnLabelCode ? ` · Étiquette retour : ${t.returnLabelCode}` : ''}
                          {t.voucherCode ? ` · Avoir émis : ${t.voucherCode}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <span className="eyebrow">Accompagnement capillaire &amp; beauté</span>
                    <h2>Mes demandes de conseils ({initialAdviceRequests.length})</h2>
                  </div>
                  <button type="button" className="btn btn-outline" onClick={() => openAdviceModal()}>
                    <MessageCircle size={14} /> Nouveau conseil Rak Hair
                  </button>
                </div>

                {initialAdviceRequests.length === 0 ? (
                  <p className="muted" style={{ fontSize: 13.5 }}>
                    Aucune demande de conseil enregistrée.
                  </p>
                ) : (
                  <div className="acc-stack">
                    {initialAdviceRequests.map((adv) => (
                      <div key={adv.id} className="acc-advice-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                          <b>{adv.productName}</b>
                          <span className="pill">{adv.status ?? 'Nouvelle'}</span>
                        </div>
                        <p className="muted" style={{ fontSize: 13 }}>
                          {adv.occasion} · Texture {adv.texture} · Canal {adv.channel}
                        </p>
                        {adv.advisorNote && (
                          <p style={{ fontSize: 13, color: '#2F6B5E', marginTop: 4 }}>
                            Note experte : {adv.advisorNote}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ============ TAB 8 : PAYMENTS & INVOICES ============ */}
          {tab === 'payments' && (
            <div className="acc-stack">
              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <span className="eyebrow">Encaissement unifié</span>
                    <h2>Moyen de paiement favori</h2>
                  </div>
                  <span className="pill green">
                    <ShieldCheck size={12} /> Mobile Money &amp; Livraison
                  </span>
                </div>

                <div className="acc-pay-grid">
                  {PAYMENT_OPTIONS.map((opt) => {
                    const isSelected = preferredPay === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`acc-pay-card${isSelected ? ' active' : ''}`}
                        onClick={() => selectPreferredPay(opt.id)}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <b>{opt.t}</b>
                          {isSelected && <CheckCircle2 size={16} color="#2F6B5E" />}
                        </div>
                        <small className="muted">{opt.d}</small>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <span className="eyebrow">Justificatifs comptables</span>
                    <h2>Factures &amp; reçus ({initialOrders.length})</h2>
                  </div>
                </div>

                <div className="acc-stack">
                  {initialOrders.map((o) => (
                    <div key={o.no} className="acc-saved-row">
                      <div>
                        <b>Facture {o.no}</b>
                        <div className="muted" style={{ fontSize: 12.5 }}>
                          {o.date} · {o.pay} · {formatFcfa(o.total)}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ padding: '8px 14px', fontSize: 12 }}
                        onClick={() => setInvoiceOrder(o)}
                      >
                        <Printer size={14} /> Ouvrir / Imprimer
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* ============ TAB 9 : PARAMÈTRES ============ */}
          {tab === 'settings' && (
            <div className="acc-stack">
              {/* 1. Identité & Coordonnées */}
              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <span className="eyebrow">Mon compte</span>
                    <h2>Identité &amp; coordonnées</h2>
                  </div>
                  <span className="pill green">
                    <ShieldCheck size={12} /> Compte unique Rak Group
                  </span>
                </div>

                <form onSubmit={saveIdentityAndConsents} className="acc-stack">
                  <div className="fields">
                    <div className="field">
                      <label>Nom complet</label>
                      <input
                        required
                        value={identityForm.fullName}
                        onChange={(e) =>
                          setIdentityForm({ ...identityForm, fullName: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Adresse e-mail</label>
                      <input
                        disabled
                        value={authUser ? authUser.email : 'mireille.kouassi@example.com'}
                        style={{ opacity: 0.72, cursor: 'not-allowed' }}
                      />
                    </div>
                    <div className="field">
                      <label>Téléphone / WhatsApp</label>
                      <input
                        value={identityForm.phone}
                        onChange={(e) =>
                          setIdentityForm({ ...identityForm, phone: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Ville principale</label>
                      <input
                        value={identityForm.city}
                        onChange={(e) =>
                          setIdentityForm({ ...identityForm, city: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button type="submit" className="btn btn-dark" disabled={savingSettings}>
                      <Check size={15} /> {savingSettings ? 'Enregistrement…' : 'Enregistrer mes coordonnées'}
                    </button>
                  </div>
                </form>
              </section>

              {/* 2. Préférences de commande & livraison */}
              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <span className="eyebrow">Expérience d&apos;achat</span>
                    <h2>
                      <SlidersHorizontal size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />
                      Préférences de commande &amp; livraison
                    </h2>
                  </div>
                </div>

                <div className="acc-stack">
                  <div>
                    <div className="acc-group-title">Mode de livraison favori</div>
                    <div className="acc-pref-grid">
                      {(
                        [
                          { id: 'standard', title: 'Standard (48 – 72 h)', sub: 'Offerte dès 40 000 FCFA' },
                          { id: 'express', title: 'Express 24 h', sub: 'Livraison prioritaire Abidjan' },
                          { id: 'relay', title: 'Point Relais', sub: 'Retrait libre en point partenaire' },
                          { id: 'pickup', title: 'Click & Collect 2 h', sub: 'Gratuit en showroom Cocody' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`acc-pref-option${preferences.preferredShipping === opt.id ? ' active' : ''}`}
                          onClick={() =>
                            setPreferences({ ...preferences, preferredShipping: opt.id })
                          }
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <b>{opt.title}</b>
                            {preferences.preferredShipping === opt.id && (
                              <span className="pill green">Favori</span>
                            )}
                          </div>
                          <small className="muted">{opt.sub}</small>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="acc-group-title">Moyen de paiement par défaut</div>
                    <div className="acc-pref-grid">
                      {PAYMENT_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`acc-pref-option${preferredPay === opt.id ? ' active' : ''}`}
                          onClick={() => selectPreferredPay(opt.id)}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <b>{opt.t}</b>
                            {preferredPay === opt.id && <span className="pill green">Actif</span>}
                          </div>
                          <small className="muted">{opt.d}</small>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="acc-switches">
                    <label className="acc-switch-row">
                      <div>
                        <b>Écrin cadeau &amp; carte manuscrite par défaut</b>
                        <small className="muted">Pré-cocher l&apos;emballage signature lors de vos commandes</small>
                      </div>
                      <span className="acc-toggle-switch">
                        <input
                          type="checkbox"
                          checked={preferences.giftWrapByDefault}
                          onChange={(e) =>
                            setPreferences({ ...preferences, giftWrapByDefault: e.target.checked })
                          }
                        />
                        <span className="acc-toggle-slider" />
                      </span>
                    </label>
                  </div>

                  <div className="fields">
                    <div className="field">
                      <label>Fréquence des communications privées</label>
                      <select
                        value={preferences.newsletterFrequency}
                        onChange={(e) =>
                          setPreferences({
                            ...preferences,
                            newsletterFrequency: e.target.value as CustomerPreferences['newsletterFrequency'],
                          })
                        }
                      >
                        <option value="launches">Avant-premières &amp; séries limitées uniquement</option>
                        <option value="weekly">Sélection hebdomadaire</option>
                        <option value="monthly">Résumé mensuel de la Maison</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      className="btn btn-dark"
                      disabled={savingSettings}
                      onClick={() => void savePreferencesOnly()}
                    >
                      <Check size={15} /> Enregistrer mes préférences
                    </button>
                  </div>
                </div>
              </section>

              {/* 3. Notifications & Confidentialité RGPD */}
              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <span className="eyebrow">Notifications &amp; RGPD</span>
                    <h2>
                      <Bell size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />
                      Alertes &amp; confidentialité
                    </h2>
                  </div>
                </div>

                <div className="acc-switches">
                  <label className="acc-switch-row">
                    <div>
                      <b>Newsletter &amp; avant-premières privées</b>
                      <small className="muted">Nouveautés Rak&apos;Essence, lancements séries limitées</small>
                    </div>
                    <span className="acc-toggle-switch">
                      <input
                        type="checkbox"
                        checked={consents.newsletter}
                        onChange={(e) =>
                          setConsents({ ...consents, newsletter: e.target.checked })
                        }
                      />
                      <span className="acc-toggle-slider" />
                    </span>
                  </label>
                  <label className="acc-switch-row">
                    <div>
                      <b>Alertes SMS de suivi logistique</b>
                      <small className="muted">Notifications d&apos;expédition et de remise en main propre</small>
                    </div>
                    <span className="acc-toggle-switch">
                      <input
                        type="checkbox"
                        checked={consents.sms}
                        onChange={(e) => setConsents({ ...consents, sms: e.target.checked })}
                      />
                      <span className="acc-toggle-slider" />
                    </span>
                  </label>
                  <label className="acc-switch-row">
                    <div>
                      <b>Recommandations beauté personnalisées</b>
                      <small className="muted">Affichage ciblé selon votre profil olfactif et capillaire</small>
                    </div>
                    <span className="acc-toggle-switch">
                      <input
                        type="checkbox"
                        checked={consents.profiling}
                        onChange={(e) =>
                          setConsents({ ...consents, profiling: e.target.checked })
                        }
                      />
                      <span className="acc-toggle-slider" />
                    </span>
                  </label>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
                  <button
                    type="button"
                    className="btn btn-dark"
                    disabled={savingSettings}
                    onClick={() => void savePreferencesOnly()}
                  >
                    <Check size={15} /> Sauvegarder mes consentements
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={resetCookiePreferences}
                  >
                    <Cookie size={15} /> Gérer mes cookies
                  </button>
                  <Link href="/confidentialite" className="btn btn-outline">
                    Politique de confidentialité
                  </Link>
                </div>
              </section>

              {/* 4. Sécurité & Mot de passe */}
              <section className="acc-panel">
                <div className="acc-panel-head">
                  <div>
                    <span className="eyebrow">Sécurité du compte</span>
                    <h2>
                      <KeyRound size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />
                      Mot de passe &amp; session
                    </h2>
                  </div>
                  <span className="pill green">
                    <Lock size={12} /> Session HttpOnly sécurisée
                  </span>
                </div>

                {authUser ? (
                  <form onSubmit={handlePasswordChange} className="acc-stack">
                    {pwdError && <div className="acc-inline-alert error">{pwdError}</div>}
                    {pwdSuccess && <div className="acc-inline-alert ok">{pwdSuccess}</div>}

                    <div className="fields">
                      <div className="field full">
                        <label>Mot de passe actuel</label>
                        <input
                          type="password"
                          required
                          autoComplete="current-password"
                          value={pwdForm.currentPassword}
                          onChange={(e) =>
                            setPwdForm({ ...pwdForm, currentPassword: e.target.value })
                          }
                          placeholder="Votre mot de passe actuel"
                        />
                      </div>
                      <div className="field">
                        <label>Nouveau mot de passe</label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={pwdForm.newPassword}
                          onChange={(e) =>
                            setPwdForm({ ...pwdForm, newPassword: e.target.value })
                          }
                          placeholder="8 caractères minimum"
                        />
                      </div>
                      <div className="field">
                        <label>Confirmer le nouveau mot de passe</label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={pwdForm.confirmPassword}
                          onChange={(e) =>
                            setPwdForm({ ...pwdForm, confirmPassword: e.target.value })
                          }
                          placeholder="Répétez le mot de passe"
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <button type="submit" className="btn btn-dark" disabled={pwdSaving}>
                        <KeyRound size={15} /> {pwdSaving ? 'Mise à jour…' : 'Mettre à jour le mot de passe'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => void logout()}
                      >
                        <LogOut size={15} /> Fermer cette session
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="acc-stack">
                    <p className="muted" style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                      Vous consultez actuellement l&apos;espace client en mode aperçu invité.
                      Connectez-vous pour modifier votre mot de passe et synchroniser votre session
                      protégée par signature cryptographique et hachage <code>scrypt</code>.
                    </p>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <Link href="/connexion" className="btn btn-dark">
                        Se connecter
                      </Link>
                      <Link href="/inscription" className="btn btn-outline">
                        Créer un compte
                      </Link>
                    </div>
                  </div>
                )}
              </section>

              {/* 5. Export des données personnelles */}
              <section className="acc-panel">
                <div className="acc-panel-head" style={{ marginBottom: 12 }}>
                  <div>
                    <span className="eyebrow">Portabilité RGPD</span>
                    <h2>Mes données personnelles</h2>
                  </div>
                  <span className="pill">
                    <PackageCheck size={12} /> Format JSON
                  </span>
                </div>
                <p className="muted" style={{ fontSize: 13.5, lineHeight: 1.6, marginBottom: 14 }}>
                  Téléchargez à tout moment une copie complète de votre profil, vos préférences,
                  vos adresses, vos favoris et votre historique de commandes.
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={exportPersonalDataJson}
                  >
                    <Download size={15} /> Télécharger mes données (JSON)
                  </button>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Printable Invoice Modal */}
      {invoiceOrder && (
        <div className="modal" onClick={() => setInvoiceOrder(null)}>
          <div
            className="modal-box acc-invoice-modal"
            style={{ maxWidth: 680 }}
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setInvoiceOrder(null)}
              aria-label="Fermer la facture"
            >
              <X size={18} />
            </button>

            <div className="eyebrow">Justificatif officiel</div>
            <h2 style={{ marginTop: 4 }}>Facture {invoiceOrder.no}</h2>
            <p className="muted" style={{ fontSize: 13, marginBottom: 16 }}>
              Émise le {invoiceOrder.date} · Cliente : {invoiceOrder.customerName} ({invoiceOrder.city},{' '}
              {invoiceOrder.country})
            </p>

            <div className="acc-invoice-lines">
              {invoiceOrder.items.map((item, idx) => (
                <div key={`${item.id}-${idx}`} className="acc-invoice-row">
                  <div>
                    <b>{item.name}</b>
                    <small className="muted" style={{ display: 'block' }}>
                      {getBrandOrFallback(item.brand, brandMap).name} · {item.label} × {item.qty}
                    </small>
                  </div>
                  <b>{formatFcfa(item.price * item.qty)}</b>
                </div>
              ))}
            </div>

            <div className="acc-invoice-totals">
              <div>
                <span>Sous-total</span>
                <span>{formatFcfa(invoiceOrder.subTotal)}</span>
              </div>
              {invoiceOrder.lookDiscount > 0 && (
                <div style={{ color: '#2F6B5E' }}>
                  <span>Remise Look complet</span>
                  <span>−{formatFcfa(invoiceOrder.lookDiscount)}</span>
                </div>
              )}
              {invoiceOrder.promoDiscount > 0 && (
                <div style={{ color: '#2F6B5E' }}>
                  <span>Code privilège ({invoiceOrder.promoCodeUsed ?? 'Promo'})</span>
                  <span>−{formatFcfa(invoiceOrder.promoDiscount)}</span>
                </div>
              )}
              <div>
                <span>Livraison ({invoiceOrder.ship})</span>
                <span>
                  {invoiceOrder.shippingCost === 0
                    ? 'Offerte'
                    : formatFcfa(invoiceOrder.shippingCost)}
                </span>
              </div>
              {invoiceOrder.codFee ? (
                <div>
                  <span>Frais paiement à la livraison</span>
                  <span>{formatFcfa(invoiceOrder.codFee)}</span>
                </div>
              ) : null}
              <div className="total">
                <b>
                  {invoiceOrder.isCod &&
                  invoiceOrder.paymentStatus !== 'cod_collected' &&
                  invoiceOrder.status < 4
                    ? `À régler à la livraison (${invoiceOrder.pay})`
                    : `Total payé (${invoiceOrder.pay})`}
                </b>
                <b>{formatFcfa(invoiceOrder.total)}</b>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setInvoiceOrder(null)}
              >
                Fermer
              </button>
              <button
                type="button"
                className="btn btn-dark"
                onClick={() => window.print()}
              >
                <Printer size={15} /> Imprimer / Sauver PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
