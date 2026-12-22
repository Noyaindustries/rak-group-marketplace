'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Check,
  Grid,
  Home,
  MessageCircle,
  RefreshCw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  User,
  X,
} from 'lucide-react';
import { DEFAULT_STORE_SETTINGS, INITIAL_BRANDS } from '@/data/seed';
import { resolveBrandIdentity } from '@/lib/branding';
import { buildBrandMap, getActiveBrands, sortBrands } from '@/lib/brands';
import { SIZE_TABLE, recommendShoeSize } from '@/lib/pricing';
import type { Brand, BrandIdentity, CartItem, Product, PublicAuthUser, StoreSettings } from '@/lib/types';
import { PublicHeader } from './PublicHeader';
import { PaymentSecurityBadges } from './PaymentSecurityBadges';
import { QuickViewModal } from './QuickViewModal';

interface ToastState {
  message: string;
  showCartLink?: boolean;
}

interface MarketplaceContextValue {
  cart: CartItem[];
  savedForLater: CartItem[];
  favs: string[];
  cartOpen: boolean;
  authUser: PublicAuthUser | null;
  authLoaded: boolean;
  branding: BrandIdentity;
  storeSettings: StoreSettings;
  brands: Brand[];
  allBrands: Brand[];
  brandMap: Record<string, Brand>;
  syncStoreSettings: (next: StoreSettings) => void;
  syncBrands: (next: Brand[]) => void;
  syncProducts: (next?: Product[]) => Promise<void>;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  openQuickView: (product: Product) => void;
  addToCart: (item: CartItem, silent?: boolean) => void;
  updateQty: (key: string, delta: number) => void;
  removeFromCart: (key: string) => void;
  saveForLater: (key: string) => void;
  moveSavedToCart: (key: string) => void;
  removeSaved: (key: string) => void;
  clearCart: () => void;
  toggleFav: (productId: string) => void;
  notify: (message: string, showCartLink?: boolean) => void;
  openSizeGuide: () => void;
  openAdviceModal: (productName?: string) => void;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error('useMarketplace must be used inside MarketplaceProvider');
  return ctx;
}

export function MarketplaceProvider({
  children,
  products = [],
  announcementBar,
  storeSettings,
  brands: initialBrands,
  initialAuthUser,
}: {
  children: React.ReactNode;
  products?: Product[];
  announcementBar?: string;
  storeSettings?: StoreSettings;
  brands?: Brand[];
  initialAuthUser?: PublicAuthUser | null;
}) {
  const router = useRouter();
  const [liveSettings, setLiveSettings] = useState<StoreSettings>(() => ({
    ...DEFAULT_STORE_SETTINGS,
    ...(storeSettings ?? {}),
    ...(announcementBar !== undefined && !storeSettings ? { announcementBar } : {}),
  }));
  const [liveBrands, setLiveBrands] = useState<Brand[]>(() =>
    sortBrands(initialBrands && initialBrands.length ? initialBrands : INITIAL_BRANDS)
  );
  const [liveProducts, setLiveProducts] = useState<Product[]>(products);

  useEffect(() => {
    if (storeSettings) {
      setLiveSettings({ ...DEFAULT_STORE_SETTINGS, ...storeSettings });
    }
  }, [storeSettings]);

  useEffect(() => {
    if (initialBrands && initialBrands.length) {
      setLiveBrands(sortBrands(initialBrands));
    }
  }, [initialBrands]);

  useEffect(() => {
    setLiveProducts(products);
  }, [products]);

  const syncStoreSettings = useCallback((next: StoreSettings) => {
    setLiveSettings({ ...DEFAULT_STORE_SETTINGS, ...next });
    try {
      localStorage.setItem('rak_settings_updated', String(Date.now()));
    } catch {
      // ignore storage errors
    }
  }, []);

  const syncBrands = useCallback((next: Brand[]) => {
    setLiveBrands(sortBrands(next));
    try {
      localStorage.setItem('rak_brands_updated', String(Date.now()));
    } catch {
      // ignore storage errors
    }
  }, []);

  const syncProducts = useCallback(async (next?: Product[]) => {
    if (Array.isArray(next)) {
      setLiveProducts(next);
    } else {
      try {
        const res = await fetch('/api/products', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { products?: Product[] };
          if (Array.isArray(data.products)) {
            setLiveProducts(data.products);
          }
        }
      } catch {
        // ignore network errors
      }
    }
    try {
      localStorage.setItem('rak_products_updated', String(Date.now()));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const refreshSettingsFromApi = async () => {
      try {
        const res = await fetch('/api/settings', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { settings?: StoreSettings };
        if (data.settings) {
          setLiveSettings({ ...DEFAULT_STORE_SETTINGS, ...data.settings });
        }
      } catch {
        // ignore network errors
      }
    };

    const refreshBrandsFromApi = async () => {
      try {
        const res = await fetch('/api/brands', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { brands?: Brand[] };
        if (Array.isArray(data.brands) && data.brands.length) {
          setLiveBrands(sortBrands(data.brands));
        }
      } catch {
        // ignore network errors
      }
    };

    const refreshProductsFromApi = async () => {
      try {
        const res = await fetch('/api/products', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { products?: Product[] };
        if (Array.isArray(data.products)) {
          setLiveProducts(data.products);
        }
      } catch {
        // ignore network errors
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === 'rak_settings_updated') {
        void refreshSettingsFromApi();
      } else if (e.key === 'rak_brands_updated') {
        void refreshBrandsFromApi();
      } else if (e.key === 'rak_products_updated') {
        void refreshProductsFromApi();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const branding = useMemo(() => resolveBrandIdentity(liveSettings), [liveSettings]);
  const activeBrands = useMemo(() => getActiveBrands(liveBrands), [liveBrands]);
  const brandMap = useMemo(() => buildBrandMap(liveBrands), [liveBrands]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [savedForLater, setSavedForLater] = useState<CartItem[]>([]);
  const [favs, setFavs] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [authUser, setAuthUser] = useState<PublicAuthUser | null>(initialAuthUser ?? null);
  const [authLoaded, setAuthLoaded] = useState<boolean>(initialAuthUser !== undefined);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [modal, setModal] = useState<'size' | { advice: string } | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [footCm, setFootCm] = useState('');
  const [adviceForm, setAdviceForm] = useState({
    firstName: '',
    occasion: 'Mariage',
    texture: 'Body wave',
    channel: 'WhatsApp',
    message: '',
  });
  const [adviceSubmitting, setAdviceSubmitting] = useState(false);

  useEffect(() => {
    try {
      const validIds = new Set(products.map((p) => p.id));
      const savedCart = localStorage.getItem('rak_next_cart');
      const savedLater = localStorage.getItem('rak_next_saved');
      const savedFavs = localStorage.getItem('rak_next_favs');
      if (savedCart) {
        const parsed = JSON.parse(savedCart) as CartItem[];
        setCart(
          parsed.filter((item) => item.price >= 500 && (validIds.size === 0 || validIds.has(item.id)))
        );
      }
      if (savedLater) {
        const parsed = JSON.parse(savedLater) as CartItem[];
        setSavedForLater(
          parsed.filter((item) => item.price >= 500 && (validIds.size === 0 || validIds.has(item.id)))
        );
      }
      if (savedFavs) {
        const parsedFavs = JSON.parse(savedFavs) as string[];
        setFavs(
          Array.isArray(parsedFavs)
            ? parsedFavs.filter((id) => validIds.size === 0 || validIds.has(id))
            : []
        );
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem('rak_next_cart', JSON.stringify(cart));
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem('rak_next_saved', JSON.stringify(savedForLater));
  }, [savedForLater, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem('rak_next_favs', JSON.stringify(favs));
  }, [favs, hydrated]);

  const notify = useCallback((message: string, showCartLink = false) => {
    setToast({ message, showCartLink });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  const addToCart = useCallback(
    (item: CartItem, silent = false) => {
      setCart((prev) => {
        const idx = prev.findIndex((x) => x.key === item.key);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], qty: copy[idx].qty + item.qty };
          return copy;
        }
        return [...prev, item];
      });
      if (!silent) notify(`${item.label} ajouté au panier`, true);
    },
    [notify]
  );

  const updateQty = useCallback((key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((x) => (x.key === key ? { ...x, qty: x.qty + delta } : x))
        .filter((x) => x.qty > 0)
    );
  }, []);

  const removeFromCart = useCallback(
    (key: string) => {
      setCart((prev) => prev.filter((x) => x.key !== key));
      notify('Article retiré du panier');
    },
    [notify]
  );

  const saveForLater = useCallback(
    (key: string) => {
      setCart((prev) => {
        const target = prev.find((x) => x.key === key);
        if (target) {
          setSavedForLater((sPrev) =>
            sPrev.some((x) => x.key === key) ? sPrev : [target, ...sPrev]
          );
          notify('Article sauvegardé pour plus tard');
        }
        return prev.filter((x) => x.key !== key);
      });
    },
    [notify]
  );

  const moveSavedToCart = useCallback(
    (key: string) => {
      setSavedForLater((prev) => {
        const target = prev.find((x) => x.key === key);
        if (target) {
          addToCart(target, false);
        }
        return prev.filter((x) => x.key !== key);
      });
    },
    [addToCart]
  );

  const removeSaved = useCallback((key: string) => {
    setSavedForLater((prev) => prev.filter((x) => x.key !== key));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleFav = useCallback(
    (productId: string) => {
      setFavs((prev) => {
        const exists = prev.includes(productId);
        notify(exists ? 'Retiré de vos favoris' : 'Ajouté à vos favoris');
        return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      });
    },
    [notify]
  );

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { user: PublicAuthUser | null };
        setAuthUser(data.user ?? null);
      }
    } catch {
      // ignore network error
    } finally {
      setAuthLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (initialAuthUser !== undefined) {
      setAuthUser(initialAuthUser);
      setAuthLoaded(true);
    }
  }, [initialAuthUser]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setAuthUser(null);
    notify('Vous êtes déconnectée.');
    router.refresh();
  }, [notify, router]);

  const openCartDrawer = useCallback(() => setCartOpen(true), []);
  const closeCartDrawer = useCallback(() => setCartOpen(false), []);
  const openQuickView = useCallback((product: Product) => setQuickViewProduct(product), []);
  const openSizeGuide = useCallback(() => setModal('size'), []);
  const openAdviceModal = useCallback(
    (productName = 'Rak Hair') => setModal({ advice: productName }),
    []
  );

  const cmVal = parseFloat(footCm.replace(',', '.'));
  const recommended = recommendShoeSize(cmVal);

  async function submitAdvice(e: React.FormEvent) {
    e.preventDefault();
    setAdviceSubmitting(true);
    try {
      const res = await fetch('/api/advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: typeof modal === 'object' && modal ? modal.advice : 'Rak Hair',
          ...adviceForm,
        }),
      });
      if (res.ok) {
        setModal(null);
        notify('Demande envoyée. Une experte Rak Hair vous répond sous 24 h.');
      }
    } finally {
      setAdviceSubmitting(false);
    }
  }

  const contextValue = useMemo<MarketplaceContextValue>(
    () => ({
      cart,
      savedForLater,
      favs,
      cartOpen,
      authUser,
      authLoaded,
      branding,
      storeSettings: liveSettings,
      brands: activeBrands,
      allBrands: liveBrands,
      brandMap,
      syncStoreSettings,
      syncBrands,
      syncProducts,
      refreshAuth,
      logout,
      openCartDrawer,
      closeCartDrawer,
      openQuickView,
      addToCart,
      updateQty,
      removeFromCart,
      saveForLater,
      moveSavedToCart,
      removeSaved,
      clearCart,
      toggleFav,
      notify,
      openSizeGuide,
      openAdviceModal,
    }),
    [
      cart,
      savedForLater,
      favs,
      cartOpen,
      authUser,
      authLoaded,
      branding,
      liveSettings,
      activeBrands,
      liveBrands,
      brandMap,
      syncStoreSettings,
      syncBrands,
      syncProducts,
      refreshAuth,
      logout,
      openCartDrawer,
      closeCartDrawer,
      openQuickView,
      addToCart,
      updateQty,
      removeFromCart,
      saveForLater,
      moveSavedToCart,
      removeSaved,
      clearCart,
      toggleFav,
      notify,
      openSizeGuide,
      openAdviceModal,
    ]
  );

  const activePublicProducts = useMemo(
    () => liveProducts.filter((p) => p.active !== false),
    [liveProducts]
  );

  return (
    <MarketplaceContext.Provider value={contextValue}>
      <SiteShell products={activePublicProducts} announcementBar={liveSettings.announcementBar}>
        {children}
      </SiteShell>

      {quickViewProduct && (
        <QuickViewModal
          product={quickViewProduct}
          onClose={() => setQuickViewProduct(null)}
        />
      )}

      {modal === 'size' && (
        <div className="modal" onClick={() => setModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(null)} aria-label="Fermer">
              <X size={18} />
            </button>
            <div className="eyebrow" style={{ color: 'var(--sandale)' }}>
              Mô Sandales
            </div>
            <h2>Guide des pointures</h2>
            <p className="muted">
              Posez votre pied sur une feuille, contre un mur. Mesurez la longueur en centimètres.
            </p>
            <div className="calc">
              <Ruler size={20} color="#2F6B5E" />
              <span style={{ fontSize: 14 }}>Longueur du pied :</span>
              <input
                type="number"
                step="0.1"
                min="20"
                max="30"
                placeholder="ex. 24,5"
                value={footCm}
                onChange={(e) => setFootCm(e.target.value)}
              />
              <span>cm</span>
            </div>
            {footCm && (
              <p style={{ marginTop: 10, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                {recommended ? (
                  <>
                    <Check size={15} color="#2F6B5E" />
                    <span>
                      Pointure recommandée : <b>{recommended.eu} EU</b> (UK {recommended.uk} · US{' '}
                      {recommended.us}).
                    </span>
                  </>
                ) : (
                  'Pointure supérieure au 43 : contactez-nous pour un conseil personnalisé.'
                )}
              </p>
            )}
            <table className="sizes">
              <thead>
                <tr>
                  <th>EU</th>
                  <th>Pied (cm)</th>
                  <th>UK</th>
                  <th>US</th>
                </tr>
              </thead>
              <tbody>
                {SIZE_TABLE.map((row) => (
                  <tr key={row.eu} className={recommended?.eu === row.eu ? 'hl' : ''}>
                    <td>{row.eu}</td>
                    <td>{row.cm.toString().replace('.', ',')}</td>
                    <td>{row.uk}</td>
                    <td>{row.us}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="hint">Échange de pointure gratuit sous 30 jours.</p>
          </div>
        </div>
      )}

      {typeof modal === 'object' && modal !== null && (
        <div className="modal" onClick={() => setModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(null)} aria-label="Fermer">
              <X size={18} />
            </button>
            <div className="eyebrow" style={{ color: 'var(--hair)' }}>
              Rak&apos;hair · Conseil gratuit
            </div>
            <h2>Conseil personnalisé</h2>
            <p className="muted">
              Une experte vous répond sous 24 h ouvrées pour choisir longueur, densité et texture
              {modal.advice ? ` (${modal.advice})` : ''}.
            </p>
            <form onSubmit={submitAdvice} style={{ marginTop: 18 }}>
              <div className="fields">
                <div className="field">
                  <label>Prénom</label>
                  <input
                    required
                    placeholder="Votre prénom"
                    value={adviceForm.firstName}
                    onChange={(e) => setAdviceForm({ ...adviceForm, firstName: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Occasion</label>
                  <select
                    value={adviceForm.occasion}
                    onChange={(e) => setAdviceForm({ ...adviceForm, occasion: e.target.value })}
                  >
                    <option>Mariage</option>
                    <option>Soirée / cérémonie</option>
                    <option>Quotidien</option>
                    <option>Vacances</option>
                  </select>
                </div>
                <div className="field">
                  <label>Texture souhaitée</label>
                  <select
                    value={adviceForm.texture}
                    onChange={(e) => setAdviceForm({ ...adviceForm, texture: e.target.value })}
                  >
                    <option>Body wave</option>
                    <option>Lisse</option>
                    <option>Deep wave</option>
                    <option>Kinky curly</option>
                    <option>Je ne sais pas</option>
                  </select>
                </div>
                <div className="field">
                  <label>Canal préféré</label>
                  <select
                    value={adviceForm.channel}
                    onChange={(e) => setAdviceForm({ ...adviceForm, channel: e.target.value })}
                  >
                    <option>WhatsApp</option>
                    <option>Visio (15 min)</option>
                    <option>E-mail</option>
                  </select>
                </div>
                <div className="field full">
                  <label>Votre message</label>
                  <textarea
                    rows={3}
                    placeholder="Tour de tête, habitudes de coiffure, date de l'événement…"
                    value={adviceForm.message}
                    onChange={(e) => setAdviceForm({ ...adviceForm, message: e.target.value })}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={adviceSubmitting}
                className="btn btn-dark btn-block"
                style={{ marginTop: 16 }}
              >
                {adviceSubmitting ? 'Envoi…' : 'Envoyer ma demande'}
              </button>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          <Sparkles size={15} color="#C9A56A" />
          <span>{toast.message}</span>
          {toast.showCartLink && (
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              style={{ color: 'var(--gold2)', textDecoration: 'underline', whiteSpace: 'nowrap' }}
            >
              Ouvrir le panier
            </button>
          )}
        </div>
      )}
    </MarketplaceContext.Provider>
  );
}

function SiteShell({
  children,
  products,
  announcementBar,
}: {
  children: React.ReactNode;
  products: Product[];
  announcementBar?: string;
}) {
  const pathname = usePathname();
  const { cart, authUser, branding, storeSettings, brands, openSizeGuide, openAdviceModal, notify } =
    useMarketplace();
  const isAdmin = authUser?.role === 'admin';
  const accountHref = isAdmin ? '/admin' : '/compte';
  const customFooterTagline = storeSettings?.publicPage?.footerTagline?.trim();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [conciergeOpen, setConciergeOpen] = useState(false);
  const [cookieChoice, setCookieChoice] = useState<'pending' | 'accepted' | 'essential'>('accepted');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('rak_rgpd_consent');
      if (!saved) setCookieChoice('pending');
    } catch {
      // ignore
    }
  }, []);

  function saveCookieConsent(choice: 'accepted' | 'essential') {
    setCookieChoice(choice);
    try {
      localStorage.setItem('rak_rgpd_consent', choice);
    } catch {
      // ignore
    }
    notify(choice === 'accepted' ? 'Préférences enregistrées.' : 'Cookies essentiels uniquement.');
  }

  const cartCount = cart.reduce((s, item) => s + item.qty, 0);

  if (pathname?.startsWith('/admin')) {
    return <main>{children}</main>;
  }

  return (
    <>
      <PublicHeader products={products} announcementBar={announcementBar} />

      <main>{children}</main>

      <section className="foot-reassurance" aria-label="Engagements Rak Group">
        <div className="container foot-reassurance-grid">
          <div className="foot-reassurance-item">
            <Truck size={20} color="#B08D57" />
            <div>
              <b>Expédition rapide 24/48 h</b>
              <span>Offerte dès 40 000 FCFA d&apos;achat</span>
            </div>
          </div>
          <div className="foot-reassurance-item">
            <Sparkles size={20} color="#B08D57" />
            <div>
              <b>Remise Look Complet</b>
              <span>−10 % automatiques sur 3 univers</span>
            </div>
          </div>
          <div className="foot-reassurance-item">
            <ShieldCheck size={20} color="#B08D57" />
            <div>
              <b>Paiement unique FCFA</b>
              <span>À la livraison, Mobile Money, Carte, 3×</span>
            </div>
          </div>
          <div className="foot-reassurance-item">
            <RefreshCw size={20} color="#B08D57" />
            <div>
              <b>SAV &amp; échanges attentifs</b>
              <span>Pointure échangée sans frais (30 j)</span>
            </div>
          </div>
        </div>
      </section>

      <div className="ux-concierge-wrap">
        {conciergeOpen && (
          <div className="ux-concierge-pop" role="menu">
            <span className="eyebrow">
              {branding.showName && branding.name ? `Concierge ${branding.name}` : 'Conciergerie'}
            </span>
            <button
              type="button"
              onClick={() => {
                setConciergeOpen(false);
                openAdviceModal();
              }}
            >
              <MessageCircle size={16} color="#8A5A2B" /> Conseil capillaire Rak&apos;hair
            </button>
            <button
              type="button"
              onClick={() => {
                setConciergeOpen(false);
                openSizeGuide();
              }}
            >
              <Ruler size={16} color="#2F6B5E" /> Guide des pointures (cm)
            </button>
            <Link href="/look" onClick={() => setConciergeOpen(false)}>
              <Sparkles size={16} color="#B08D57" /> Composer mon look (−10 %)
            </Link>
          </div>
        )}
        <button
          type="button"
          className="ux-concierge-fab"
          onClick={() => setConciergeOpen((v) => !v)}
          aria-expanded={conciergeOpen}
        >
          <Sparkles size={15} /> Concierge
        </button>
      </div>

      <footer>
        <div className="container">
          <div className="foot-grid">
            <div>
              {(branding.showLogo || branding.showName) && (
                <Link
                  href="/"
                  className="foot-main-brand"
                  aria-label={branding.fullName || 'Accueil'}
                >
                  {branding.showLogo && (
                    <span className="foot-main-logo-wrap">
                      <img src={branding.logo} alt={branding.fullName || 'Logo'} />
                    </span>
                  )}
                  {branding.showName && (
                    <div>
                      {branding.name && <b>{branding.name}</b>}
                      {branding.subtitle && <span>{branding.subtitle}</span>}
                    </div>
                  )}
                </Link>
              )}
              <p>
                {customFooterTagline ||
                  `Une seule maison, ${brands.length} univers : ${brands
                    .map((b) => b.verb.toLowerCase())
                    .join(', ')}. Des produits choisis avec soin et un service attentif.`}
              </p>
              <div className="foot-brand-logos" aria-label={`Nos ${brands.length} marques`}>
                {brands.map((brand) => (
                  <Link
                    key={brand.id}
                    href={`/marques/${brand.id}`}
                    className={`foot-brand-logo is-${brand.id}`}
                    title={brand.name}
                    style={!brand.logo ? { background: brand.color, color: '#fff' } : undefined}
                  >
                    {brand.logo ? (
                      <img src={brand.logo} alt={brand.name} />
                    ) : (
                      <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em' }}>
                        {brand.shortName.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
            <div>
              <h5>Nos marques</h5>
              {brands.map((brand) => (
                <Link key={brand.id} href={`/marques/${brand.id}`}>
                  {brand.name}
                </Link>
              ))}
              <Link href="/categories">Toutes les catégories</Link>
              <Link href="/look">Composer mon look</Link>
              <Link href="/offres">Offres &amp; ventes privées</Link>
              <Link href="/blog">Le Journal &amp; conseils</Link>
              <Link href="/maison">La Maison &amp; boutiques</Link>
            </div>
            <div>
              <h5>Compte &amp; SAV</h5>
              <Link href="/connexion">Connexion</Link>
              <Link href="/inscription">Créer un compte</Link>
              <Link href={accountHref}>
                {isAdmin ? 'Tableau de bord' : 'Mon compte & commandes'}
              </Link>
              <Link href="/aide">Centre d&apos;aide &amp; FAQ</Link>
              <Link href="/compte?tab=returns">Retours &amp; échanges</Link>
              <button onClick={openSizeGuide} style={{ display: 'block', padding: '4px 0', opacity: 0.75, fontSize: 14 }}>
                Guide des pointures
              </button>
              <button onClick={() => openAdviceModal()} style={{ display: 'block', padding: '4px 0', opacity: 0.75, fontSize: 14 }}>
                Conseil capillaire
              </button>
            </div>
            <div>
              <h5>Newsletter</h5>
              <span style={{ fontSize: 13.5, opacity: 0.75 }}>
                Nouveautés, séries limitées et conseils, une fois par semaine.
              </span>
              <form
                className="newsletter"
                onSubmit={(e) => {
                  e.preventDefault();
                  setNewsletterEmail('');
                  notify('Merci ! Vous êtes inscrite à la newsletter.');
                }}
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Votre e-mail"
                />
                <button className="btn btn-gold" type="submit">
                  S&apos;inscrire
                </button>
              </form>
            </div>
          </div>
          <div className="foot-bottom">
            <span className="foot-legal-links">
              © 2026 {branding.fullName ? `${branding.fullName} · ` : ''}
              <Link href="/mentions-legales">Mentions légales</Link> ·{' '}
              <Link href="/cgv">CGV</Link> ·{' '}
              <Link href="/confidentialite">Confidentialité</Link>
            </span>
            <PaymentSecurityBadges variant="dark" showHeader={false} />
          </div>
        </div>
      </footer>

      {cookieChoice === 'pending' && (
        <div className="ux-cookie-banner" role="dialog" aria-label="Gestion des cookies RGPD">
          <div>
            <b>Vos préférences de confidentialité</b>
            <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>
              {branding.fullName || 'Notre boutique'} utilise des cookies essentiels pour votre panier unique et, avec votre
              accord, pour personnaliser vos recommandations.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '9px 16px', fontSize: 11.5 }}
              onClick={() => saveCookieConsent('essential')}
            >
              Essentiels
            </button>
            <button
              type="button"
              className="btn btn-dark"
              style={{ padding: '9px 16px', fontSize: 11.5 }}
              onClick={() => saveCookieConsent('accepted')}
            >
              Tout accepter
            </button>
          </div>
        </div>
      )}

      <nav className="ux-mobile-tabbar" aria-label="Navigation rapide mobile">
        <Link href="/" className={pathname === '/' ? 'active' : ''}>
          <Home size={19} />
          <span>Accueil</span>
        </Link>
        <Link href="/recherche" className={pathname.startsWith('/recherche') || pathname.startsWith('/marques') ? 'active' : ''}>
          <Grid size={19} />
          <span>Catalogue</span>
        </Link>
        <Link href="/look" className={pathname === '/look' ? 'active' : ''}>
          <Sparkles size={19} />
          <span>Look −10%</span>
        </Link>
        <Link href="/panier" className={pathname === '/panier' ? 'active' : ''}>
          <span style={{ position: 'relative', display: 'inline-flex' }}>
            <ShoppingBag size={19} />
            {cartCount > 0 && (
              <span key={cartCount} className="ux-tabbar-badge" aria-hidden="true">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </span>
          <span>Panier</span>
        </Link>
        <Link
          href={accountHref}
          className={pathname === '/compte' ? 'active' : ''}
          title={isAdmin ? 'Retour au tableau de bord' : 'Mon espace client'}
        >
          <User size={19} />
          <span>{isAdmin ? 'Tableau' : 'Compte'}</span>
        </Link>
      </nav>
    </>
  );
}
