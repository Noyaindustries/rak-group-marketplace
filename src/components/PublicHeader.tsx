'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Crown,
  Gift,
  Heart,
  Home,
  Menu,
  MessageCircle,
  Minus,
  Plus,
  Ruler,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import { LOOK_PRESETS } from '@/data/seed';
import { getBrandOrFallback } from '@/lib/brands';
import { resolvePaymentMethods } from '@/lib/payments';
import {
  FREE_SHIPPING_THRESHOLD,
  calculateTotals,
  formatFcfa,
  hasPriceRange,
  priceFrom,
} from '@/lib/pricing';
import type { Brand, BrandId, Product } from '@/lib/types';
import { useMarketplace } from './MarketplaceContext';
import { ProductArt } from './ProductArt';

type MegaKey = BrandId | 'look' | 'maison' | 'more-brands' | null;

const FEATURED_BY_BRAND: Record<string, string[]> = {
  essence: ['e1', 'e5'],
  hair: ['h1', 'h2'],
  sandale: ['s5', 's1'],
  epices: ['p1', 'p4'],
};

const TRENDING_QUERIES = [
  'Ambre Sacré',
  'Body Wave',
  'Soirée Dorée',
  'Curcuma Or',
  'Poivre de Penja',
  'Coffret',
];

function formatBadgeCount(n: number): string {
  return n > 99 ? '99+' : String(n);
}

function normalize(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function PublicHeader({
  products,
  announcementBar,
}: {
  products: Product[];
  announcementBar?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    cart,
    favs,
    cartOpen,
    authUser,
    branding,
    storeSettings,
    brands,
    brandMap,
    logout,
    openCartDrawer,
    closeCartDrawer,
    updateQty,
    removeFromCart,
    openSizeGuide,
    openAdviceModal,
  } = useMarketplace();

  const [scrolled, setScrolled] = useState(false);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [activeMega, setActiveMega] = useState<MegaKey>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileBrand, setMobileBrand] = useState<BrandId | null>('essence');
  const [query, setQuery] = useState('');

  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const prevPathnameRef = useRef(pathname);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const totals = useMemo(
    () => calculateTotals(cart, byId, { shipId: 'domicile' }),
    [cart, byId]
  );

  const brandCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      counts[p.brand] = (counts[p.brand] ?? 0) + 1;
    }
    return counts;
  }, [products]);

  const inlineNavBrands = useMemo(
    () => (brands.length <= 5 ? brands : brands.slice(0, 4)),
    [brands]
  );
  const overflowNavBrands = useMemo(
    () => (brands.length <= 5 ? [] : brands.slice(4)),
    [brands]
  );

  const tickerMessages = useMemo(() => {
    const base = [
      'Livraison offerte dès 40 000 FCFA · −10 % dès 3 marques dans votre panier',
      'Paiement unique · Mobile Money, Carte bancaire, PayPal & 3× sans frais',
      "Échange de pointure Mô Sandales offert · Conseil Rak'hair sous 24 h · Vos Épices 100% BIO",
    ];
    if (announcementBar && announcementBar.trim()) {
      return [announcementBar.trim(), ...base.slice(1)];
    }
    return base;
  }, [announcementBar]);

  useEffect(() => {
    const id = setInterval(() => {
      setTickerIdx((i) => (i + 1) % tickerMessages.length);
    }, 5200);
    return () => clearInterval(id);
  }, [tickerMessages.length]);

  // Close overlays only when pathname actually changes
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      setActiveMega(null);
      setSearchOpen(false);
      closeCartDrawer();
      setMobileOpen(false);
    }
  }, [pathname, closeCartDrawer]);

  // Scroll glassmorphism state + zero-rerender scroll progress bar
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18);
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      const pct = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${pct})`;
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Keyboard shortcuts: Esc closes overlays, Ctrl/Cmd+K opens search spotlight
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveMega(null);
        setSearchOpen(false);
        closeCartDrawer();
        setMobileOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveMega(null);
        closeCartDrawer();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeCartDrawer]);

  useEffect(() => {
    if (searchOpen) {
      const t = setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [searchOpen]);

  const openMega = (key: MegaKey) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setActiveMega(key);
  };

  const scheduleCloseMega = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setActiveMega(null), 160);
  };

  const searchResults = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return [];
    return products
      .filter((p) =>
        normalize(
          [
            p.name,
            p.sub,
            p.cat,
            getBrandOrFallback(p.brand, brandMap).name,
            p.family ?? '',
            p.texture ?? '',
            p.material ?? '',
          ].join(' ')
        ).includes(q)
      )
      .slice(0, 6);
  }, [query, products, brandMap]);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    setSearchOpen(false);
    router.push(trimmed ? `/recherche?q=${encodeURIComponent(trimmed)}` : '/recherche');
  }

  const missingBrands = brands.filter((b) => !totals.brands.includes(b.id));
  const freeShipRemain = Math.max(0, FREE_SHIPPING_THRESHOLD - totals.base);
  const isAdmin = authUser?.role === 'admin';
  const accountHref = authUser ? (isAdmin ? '/admin' : '/compte') : '/connexion';

  return (
    <>
      {/* Tier 1 : Editorial announcement bar with animated ticker */}
      <div className="ux-topbar">
        <div className="container ux-topbar-inner">
          <span className="ux-topbar-left">
            <Sparkles size={13} color="#C9A56A" />
            <span key={tickerIdx} className="ux-ticker-msg">
              {tickerMessages[tickerIdx]}
            </span>
          </span>
          <div className="ux-topbar-links">
            <Link href="/categories">Catégories</Link>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={openSizeGuide}>
              <Ruler size={12} /> Guide pointures
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => openAdviceModal()}>
              <MessageCircle size={12} /> Conseil Rak&apos;hair
            </button>
            <span aria-hidden="true">·</span>
            <Link href="/aide">Aide &amp; SAV</Link>
            <span aria-hidden="true">·</span>
            {authUser ? (
              <Link
                href={accountHref}
                style={{ color: '#E2C48B', fontWeight: 500 }}
                title={isAdmin ? 'Retour au tableau de bord' : 'Mon espace client'}
              >
                {authUser.fullName.split(' ')[0]}
              </Link>
            ) : (
              <Link href="/connexion" style={{ color: '#E2C48B', fontWeight: 500 }}>
                Connexion
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Tier 2 : Ultra-Premium Sticky Header */}
      <header
        className={`ux-header ${scrolled ? 'is-scrolled' : ''} ${activeMega ? 'mega-open' : ''}`}
        onMouseLeave={scheduleCloseMega}
      >
        <div className="ux-scroll-progress" aria-hidden="true">
          <span ref={progressRef} className="ux-scroll-progress-bar" />
        </div>
        <div className="container ux-header-inner">
          {/* Zone 1 : Identité */}
          <div className="ux-header-left">
            <button
              type="button"
              className="ux-burger"
              aria-label="Ouvrir le menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={21} />
            </button>

            {branding.showLogo || branding.showName ? (
              <Link
                href="/"
                className="ux-logo"
                onClick={() => setActiveMega(null)}
                aria-label={branding.fullName || 'Accueil'}
              >
                {branding.showLogo && (
                  <span className="ux-logo-img-wrap">
                    <img
                      src={branding.logo}
                      alt={branding.fullName || 'Logo'}
                      className="ux-logo-img"
                    />
                  </span>
                )}
                {branding.showName && (
                  <div className="ux-logo-text">
                    {branding.name && <b>{branding.name}</b>}
                    {branding.subtitle && <span>{branding.subtitle}</span>}
                  </div>
                )}
              </Link>
            ) : (
              <Link
                href="/"
                className="ux-icon-btn"
                onClick={() => setActiveMega(null)}
                aria-label="Accueil"
                title="Accueil"
              >
                <Home size={18} />
              </Link>
            )}
          </div>

          {/* Zone 2 : Navigation PC avec bandes déroulantes au survol / focus */}
          <nav className="ux-nav" aria-label="Menu principal">
            {inlineNavBrands.map((brand) => {
              const b = brand.id;
              const isCurrent = pathname.startsWith(`/marques/${b}`);
              const isOpen = activeMega === b;
              const navLabel =
                b === 'epices'
                  ? 'Vos Épices'
                  : brand.name.length > 16
                    ? brand.shortName || brand.name
                    : brand.name;
              return (
                <div
                  key={b}
                  className="ux-nav-item"
                  onMouseEnter={() => openMega(b)}
                >
                  <Link
                    href={`/marques/${b}`}
                    className={`ux-nav-link ${isCurrent ? 'is-active' : ''} ${isOpen ? 'is-open' : ''}`}
                    style={{ '--brand-accent': brand.color } as React.CSSProperties}
                    aria-expanded={isOpen}
                    onFocus={() => openMega(b)}
                    onClick={() => setActiveMega(null)}
                  >
                    <i className="ux-dot" style={{ background: brand.color }} />
                    <span>{navLabel}</span>
                    <ChevronDown size={13} className="ux-chev" />
                  </Link>
                </div>
              );
            })}

            {overflowNavBrands.length > 0 && (
              <div className="ux-nav-item" onMouseEnter={() => openMega('more-brands')}>
                <button
                  type="button"
                  className={`ux-nav-link ${activeMega === 'more-brands' ? 'is-open' : ''}`}
                  aria-expanded={activeMega === 'more-brands'}
                  onFocus={() => openMega('more-brands')}
                  onClick={() =>
                    setActiveMega((cur) => (cur === 'more-brands' ? null : 'more-brands'))
                  }
                >
                  <span>+{overflowNavBrands.length} marques</span>
                  <ChevronDown size={13} className="ux-chev" />
                </button>
              </div>
            )}

            <span className="ux-nav-sep" aria-hidden="true" />

            <div className="ux-nav-item" onMouseEnter={() => openMega('look')}>
              <Link
                href="/look"
                className={`ux-nav-pill ${pathname === '/look' ? 'is-active' : ''}`}
                aria-label="Composer mon look (−10 %)"
                aria-expanded={activeMega === 'look'}
                onFocus={() => openMega('look')}
                onClick={() => setActiveMega(null)}
              >
                <Sparkles size={13} />
                <span>Look</span>
                <em className="ux-promo-tag">−10 %</em>
              </Link>
            </div>

            <div className="ux-nav-item" onMouseEnter={() => openMega(null)}>
              <Link
                href="/offres"
                className={`ux-nav-link ${pathname === '/offres' ? 'is-active' : ''}`}
              >
                <span>Offres</span>
              </Link>
            </div>

            <div className="ux-nav-item" onMouseEnter={() => openMega('maison')}>
              <Link
                href="/maison"
                className={`ux-nav-link ${pathname === '/maison' ? 'is-active' : ''} ${activeMega === 'maison' ? 'is-open' : ''}`}
                aria-expanded={activeMega === 'maison'}
                onFocus={() => openMega('maison')}
                onClick={() => setActiveMega(null)}
              >
                <span>La Maison</span>
                <ChevronDown size={13} className="ux-chev" />
              </Link>
            </div>
          </nav>

          {/* Zone 3 : Outils & Panier */}
          <div className="ux-actions">
            <button
              type="button"
              className="ux-search-trigger"
              onClick={() => {
                setActiveMega(null);
                setSearchOpen(true);
              }}
              aria-label="Rechercher un produit"
              title="Rechercher (⌘K)"
            >
              <Search size={16} />
              <span className="ux-search-label">Rechercher…</span>
              <kbd>⌘K</kbd>
            </button>

            <Link
              href="/compte?tab=favs"
              className="ux-icon-btn"
              aria-label={favs.length > 0 ? `Mes favoris (${favs.length})` : 'Mes favoris'}
              title="Mes favoris"
            >
              <Heart size={19} />
              {favs.length > 0 && (
                <span
                  key={favs.length}
                  className="ux-float-badge ux-float-badge-accent"
                  aria-hidden="true"
                >
                  {formatBadgeCount(favs.length)}
                </span>
              )}
            </Link>

            <Link
              href={accountHref}
              className="ux-icon-btn"
              aria-label={
                authUser
                  ? isAdmin
                    ? `Tableau de bord (${authUser.fullName})`
                    : `Compte connecté (${authUser.fullName})`
                  : 'Se connecter'
              }
              title={
                authUser
                  ? isAdmin
                    ? `Retour au tableau de bord (${authUser.fullName})`
                    : authUser.fullName
                  : 'Connexion / Inscription'
              }
            >
              <User size={19} />
              {authUser && <span className="ux-user-dot" title="Compte connecté" />}
            </Link>

            <button
              type="button"
              className="ux-cart-btn"
              onClick={() => {
                setActiveMega(null);
                openCartDrawer();
              }}
              aria-label={`Ouvrir mon panier (${totals.count} article${totals.count > 1 ? 's' : ''})`}
              title="Mon panier"
            >
              <ShoppingBag size={19} />
              <span
                key={totals.count}
                className={`ux-float-badge ux-float-badge-cart${totals.count > 0 ? ' is-active' : ' is-empty'}`}
                aria-hidden="true"
              >
                {formatBadgeCount(totals.count)}
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Mega-Menu Dropdown Band */}
        {activeMega && (
          <div
            className="ux-mega"
            onMouseEnter={() => openMega(activeMega)}
            onMouseLeave={scheduleCloseMega}
          >
            <div className="container ux-mega-inner">
              {activeMega &&
                activeMega !== 'look' &&
                activeMega !== 'maison' &&
                activeMega !== 'more-brands' &&
                brandMap[activeMega] && (
                  <BrandMegaContent
                    brand={brandMap[activeMega]}
                    products={products}
                    byId={byId}
                    onClose={() => setActiveMega(null)}
                    onOpenSizeGuide={() => {
                      setActiveMega(null);
                      openSizeGuide();
                    }}
                    onOpenAdvice={() => {
                      setActiveMega(null);
                      openAdviceModal();
                    }}
                  />
                )}

              {activeMega === 'more-brands' && (
                <div className="ux-mega-maison">
                  <div style={{ gridColumn: '1 / -1' }}>
                    <span className="ux-mega-subhead">
                      Toutes nos autres marques ({overflowNavBrands.length})
                    </span>
                    <div
                      className="ux-maison-links"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                        gap: 10,
                      }}
                    >
                      {overflowNavBrands.map((b) => (
                        <Link
                          key={b.id}
                          href={`/marques/${b.id}`}
                          onClick={() => setActiveMega(null)}
                        >
                          <b style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                            <i className="ux-dot" style={{ background: b.color }} />
                            {b.name}
                          </b>
                          <span>{b.tagline || `${b.zone} · ${b.verb}`}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeMega === 'look' && (
                <div className="ux-mega-look">
                  <div className="ux-mega-col">
                    <h3 className="ux-mega-title">Votre allure, de la tête aux pieds</h3>
                    <p className="muted" style={{ fontSize: 14, marginBottom: 18 }}>
                      Associez une coiffure Rak&apos;hair, un sillage Rak&apos;Essence et une paire Mô
                      Sandales : <b>−10 % automatiques</b> dès 3 marques dans votre panier unique.
                    </p>
                    <Link
                      href="/look"
                      className="btn btn-dark"
                      onClick={() => setActiveMega(null)}
                    >
                      Créer mon look sur mesure <ArrowRight size={16} />
                    </Link>
                  </div>
                  {Object.keys(LOOK_PRESETS).length > 0 && (
                    <div className="ux-mega-presets">
                      <span className="ux-mega-subhead">Looks prêts à porter</span>
                      <div className="ux-preset-grid">
                        {(Object.keys(LOOK_PRESETS) as Array<keyof typeof LOOK_PRESETS>).map((key) => {
                          const preset = LOOK_PRESETS[key];
                          const pHair = byId.get(preset.hair);
                          const pEssence = byId.get(preset.essence);
                          const pSandale = byId.get(preset.sandale);
                          return (
                            <Link
                              key={key}
                              href={`/look?preset=${key}`}
                              className="ux-preset-card"
                              onClick={() => setActiveMega(null)}
                            >
                              <div className="ux-preset-info">
                                <b>{preset.name}</b>
                                <span>
                                  {pHair?.name} · {pEssence?.name}
                                </span>
                              </div>
                              <div className="ux-preset-thumbs" aria-hidden="true">
                                {[pHair, pEssence, pSandale].map(
                                  (prod, idx) =>
                                    prod && (
                                      <span key={`${prod.id}-${idx}`} className="ux-preset-thumb">
                                        <ProductArt product={prod} />
                                      </span>
                                    )
                                )}
                              </div>
                              <ChevronRight size={15} />
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeMega === 'maison' && (
                <div className="ux-mega-maison">
                  <div>
                    <span className="ux-mega-subhead">
                      {branding.showName && branding.fullName
                        ? `La Maison ${branding.fullName}`
                        : 'La Maison'}
                    </span>
                    <div className="ux-maison-links">
                      <Link href="/maison" onClick={() => setActiveMega(null)}>
                        <b>Découvrir la Maison</b>
                        <span>Histoire, promesse &amp; nos 4 marques</span>
                      </Link>
                      <Link href="/offres" onClick={() => setActiveMega(null)}>
                        <b>Offres &amp; ventes privées</b>
                        <span>Codes privilèges, ventes flash &amp; coffrets</span>
                      </Link>
                      <Link href="/blog" onClick={() => setActiveMega(null)}>
                        <b>Le Journal &amp; conseils</b>
                        <span>Rituels beauté, guides capillaires &amp; entretien</span>
                      </Link>
                      <Link href="/aide" onClick={() => setActiveMega(null)}>
                        <b>Centre d&apos;aide &amp; FAQ</b>
                        <span>Retours, échanges pointure &amp; contact</span>
                      </Link>
                    </div>
                  </div>
                  <div>
                    <span className="ux-mega-subhead">Nos univers</span>
                    <div className="ux-maison-links">
                      <Link href="/marques/essence" onClick={() => setActiveMega(null)}>
                        <b>Rak&apos;Essence</b>
                        <span>Parfums, brumes &amp; coffrets signature</span>
                      </Link>
                      <Link href="/marques/hair" onClick={() => setActiveMega(null)}>
                        <b>Rak&apos;hair</b>
                        <span>Perruques, mèches &amp; soins capillaires</span>
                      </Link>
                      <Link href="/marques/sandale" onClick={() => setActiveMega(null)}>
                        <b>Mô Sandales</b>
                        <span>Sandales, mules &amp; séries limitées</span>
                      </Link>
                      <Link href="/marques/epices" onClick={() => setActiveMega(null)}>
                        <b>Vos Épices 100% BIO</b>
                        <span>Épices pures &amp; mélanges artisanaux by Rak&apos;ne</span>
                      </Link>
                    </div>
                  </div>
                  <div className="ux-maison-card">
                    {branding.showLogo && (
                      <span className="ux-maison-logo-pill">
                        <img src={branding.logo} alt={branding.fullName || 'Logo'} />
                      </span>
                    )}
                    <h4>Un compte, un panier, un paiement</h4>
                    <p>
                      Commandez dans nos quatre univers en une seule transaction, avec suivi
                      centralisé et points fidélité partagés.
                    </p>
                    <Link
                      href={isAdmin ? '/admin' : '/compte'}
                      className="link"
                      onClick={() => setActiveMega(null)}
                    >
                      {isAdmin ? 'Retour au tableau de bord →' : 'Accéder à mon espace →'}
                    </Link>
                  </div>
                </div>
              )}

              <div className="ux-mega-foot">
                <span>
                  <Truck size={13} color="#B08D57" /> Livraison 24–72 h (offerte dès 40 000 FCFA)
                </span>
                <span>
                  <ShieldCheck size={13} color="#2F6B5E" /> Paiement unique sécurisé
                </span>
                <span>
                  <Sparkles size={13} color="#7A3E5C" /> Look complet 3 univers : −10 % automatiques
                </span>
              </div>
            </div>
          </div>
        )}
      </header>

      {activeMega && (
        <div className="ux-backdrop" onClick={() => setActiveMega(null)} aria-hidden="true" />
      )}

      {/* Predictive Search Spotlight Overlay */}
      {searchOpen && (
        <div className="ux-spotlight-backdrop" onClick={() => setSearchOpen(false)}>
          <div
            className="ux-spotlight"
            role="dialog"
            aria-modal="true"
            aria-label="Recherche globale"
            onClick={(e) => e.stopPropagation()}
          >
            <form className="ux-spotlight-form" onSubmit={submitSearch}>
              <Search size={20} color="#7A6F66" />
              <input
                ref={searchInputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un parfum, une perruque, une sandale, une épice bio…"
              />
              {query && (
                <button
                  type="button"
                  className="ux-clear-btn"
                  onClick={() => setQuery('')}
                  aria-label="Effacer"
                >
                  Effacer
                </button>
              )}
              <button
                type="button"
                className="ux-icon-btn"
                onClick={() => setSearchOpen(false)}
                aria-label="Fermer la recherche"
              >
                <X size={20} />
              </button>
            </form>

            <div className="ux-spotlight-body">
              {!query.trim() ? (
                <>
                  <span className="ux-mega-subhead">Recherches populaires</span>
                  <div className="ux-trending">
                    {TRENDING_QUERIES.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setQuery(tag)}
                      >
                        <Sparkles size={13} color="#B08D57" />
                        {tag}
                      </button>
                    ))}
                  </div>
                </>
              ) : searchResults.length > 0 ? (
                <>
                  <div className="ux-spotlight-head">
                    <span className="ux-mega-subhead">Suggestions instantanées</span>
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        setSearchOpen(false);
                        router.push(`/recherche?q=${encodeURIComponent(query.trim())}`);
                      }}
                    >
                      Voir tous les résultats →
                    </button>
                  </div>
                  <div className="ux-spotlight-grid">
                    {searchResults.map((p) => {
                      const brand = getBrandOrFallback(p.brand, brandMap);
                      const bg = p.bg ?? brand.bg;
                      return (
                        <Link
                          key={p.id}
                          href={`/produits/${p.id}`}
                          className="ux-spotlight-item"
                          onClick={() => setSearchOpen(false)}
                        >
                          <div
                            className="ux-spotlight-art"
                            style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                          >
                            <ProductArt product={p} size="76%" />
                          </div>
                          <div>
                            <small style={{ color: brand.color }}>{brand.name}</small>
                            <b>{p.name}</b>
                            <span>
                              {hasPriceRange(p) ? 'dès ' : ''}
                              {formatFcfa(priceFrom(p))}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </>
              ) : (
                <p className="muted" style={{ padding: '16px 0' }}>
                  Aucun produit trouvé pour « {query} ». Essayez « ambre », « body wave » ou « sandale ».
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Mini-Cart Drawer */}
      {cartOpen && (
        <div className="ux-drawer-backdrop" onClick={closeCartDrawer}>
          <aside
            className="ux-drawer ux-drawer-right"
            role="dialog"
            aria-modal="true"
            aria-label="Aperçu du panier"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ux-drawer-head">
              <div>
                <h3>Mon panier ({totals.count})</h3>
              </div>
              <button
                type="button"
                className="ux-icon-btn"
                onClick={closeCartDrawer}
                aria-label="Fermer le panier"
              >
                <X size={20} />
              </button>
            </div>

            <div className="ux-drawer-body">
              {cart.length > 0 && (
                <div className="ux-drawer-meter-inline">
                  <div className="ux-drawer-meter-line">
                    {freeShipRemain > 0 ? (
                      <span>
                        <Truck size={13} color="#B08D57" /> Plus que <b>{formatFcfa(freeShipRemain)}</b> pour la livraison offerte
                      </span>
                    ) : (
                      <span>
                        <Truck size={13} color="#2F6B5E" /> <b>Livraison offerte débloquée</b>
                      </span>
                    )}
                    {totals.brands.length < 3 ? (
                      <small className="muted">
                        + {3 - totals.brands.length} marque{3 - totals.brands.length > 1 ? 's' : ''} ({missingBrands.slice(0, 2).map((b) => b.shortName).join(', ')}) = −10 %
                      </small>
                    ) : (
                      <small style={{ color: '#2F6B5E', fontWeight: 600 }}>
                        <Sparkles size={12} /> −10 % Look complet actif
                      </small>
                    )}
                  </div>
                  <div className="progress" style={{ margin: '6px 0 0' }}>
                    <i
                      style={{
                        width: `${Math.min(100, (totals.base / FREE_SHIPPING_THRESHOLD) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {!cart.length ? (
                <div className="ux-drawer-empty">
                  <ShoppingBag size={32} color="#B08D57" />
                  <h4>Votre panier est vide</h4>
                  <p className="muted">
                    Parfum, coiffure, sandales et épices bio : composez votre sélection en une seule commande.
                  </p>
                  <Link
                    href="/look"
                    className="btn btn-dark"
                    onClick={closeCartDrawer}
                  >
                    Composer mon look
                  </Link>
                </div>
              ) : (
                cart.map((item) => {
                  const p = byId.get(item.id);
                  const brand = p ? getBrandOrFallback(p.brand, brandMap) : null;
                  const bg = p?.bg ?? brand?.bg ?? ['#FAF6F1', '#EFE6DA'];
                  return (
                    <div key={item.key} className="ux-drawer-item">
                      {p ? (
                        <Link
                          href={`/produits/${p.id}`}
                          className="ux-drawer-thumb"
                          style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                          onClick={closeCartDrawer}
                        >
                          <ProductArt product={p} size="76%" />
                        </Link>
                      ) : (
                        <div
                          className="ux-drawer-thumb"
                          style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                        >
                          <ShoppingBag size={22} color="#B08D57" />
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <small
                          style={{
                            color: brand?.color ?? '#7A6F66',
                            fontSize: 10.5,
                            fontWeight: 600,
                            letterSpacing: '0.12em',
                            textTransform: 'uppercase',
                          }}
                        >
                          {brand?.name ?? (branding.showName && branding.name ? branding.name : 'Boutique')}
                        </small>
                        <b style={{ display: 'block', fontSize: 15, fontWeight: 500 }}>
                          {p ? p.name : item.label}
                        </b>
                        <span className="muted" style={{ fontSize: 12.5 }}>
                          {item.label} · {formatFcfa(item.price)}
                        </span>
                        <div className="ux-drawer-item-foot">
                          <div className="ux-mini-qty">
                            <button
                              type="button"
                              onClick={() => updateQty(item.key, -1)}
                              aria-label="Diminuer"
                            >
                              <Minus size={12} />
                            </button>
                            <span>{item.qty}</span>
                            <button
                              type="button"
                              onClick={() => updateQty(item.key, 1)}
                              aria-label="Augmenter"
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                          <b>{formatFcfa(item.price * item.qty)}</b>
                          <button
                            type="button"
                            className="muted"
                            onClick={() => removeFromCart(item.key)}
                            aria-label="Retirer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {cart.length > 0 && (
              <div className="ux-drawer-foot">
                <div className="sum-row">
                  <span>Sous-total ({totals.count})</span>
                  <span>{formatFcfa(totals.sub)}</span>
                </div>
                {totals.look > 0 && (
                  <div className="sum-row disc">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Sparkles size={12} /> Remise look complet (−10 %)
                    </span>
                    <span>−{formatFcfa(totals.look)}</span>
                  </div>
                )}
                <div className="sum-row sum-total" style={{ marginTop: 4, paddingTop: 8 }}>
                  <span>Total estimé</span>
                  <span>{formatFcfa(totals.total)}</span>
                </div>
                <div className="ux-drawer-cta-grid">
                  <Link
                    href="/panier"
                    className="btn btn-outline"
                    onClick={closeCartDrawer}
                  >
                    Voir le panier
                  </Link>
                  <Link
                    href="/commande"
                    className="btn btn-dark"
                    onClick={closeCartDrawer}
                  >
                    Payer
                  </Link>
                </div>
                <div className="secure" style={{ marginTop: 8, fontSize: 11.5 }}>
                  <ShieldCheck size={13} color="#2F6B5E" /> Paiement unique 100 % sécurisé ·{' '}
                  {resolvePaymentMethods(storeSettings)
                    .filter((m) => m.active)
                    .slice(0, 5)
                    .map((m) => m.name)
                    .join(', ') || 'SSL 256-bit'}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Mobile Luxury Drawer */}
      {mobileOpen && (
        <div className="ux-drawer-backdrop" onClick={() => setMobileOpen(false)}>
          <aside
            className="ux-drawer ux-drawer-left"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation mobile"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ux-drawer-head">
              {branding.showLogo || branding.showName ? (
                <Link
                  href="/"
                  className="ux-logo"
                  onClick={() => setMobileOpen(false)}
                  aria-label={branding.fullName || 'Accueil'}
                >
                  {branding.showLogo && (
                    <span className="ux-logo-img-wrap">
                      <img
                        src={branding.logo}
                        alt={branding.fullName || 'Logo'}
                        className="ux-logo-img"
                      />
                    </span>
                  )}
                  {branding.showName && (
                    <div className="ux-logo-text">
                      {branding.name && <b>{branding.name}</b>}
                      {branding.subtitle && <span>{branding.subtitle}</span>}
                    </div>
                  )}
                </Link>
              ) : (
                <Link
                  href="/"
                  className="ux-logo"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Accueil"
                >
                  <Home size={18} />
                  <b>Menu</b>
                </Link>
              )}
              <button
                type="button"
                className="ux-icon-btn"
                onClick={() => setMobileOpen(false)}
                aria-label="Fermer le menu"
              >
                <X size={20} />
              </button>
            </div>

            <div className="ux-drawer-body">
              <button
                type="button"
                className="ux-mobile-search"
                onClick={() => {
                  setMobileOpen(false);
                  setSearchOpen(true);
                }}
              >
                <Search size={16} />
                <span>Rechercher parfum, coiffure, sandales, épices…</span>
              </button>

              <Link
                href="/look"
                className="ux-mobile-look"
                onClick={() => setMobileOpen(false)}
              >
                <div>
                  <span>EXPÉRIENCE SIGNATURE</span>
                  <b>Composer mon look (−10 %)</b>
                </div>
                <ArrowRight size={18} />
              </Link>

              {cart.length > 0 && (
                <div className="ux-mobile-look-progress">
                  <div className="ux-mobile-look-top">
                    <span>Avancement remise multi-marques</span>
                    <b>{Math.min(3, totals.brands.length)} / 3 marques</b>
                  </div>
                  <div className="progress" style={{ margin: '6px 0 0' }}>
                    <i style={{ width: `${Math.min(100, (totals.brands.length / 3) * 100)}%` }} />
                  </div>
                </div>
              )}

              {brands.map((brand) => {
                const b = brand.id;
                const open = mobileBrand === b;
                return (
                  <div key={b} className="ux-mobile-brand">
                    <button
                      type="button"
                      className="ux-mobile-brand-btn"
                      onClick={() => setMobileBrand(open ? null : b)}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          className={`ux-mobile-brand-logo is-${b}`}
                          style={!brand.logo ? { background: brand.color, color: '#fff' } : undefined}
                        >
                          {brand.logo ? (
                            <img src={brand.logo} alt={brand.name} />
                          ) : (
                            <b style={{ fontSize: 11 }}>{brand.shortName.slice(0, 2).toUpperCase()}</b>
                          )}
                        </span>
                        <span style={{ textAlign: 'left' }}>
                          <b style={{ display: 'block', lineHeight: 1.15 }}>{brand.name}</b>
                          <small className="muted" style={{ fontSize: 11.5 }}>
                            {brand.verb}
                          </small>
                        </span>
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <span className="ux-mobile-count">{brandCounts[b] ?? 0}</span>
                        <ChevronDown
                          size={16}
                          style={{ transform: open ? 'rotate(180deg)' : 'none', transition: '0.2s' }}
                        />
                      </span>
                    </button>
                    {open && (
                      <div className="ux-mobile-cats">
                        <Link href={`/marques/${b}`} onClick={() => setMobileOpen(false)}>
                          Tout l&apos;univers {brand.name} →
                        </Link>
                        {brand.cats.map((cat) => (
                          <Link
                            key={cat}
                            href={`/marques/${b}?cat=${encodeURIComponent(cat)}`}
                            onClick={() => setMobileOpen(false)}
                          >
                            {cat}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="ux-mobile-quick-grid">
                <Link href="/categories" onClick={() => setMobileOpen(false)}>
                  <Sparkles size={15} color="#B08D57" />
                  <span>Catégories</span>
                </Link>
                <Link href="/offres" onClick={() => setMobileOpen(false)}>
                  <Gift size={15} color="#7A3E5C" />
                  <span>Offres privées</span>
                </Link>
                <Link href="/blog" onClick={() => setMobileOpen(false)}>
                  <Sparkles size={15} color="#8A5A2B" />
                  <span>Le Journal</span>
                </Link>
                <Link href="/maison" onClick={() => setMobileOpen(false)}>
                  <Crown size={15} color="#B08D57" />
                  <span>La Maison</span>
                </Link>
              </div>

              <div className="ux-mobile-utils">
                {authUser ? (
                  <>
                    <Link href={accountHref} onClick={() => setMobileOpen(false)}>
                      <User size={16} />{' '}
                      {isAdmin
                        ? `Tableau de bord (${authUser.fullName})`
                        : `Mon compte (${authUser.fullName})`}
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        void logout();
                      }}
                    >
                      <X size={16} /> Se déconnecter
                    </button>
                  </>
                ) : (
                  <>
                    <Link href="/connexion" onClick={() => setMobileOpen(false)}>
                      <User size={16} /> Connexion à mon compte
                    </Link>
                    <Link href="/inscription" onClick={() => setMobileOpen(false)}>
                      <Sparkles size={16} /> Créer un compte gratuit
                    </Link>
                  </>
                )}
                <Link href="/aide" onClick={() => setMobileOpen(false)}>
                  <MessageCircle size={16} /> Centre d&apos;aide &amp; FAQ
                </Link>
                <Link href="/compte?tab=favs" onClick={() => setMobileOpen(false)}>
                  <Heart size={16} /> Mes favoris ({favs.length})
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openSizeGuide();
                  }}
                >
                  <Ruler size={16} /> Guide des pointures
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAdviceModal();
                  }}
                >
                  <MessageCircle size={16} /> Conseil Rak&apos;hair gratuit
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function BrandMegaContent({
  brand,
  products,
  byId,
  onClose,
  onOpenSizeGuide,
  onOpenAdvice,
}: {
  brand: Brand;
  products: Product[];
  byId: Map<string, Product>;
  onClose: () => void;
  onOpenSizeGuide: () => void;
  onOpenAdvice: () => void;
}) {
  const brandId = brand.id;
  const seedIds = new Set([
    'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    's1', 's2', 's3', 's4', 's5', 's6',
    'p1', 'p2', 'p3', 'p4',
  ]);
  const newlyAddedForBrand = products.filter(
    (p) => p.brand === brandId && p.active !== false && !seedIds.has(p.id)
  );
  const presetIds = FEATURED_BY_BRAND[brandId] ?? [];
  const presetFeatured = presetIds
    .map((id) => byId.get(id))
    .filter((p): p is Product => Boolean(p && p.active !== false));
  const combined: Product[] = [];
  for (const p of [...newlyAddedForBrand, ...presetFeatured]) {
    if (!combined.some((x) => x.id === p.id)) combined.push(p);
    if (combined.length >= 2) break;
  }
  const featured =
    combined.length > 0
      ? combined
      : products.filter((p) => p.brand === brandId && p.active !== false).slice(0, 2);

  return (
    <div className="ux-mega-brand">
      <div className="ux-mega-col">
        <div className="ux-mega-brand-head">
          <span
            className={`ux-mega-brand-logo is-${brandId}`}
            style={!brand.logo ? { background: brand.color, color: '#fff' } : undefined}
          >
            {brand.logo ? (
              <img src={brand.logo} alt={`Logo ${brand.name}`} />
            ) : (
              <b style={{ fontSize: 14 }}>{brand.shortName.slice(0, 2).toUpperCase()}</b>
            )}
          </span>
          <div>
            <span className="ux-brand-chip" style={{ background: brand.soft, color: brand.color }}>
              {brand.zone} · {brand.verb}
            </span>
            <h3 className="ux-mega-title">{brand.name}</h3>
          </div>
        </div>
        <p className="muted" style={{ fontSize: 13.5, marginBottom: 16 }}>
          {brand.tagline}
        </p>
        <div className="ux-mega-catlist">
          {brand.cats.map((cat) => (
            <Link
              key={cat}
              href={`/marques/${brandId}?cat=${encodeURIComponent(cat)}`}
              onClick={onClose}
            >
              <span>{cat}</span>
              <ChevronRight size={14} />
            </Link>
          ))}
        </div>
        <Link
          href={`/marques/${brandId}`}
          className="link"
          style={{ display: 'inline-block', marginTop: 14, color: brand.color, fontWeight: 500 }}
          onClick={onClose}
        >
          Explorer tout {brand.name} →
        </Link>
      </div>

      <div className="ux-mega-col">
        <span className="ux-mega-subhead">Savoir-faire &amp; services</span>
        <div className="ux-mega-services">
          {brandId === 'essence' && (
            <>
              <Link href="/produits/e6" onClick={onClose}>
                <Sparkles size={16} color={brand.color} />
                <div>
                  <b>Packs découverte</b>
                  <span>6 échantillons remboursés en bon d&apos;achat</span>
                </div>
              </Link>
              <Link href="/produits/e5" onClick={onClose}>
                <Gift size={16} color={brand.color} />
                <div>
                  <b>Coffrets à offrir</b>
                  <span>Écrin et message personnalisé inclus</span>
                </div>
              </Link>
            </>
          )}
          {brandId === 'hair' && (
            <>
              <button type="button" onClick={onOpenAdvice}>
                <MessageCircle size={16} color={brand.color} />
                <div>
                  <b>Conseil personnalisé gratuit</b>
                  <span>WhatsApp, visio ou e-mail sous 24 h</span>
                </div>
              </button>
              <Link href="/produits/h6" onClick={onClose}>
                <Sparkles size={16} color={brand.color} />
                <div>
                  <b>Guide longueur × densité</b>
                  <span>150 %, 180 %, 250 % — clarté sur chaque fiche</span>
                </div>
              </Link>
            </>
          )}
          {brandId === 'sandale' && (
            <>
              <button type="button" onClick={onOpenSizeGuide}>
                <Ruler size={16} color={brand.color} />
                <div>
                  <b>Calculateur de pointure (cm)</b>
                  <span>Équivalences EU / UK / US instantanées</span>
                </div>
              </button>
              <Link href="/produits/s5" onClick={onClose}>
                <Crown size={16} color={brand.color} />
                <div>
                  <b>Séries limitées numérotées</b>
                  <span>Éditions exclusives en petites quantités</span>
                </div>
              </Link>
            </>
          )}
          {brandId === 'epices' && (
            <>
              <Link href="/produits/p4" onClick={onClose}>
                <Gift size={16} color={brand.color} />
                <div>
                  <b>Coffrets Vos Épices 100% BIO</b>
                  <span>4 pots artisanaux prêts à offrir</span>
                </div>
              </Link>
              <Link href="/produits/p1" onClick={onClose}>
                <Sparkles size={16} color={brand.color} />
                <div>
                  <b>100 % Bio &amp; sans additifs</b>
                  <span>Terroirs tracés et mouture fraîche</span>
                </div>
              </Link>
            </>
          )}
          {brandId !== 'essence' &&
            brandId !== 'hair' &&
            brandId !== 'sandale' &&
            brandId !== 'epices' &&
            (brand.commits ?? []).slice(0, 2).map((c, idx) => (
              <Link key={idx} href={`/marques/${brandId}`} onClick={onClose}>
                <Sparkles size={16} color={brand.color} />
                <div>
                  <b>{c.title}</b>
                  <span>{c.subtitle}</span>
                </div>
              </Link>
            ))}
        </div>
      </div>

      <div className="ux-mega-col">
        <span className="ux-mega-subhead">Pièces signatures</span>
        <div className="ux-mega-featured">
          {featured.length === 0 ? (
            <Link href={`/marques/${brandId}`} className="ux-mega-card" onClick={onClose}>
              <div className="ux-mega-card-info" style={{ padding: 12 }}>
                <b>Découvrir {brand.name}</b>
                <small className="muted">{brand.tagline || brand.desc}</small>
                <span style={{ color: brand.color }}>Voir la collection →</span>
              </div>
            </Link>
          ) : (
            featured.map((p) => {
              const bg = p.bg ?? brand.bg;
              return (
                <Link
                  key={p.id}
                  href={`/produits/${p.id}`}
                  className="ux-mega-card"
                  onClick={onClose}
                >
                  <div
                    className="ux-mega-card-art"
                    style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                  >
                    <ProductArt product={p} size="76%" />
                  </div>
                  <div className="ux-mega-card-info">
                    <b>{p.name}</b>
                    <small className="muted">{p.sub}</small>
                    <span>
                      {hasPriceRange(p) ? 'dès ' : ''}
                      {formatFcfa(priceFrom(p))}
                    </span>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
