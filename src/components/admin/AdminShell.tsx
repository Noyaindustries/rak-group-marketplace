'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Bell,
  ChevronLeft,
  ChevronRight,
  Crown,
  ExternalLink,
  FileText,
  Headphones,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { ROLE_CONFIG, canAccessModule, computeAnalytics, getRoleBrandScope } from '@/lib/admin-helpers';
import { resolveBrandIdentity } from '@/lib/branding';
import { getBrandOrFallback, sortBrands } from '@/lib/brands';
import { formatFcfa } from '@/lib/pricing';
import { useMarketplace } from '@/components/MarketplaceContext';
import type {
  AdminModuleId,
  AdminRole,
  BrandId,
  StoreDb,
} from '@/lib/types';
import './admin.css';
import { OverviewModule } from './OverviewModule';
import { OrdersModule } from './OrdersModule';
import { BrandsModule } from './BrandsModule';
import { CatalogModule } from './CatalogModule';
import { InventoryModule } from './InventoryModule';
import { PromotionsModule } from './PromotionsModule';
import { CustomersModule } from './CustomersModule';
import { SavModule } from './SavModule';
import { ContentModule } from './ContentModule';
import { TeamSecurityModule } from './TeamSecurityModule';
import { SettingsModule } from './SettingsModule';

export interface AdminContextProps {
  db: StoreDb;
  setDb: React.Dispatch<React.SetStateAction<StoreDb>>;
  activeRole: AdminRole;
  activeActorName: string;
  brandScope: BrandId | 'all';
  isBrandLocked: boolean;
  adminFetch: (url: string, init?: RequestInit) => Promise<Response>;
  refreshDb: () => Promise<void>;
  navigateTo: (moduleId: AdminModuleId, targetId?: string) => void;
  focusTarget: string | null;
  clearFocusTarget: () => void;
  notify: (msg: string) => void;
}

const MODULE_META: Record<
  AdminModuleId,
  { label: string; section: 'Opérations' | 'Croissance' | 'Administration'; icon: React.ReactNode }
> = {
  overview: {
    label: 'Pilotage & Reporting',
    section: 'Opérations',
    icon: <LayoutDashboard size={18} />,
  },
  orders: {
    label: 'Commandes & Logistique',
    section: 'Opérations',
    icon: <ShoppingBag size={18} />,
  },
  brands: {
    label: 'Marques & Univers',
    section: 'Opérations',
    icon: <Store size={18} />,
  },
  catalog: {
    label: 'Catalogue (PIM)',
    section: 'Opérations',
    icon: <Sparkles size={18} />,
  },
  inventory: {
    label: 'Stocks & Séries limitées',
    section: 'Opérations',
    icon: <Package size={18} />,
  },
  promotions: {
    label: 'Promotions & Look',
    section: 'Croissance',
    icon: <Tag size={18} />,
  },
  customers: {
    label: 'Clientes (CRM) & Fidélité',
    section: 'Croissance',
    icon: <Users size={18} />,
  },
  sav: {
    label: 'SAV, Retours & Conseils',
    section: 'Opérations',
    icon: <Headphones size={18} />,
  },
  content: {
    label: 'Page publique & Contenus',
    section: 'Croissance',
    icon: <FileText size={18} />,
  },
  team: {
    label: 'Équipe, Rôles & Audit',
    section: 'Administration',
    icon: <ShieldCheck size={18} />,
  },
  settings: {
    label: 'Paramètres',
    section: 'Administration',
    icon: <Settings size={18} />,
  },
};

export function AdminShell({ initialDb }: { initialDb: StoreDb }) {
  const router = useRouter();
  const { notify, authUser, logout } = useMarketplace();
  const [db, setDb] = useState<StoreDb>(initialDb);
  const [activeRole, setActiveRole] = useState<AdminRole>('super_admin');
  const [selectedBrandScope, setSelectedBrandScope] = useState<BrandId | 'all'>('all');
  const [activeModule, setActiveModule] = useState<AdminModuleId>('overview');
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setMobileMenuOpen(false);
        setGlobalSearch('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const roleDef = ROLE_CONFIG[activeRole] ?? ROLE_CONFIG.super_admin;
  const activeMeta = MODULE_META[activeModule] ?? MODULE_META.overview;
  const lockedScope = getRoleBrandScope(activeRole);
  const isBrandLocked = lockedScope !== 'all';
  const brandScope: BrandId | 'all' = isBrandLocked ? lockedScope : selectedBrandScope;
  const sortedBrands = useMemo(() => sortBrands(db.brands), [db.brands]);
  const lockedBrand = isBrandLocked ? getBrandOrFallback(brandScope, sortedBrands) : undefined;

  const currentStaffUser = useMemo(
    () => db.staffUsers.find((u) => u.role === activeRole) ?? db.staffUsers[0],
    [db.staffUsers, activeRole]
  );
  const activeActorName = authUser?.fullName || currentStaffUser?.name || roleDef.label;

  useEffect(() => {
    if (!canAccessModule(activeRole, activeModule)) {
      const fallbackModule = roleDef.modules.find((m) => Boolean(MODULE_META[m])) ?? 'overview';
      setActiveModule(fallbackModule);
    }
  }, [activeRole, activeModule, roleDef]);

  const adminFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (!headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }
      headers.set('x-admin-actor', encodeURIComponent(activeActorName));
      headers.set('x-admin-role', activeRole);
      return fetch(url, { ...init, headers });
    },
    [activeActorName, activeRole]
  );

  const refreshDb = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/admin/bootstrap', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { db: StoreDb };
        setDb(data.db);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  const navigateTo = useCallback(
    (moduleId: AdminModuleId, targetId?: string) => {
      if (!canAccessModule(activeRole, moduleId)) {
        notify('Votre rôle actuel ne donne pas accès à ce module.');
        return;
      }
      setActiveModule(moduleId);
      setFocusTarget(targetId ?? null);
      setMobileMenuOpen(false);
      setGlobalSearch('');
    },
    [activeRole, notify]
  );

  const analytics = useMemo(() => computeAnalytics(db, brandScope), [db, brandScope]);

  const badges: Partial<Record<AdminModuleId, { count: number; alert?: boolean }>> = {
    orders: { count: analytics.ordersToPrepareCount },
    inventory: {
      count: analytics.lowStockCount + analytics.outOfStockCount + analytics.pendingAlertsCount,
      alert: analytics.outOfStockCount > 0,
    },
    sav: {
      count: analytics.openSavCount + analytics.pendingAdviceCount,
      alert: analytics.openSavCount > 0,
    },
    content: {
      count: db.reviews.filter((r) => r.status === 'En attente').length,
    },
  };

  // Global spotlight search results
  const searchHits = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits: Array<{ kind: string; label: string; sub: string; module: AdminModuleId; id: string }> = [];

    for (const o of db.orders) {
      if (o.no.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q)) {
        hits.push({
          kind: 'Commande',
          label: o.no,
          sub: `${o.customerName} · ${o.pay}`,
          module: 'orders',
          id: o.no,
        });
      }
    }
    for (const p of db.products) {
      if (brandScope !== 'all' && p.brand !== brandScope) continue;
      if (
        p.name.toLowerCase().includes(q) ||
        p.cat.toLowerCase().includes(q) ||
        (p.sku ?? '').toLowerCase().includes(q)
      ) {
        hits.push({
          kind: getBrandOrFallback(p.brand, sortedBrands).name,
          label: p.name,
          sub: `${p.cat} · Stock ${p.stock}`,
          module: 'catalog',
          id: p.id,
        });
      }
    }
    for (const c of db.customers) {
      if (c.fullName.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)) {
        hits.push({
          kind: 'Cliente',
          label: c.fullName,
          sub: `${c.segment} · ${c.city}`,
          module: 'customers',
          id: c.id,
        });
      }
    }
    for (const t of db.savTickets) {
      if (t.id.toLowerCase().includes(q) || t.orderNo.toLowerCase().includes(q)) {
        hits.push({
          kind: 'Ticket SAV',
          label: t.id,
          sub: `${t.itemName} · ${t.status}`,
          module: 'sav',
          id: t.id,
        });
      }
    }

    return hits.filter((h) => canAccessModule(activeRole, h.module)).slice(0, 8);
  }, [globalSearch, db, brandScope, activeRole]);

  const notifications = useMemo(() => {
    const list: Array<{ title: string; detail: string; module: AdminModuleId; target?: string }> = [];
    if (analytics.ordersToPrepareCount > 0) {
      list.push({
        title: `${analytics.ordersToPrepareCount} commande(s) à préparer`,
        detail: 'Statut Payée ou En préparation',
        module: 'orders',
      });
    }
    if (analytics.outOfStockCount > 0 || analytics.lowStockCount > 0) {
      list.push({
        title: `${analytics.outOfStockCount} rupture(s) · ${analytics.lowStockCount} stock faible`,
        detail: 'Vérifier le réassort et les pointures',
        module: 'inventory',
      });
    }
    if (analytics.openSavCount > 0) {
      list.push({
        title: `${analytics.openSavCount} ticket(s) SAV en cours`,
        detail: 'Retours et échanges de pointure à traiter',
        module: 'sav',
      });
    }
    if (analytics.pendingAdviceCount > 0) {
      list.push({
        title: `${analytics.pendingAdviceCount} conseil(s) Rak Hair en attente`,
        detail: 'Engagement réponse sous 24 h ouvrées',
        module: 'sav',
      });
    }
    return list;
  }, [analytics]);

  const ctxProps: AdminContextProps = {
    db,
    setDb,
    activeRole,
    activeActorName,
    brandScope,
    isBrandLocked,
    adminFetch,
    refreshDb,
    navigateTo,
    focusTarget,
    clearFocusTarget: () => setFocusTarget(null),
    notify: (msg) => notify(msg),
  };

  const allowedModules = (roleDef.modules ?? []).filter(
    (m): m is AdminModuleId => Boolean(MODULE_META[m])
  );
  const branding = useMemo(() => resolveBrandIdentity(db.storeSettings), [db.storeSettings]);
  const sections: Array<'Opérations' | 'Croissance' | 'Administration'> = [
    'Opérations',
    'Croissance',
    'Administration',
  ];

  return (
    <div className={`bo-shell ${collapsed ? 'collapsed' : ''}`}>
      {mobileMenuOpen && (
        <div
          className="bo-mobile-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside className={`bo-sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="bo-side-head">
          <div className="bo-brand-lockup">
            {branding.showLogo ? (
              <span className="bo-brand-crest bo-brand-crest-logo">
                <img src={branding.logo} alt={branding.fullName || 'Logo'} />
              </span>
            ) : collapsed ? (
              <span className="bo-brand-crest">
                <Crown size={17} color="#E2C48B" />
              </span>
            ) : null}
            {!collapsed && (
              <div>
                {branding.showName && branding.name && <b>{branding.name}</b>}
                <small>
                  {branding.showName && !branding.name && branding.subtitle
                    ? branding.subtitle
                    : 'Back-office'}
                </small>
              </div>
            )}
          </div>
          <button
            type="button"
            className="bo-collapse-btn"
            onClick={() => {
              if (mobileMenuOpen) setMobileMenuOpen(false);
              else setCollapsed((v) => !v);
            }}
            aria-label="Réduire la barre latérale"
          >
            {mobileMenuOpen ? <X size={16} /> : collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {!collapsed && (
          <div className="bo-side-tools">
            <button
              type="button"
              className="bo-side-search"
              onClick={() => {
                setMobileMenuOpen(false);
                setTimeout(() => searchInputRef.current?.focus(), 60);
              }}
            >
              <Search size={14} />
              <span>Recherche rapide…</span>
              <kbd>⌘K</kbd>
            </button>

            {isBrandLocked && lockedBrand ? (
              <div
                className="bo-side-locked"
                style={{ borderColor: `${lockedBrand.color}66` }}
              >
                <Lock size={12} color={lockedBrand.color} />
                <span>Périmètre : {lockedBrand.name}</span>
              </div>
            ) : (
              <div className="bo-side-scope" role="group" aria-label="Filtre rapide univers">
                <button
                  type="button"
                  className={`bo-scope-chip${selectedBrandScope === 'all' ? ' active' : ''}`}
                  onClick={() => setSelectedBrandScope('all')}
                >
                  Groupe
                </button>
                {sortedBrands.map((brand) => (
                  <button
                    key={brand.id}
                    type="button"
                    className={`bo-scope-chip${selectedBrandScope === brand.id ? ' active' : ''}`}
                    onClick={() => setSelectedBrandScope(brand.id)}
                    title={brand.name}
                  >
                    <i style={{ background: brand.color }} />
                    {brand.shortName}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <nav className="bo-nav" aria-label="Modules back-office">
          {sections.map((section) => {
            const mods = allowedModules.filter((m) => MODULE_META[m]?.section === section);
            if (!mods.length) return null;
            return (
              <React.Fragment key={section}>
                {!collapsed && <div className="bo-nav-section">{section}</div>}
                {mods.map((m) => {
                  const meta = MODULE_META[m];
                  if (!meta) return null;
                  const badge = badges[m];
                  return (
                    <button
                      key={m}
                      type="button"
                      className={`bo-nav-btn ${activeModule === m ? 'active' : ''}`}
                      onClick={() => navigateTo(m)}
                      title={meta.label}
                      data-tooltip={meta.label}
                    >
                      <span className="bo-nav-ic">
                        {meta.icon}
                        {collapsed && badge && badge.count > 0 && (
                          <span
                            className={`bo-nav-collapsed-dot${badge.alert ? ' alert' : ''}`}
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      {!collapsed && <span className="bo-nav-label">{meta.label}</span>}
                      {!collapsed && badge && badge.count > 0 && (
                        <span className={`bo-nav-badge ${badge.alert ? 'alert' : ''}`}>
                          {badge.count > 99 ? '99+' : badge.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </React.Fragment>
            );
          })}
        </nav>

        <div className="bo-side-foot">
          {!collapsed && (
            <div className="bo-side-health">
              <div className="bo-side-health-top">
                <span className="bo-live-status">
                  <i className="bo-live-dot" aria-hidden="true" />
                  Base synchronisée
                </span>
                <small>{notifications.length} alerte(s)</small>
              </div>
              <div className="bo-side-health-val">{formatFcfa(analytics.totalRevenue)}</div>
            </div>
          )}

          <div className="bo-user-card" title={`${activeActorName} · ${roleDef.label}`}>
            <div className="bo-user-avatar-wrap">
              <div className="bo-user-avatar">
                {activeActorName
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')}
              </div>
              <span className="bo-user-online" aria-hidden="true" />
            </div>
            {!collapsed && (
              <div style={{ minWidth: 0, flex: 1 }}>
                <b>{activeActorName}</b>
                <small style={{ color: 'var(--gold2)' }}>
                  {roleDef.shortLabel}
                </small>
              </div>
            )}
          </div>
          <Link
            href="/"
            className="bo-nav-btn bo-store-link"
            title="Voir la boutique"
            data-tooltip="Voir la boutique"
          >
            <span className="bo-nav-ic">
              <ExternalLink size={15} />
            </span>
            {!collapsed && <span>Voir la boutique</span>}
          </Link>
          <button
            type="button"
            className="bo-nav-btn"
            title="Déconnexion"
            data-tooltip="Déconnexion"
            onClick={async () => {
              await logout();
              router.push('/connexion');
              router.refresh();
            }}
          >
            <span className="bo-nav-ic">
              <LogOut size={15} />
            </span>
            {!collapsed && <span>Déconnexion</span>}
          </button>
        </div>
      </aside>

      <div className="bo-main">
        <header className="bo-topbar">
          <div className="bo-topbar-left">
            <button
              type="button"
              className="bo-icon-btn bo-mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu"
            >
              <Menu size={18} />
            </button>
            <div className="bo-topbar-title">
              <nav className="bo-breadcrumb" aria-label="Fil d'Ariane">
                {branding.showName && branding.name && (
                  <>
                    <span>{branding.name}</span>
                    <span aria-hidden="true">/</span>
                  </>
                )}
                <span>{activeMeta.section}</span>
                <span aria-hidden="true">/</span>
                <span className="bo-breadcrumb-scope">
                  {brandScope === 'all'
                    ? `Groupe (${sortedBrands.length} univers)`
                    : getBrandOrFallback(brandScope, sortedBrands).name}
                </span>
              </nav>
              <h1>{activeMeta.label}</h1>
            </div>
          </div>

          <div className="bo-topbar-controls">
            <div className="bo-search-box">
              <Search size={15} color="#7A6F66" />
              <input
                ref={searchInputRef}
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Rechercher commande, produit, cliente…"
              />
              {globalSearch ? (
                <button type="button" onClick={() => setGlobalSearch('')} aria-label="Effacer">
                  <X size={14} />
                </button>
              ) : (
                <kbd className="bo-kbd">⌘K</kbd>
              )}
              {searchHits.length > 0 && (
                <div className="bo-search-results">
                  {searchHits.map((hit, idx) => (
                    <button
                      key={`${hit.module}-${hit.id}-${idx}`}
                      type="button"
                      className="bo-search-hit"
                      onClick={() => navigateTo(hit.module, hit.id)}
                    >
                      <div>
                        <b>{hit.label}</b>
                        <div className="muted" style={{ fontSize: 11.5 }}>
                          {hit.sub}
                        </div>
                      </div>
                      <span className="bo-pill">{hit.kind}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {isBrandLocked && lockedBrand ? (
              <span
                className="bo-scope-pill"
                style={{
                  borderColor: lockedBrand.color,
                  color: lockedBrand.color,
                }}
                title="Périmètre verrouillé selon votre rôle manager de marque"
              >
                <Lock size={13} />
                {lockedBrand.name}
              </span>
            ) : (
              <select
                className="bo-select"
                aria-label="Périmètre marque"
                value={selectedBrandScope}
                onChange={(e) => setSelectedBrandScope(e.target.value as BrandId | 'all')}
              >
                <option value="all">Toutes les marques ({sortedBrands.length})</option>
                {sortedBrands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}

            <select
              className="bo-select"
              aria-label="Rôle opérateur (RBAC)"
              value={activeRole}
              onChange={(e) => {
                const nextRole = e.target.value as AdminRole;
                setActiveRole(nextRole);
                notify(`Session basculée : ${ROLE_CONFIG[nextRole].label}`);
              }}
              style={{ borderColor: 'var(--gold)' }}
            >
              {(Object.keys(ROLE_CONFIG) as AdminRole[]).map((roleKey) => (
                <option key={roleKey} value={roleKey}>
                  Rôle · {ROLE_CONFIG[roleKey].shortLabel}
                </option>
              ))}
            </select>

            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="bo-icon-btn"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label={
                  notifications.length > 0
                    ? `Alertes opérationnelles (${notifications.length})`
                    : 'Alertes opérationnelles'
                }
              >
                <Bell size={17} />
                {notifications.length > 0 && (
                  <span key={notifications.length} className="bo-notif-dot is-active" aria-hidden="true">
                    {notifications.length > 99 ? '99+' : notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="bo-notif-pop">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="eyebrow">Centre d&apos;alertes</span>
                    <button type="button" onClick={() => setNotifOpen(false)}>
                      <X size={14} />
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="muted" style={{ fontSize: 13 }}>
                      Tout est à jour.
                    </p>
                  ) : (
                    notifications.map((n, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="bo-search-hit"
                        style={{ background: 'var(--ivory)' }}
                        onClick={() => {
                          setNotifOpen(false);
                          navigateTo(n.module, n.target);
                        }}
                      >
                        <div>
                          <b style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                            <AlertTriangle size={13} color="#B08D57" /> {n.title}
                          </b>
                          <small className="muted">{n.detail}</small>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {canAccessModule(activeRole, 'settings') && (
              <button
                type="button"
                className={`bo-icon-btn${activeModule === 'settings' ? ' is-active' : ''}`}
                onClick={() => setActiveModule('settings')}
                aria-label="Paramètres"
                title="Paramètres de la boutique"
              >
                <Settings size={16} />
              </button>
            )}

            <button
              type="button"
              className="bo-icon-btn"
              onClick={refreshDb}
              aria-label="Actualiser les données"
              title="Synchroniser avec la base"
            >
              <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
            </button>
          </div>
        </header>

        <div className="bo-content">
          {activeModule === 'overview' && <OverviewModule {...ctxProps} />}
          {activeModule === 'orders' && <OrdersModule {...ctxProps} />}
          {activeModule === 'brands' && <BrandsModule {...ctxProps} />}
          {activeModule === 'catalog' && <CatalogModule {...ctxProps} />}
          {activeModule === 'inventory' && <InventoryModule {...ctxProps} />}
          {activeModule === 'promotions' && <PromotionsModule {...ctxProps} />}
          {activeModule === 'customers' && <CustomersModule {...ctxProps} />}
          {activeModule === 'sav' && <SavModule {...ctxProps} />}
          {activeModule === 'content' && <ContentModule {...ctxProps} />}
          {activeModule === 'team' && (
            <TeamSecurityModule
              {...ctxProps}
              onSwitchRole={(role) => {
                setActiveRole(role);
                notify(`Simulation activée : ${ROLE_CONFIG[role].label}`);
              }}
            />
          )}
          {activeModule === 'settings' && <SettingsModule {...ctxProps} />}
        </div>
      </div>
    </div>
  );
}
