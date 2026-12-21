'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  Cloud,
  Download,
  Eye,
  EyeOff,
  Gift,
  HardDrive,
  Home,
  Image as ImageIcon,
  ImageOff,
  Palette,
  Percent,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import { useMarketplace } from '@/components/MarketplaceContext';
import { DEFAULT_STORE_SETTINGS, MAIN_BRAND } from '@/data/seed';
import { resolveBrandIdentity } from '@/lib/branding';
import { resolvePaymentMethods } from '@/lib/payments';
import { formatFcfa } from '@/lib/pricing';
import type { PaymentMethodConfig, StoreSettings } from '@/lib/types';
import type { AdminContextProps } from './AdminShell';
import { PaymentMethodsSection } from './PaymentMethodsSection';

type SettingsSectionId =
  | 'all'
  | 'identity'
  | 'payments'
  | 'shipping'
  | 'commercial'
  | 'governance'
  | 'system';
type UploadTarget = 'auto' | 'blob' | 'local';

interface HealthStatus {
  status: string;
  service: string;
  timestamp: string;
  blobConfigured: boolean;
  environment: string;
  counts: {
    products: number;
    categories: number;
    orders: number;
    looks: number;
  };
}

interface BrandingAsset {
  url: string;
  filename: string;
  size: number;
  provider: 'vercel-blob' | 'local';
  uploadedAt: string;
}

export function SettingsModule({
  db,
  adminFetch,
  refreshDb,
  notify,
}: AdminContextProps) {
  const { syncStoreSettings } = useMarketplace();
  const [form, setForm] = useState<StoreSettings>({
    ...DEFAULT_STORE_SETTINGS,
    ...db.storeSettings,
  });
  const [section, setSection] = useState<SettingsSectionId>('all');
  const [saving, setSaving] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  // Branding logo upload & library state
  const [logoAssets, setLogoAssets] = useState<BrandingAsset[]>([]);
  const [blobConfigured, setBlobConfigured] = useState(false);
  const [uploadTarget, setUploadTarget] = useState<UploadTarget>('auto');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [deletingAssetUrl, setDeletingAssetUrl] = useState<string | null>(null);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm({ ...DEFAULT_STORE_SETTINGS, ...db.storeSettings });
  }, [db.storeSettings]);

  const loadBrandingAssets = useCallback(async () => {
    try {
      const res = await fetch('/api/upload?folder=branding', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as {
          blobConfigured?: boolean;
          items?: BrandingAsset[];
        };
        setBlobConfigured(Boolean(data.blobConfigured));
        setLogoAssets(Array.isArray(data.items) ? data.items : []);
      }
    } catch {
      // ignore offline errors
    }
  }, []);

  const checkSystemHealth = useCallback(
    async (silent = false) => {
      setCheckingHealth(true);
      try {
        const res = await fetch('/api/health', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as HealthStatus;
          setHealth(data);
          if (!silent) notify('Diagnostic système actualisé.');
        }
      } finally {
        setCheckingHealth(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    void checkSystemHealth(true);
    void loadBrandingAssets();
  }, [checkSystemHealth, loadBrandingAssets]);

  const isDirty = useMemo(() => {
    const baseline = { ...DEFAULT_STORE_SETTINGS, ...db.storeSettings };
    return JSON.stringify(form) !== JSON.stringify(baseline);
  }, [form, db.storeSettings]);

  const previewBrand = useMemo(() => resolveBrandIdentity(form), [form]);

  const persistSettings = useCallback(
    async (nextForm: StoreSettings, successMessage: string) => {
      setSaving(true);
      try {
        const res = await adminFetch('/api/settings', {
          method: 'PUT',
          body: JSON.stringify(nextForm),
        });
        if (res.ok) {
          const data = (await res.json().catch(() => ({}))) as { settings?: StoreSettings };
          const saved = data.settings ? { ...DEFAULT_STORE_SETTINGS, ...data.settings } : nextForm;
          setForm(saved);
          syncStoreSettings(saved);
          await refreshDb();
          notify(successMessage);
          return true;
        }
        notify('Impossible d’enregistrer les paramètres.');
        return false;
      } finally {
        setSaving(false);
      }
    },
    [adminFetch, notify, refreshDb, syncStoreSettings]
  );

  async function handleSave(e?: React.FormEvent) {
    if (e) e.preventDefault();
    await persistSettings(form, 'Paramètres enregistrés et synchronisés avec la boutique.');
  }

  function buildNextStoreName(nextBrandName: string, nextBrandSubtitle: string, current: StoreSettings): string {
    const prevCombined = [current.brandName.trim(), current.brandSubtitle.trim()]
      .filter(Boolean)
      .join(' — ');
    const nextCombined = [nextBrandName.trim(), nextBrandSubtitle.trim()]
      .filter(Boolean)
      .join(' — ');
    if (!current.storeName.trim() || current.storeName.trim() === prevCombined) {
      return nextCombined;
    }
    return current.storeName;
  }

  async function handleDeleteBrandName() {
    const nextBrandName = '';
    const nextShowName = Boolean(form.brandSubtitle.trim()) && form.showBrandName;
    const nextForm: StoreSettings = {
      ...form,
      brandName: nextBrandName,
      showBrandName: nextShowName,
      storeName: buildNextStoreName(nextBrandName, form.brandSubtitle, form),
    };
    setForm(nextForm);
    await persistSettings(
      nextForm,
      'Nom principal supprimé sur la boutique et le back-office.'
    );
  }

  async function handleDeleteBrandSubtitle() {
    const nextSubtitle = '';
    const nextShowName = Boolean(form.brandName.trim()) && form.showBrandName;
    const nextForm: StoreSettings = {
      ...form,
      brandSubtitle: nextSubtitle,
      showBrandName: nextShowName,
      storeName: buildNextStoreName(form.brandName, nextSubtitle, form),
    };
    setForm(nextForm);
    await persistSettings(nextForm, 'Sous-titre de marque supprimé.');
  }

  async function handleDeleteAllBrandText() {
    const nextForm: StoreSettings = {
      ...form,
      brandName: '',
      brandSubtitle: '',
      showBrandName: false,
      storeName: '',
    };
    setForm(nextForm);
    await persistSettings(
      nextForm,
      'Nom et sous-titre supprimés. La boutique affiche uniquement le logo.'
    );
  }

  async function handleDeleteLogo() {
    const nextForm: StoreSettings = {
      ...form,
      brandLogo: '',
      showBrandLogo: false,
    };
    setForm(nextForm);
    await persistSettings(
      nextForm,
      'Logo supprimé sur toute la boutique et le back-office.'
    );
  }

  async function handleRestoreDefaultBranding() {
    const nextForm: StoreSettings = {
      ...form,
      brandName: MAIN_BRAND.name,
      brandSubtitle: MAIN_BRAND.subtitle,
      brandLogo: MAIN_BRAND.logo,
      showBrandName: true,
      showBrandLogo: true,
      storeName: MAIN_BRAND.fullName,
    };
    setForm(nextForm);
    await persistSettings(
      nextForm,
      `Identité d’origine « ${MAIN_BRAND.fullName} » et logo restaurés.`
    );
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'branding');
      fd.append('target', uploadTarget);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as {
        asset?: BrandingAsset;
        error?: string;
      };
      if (!res.ok || !data.asset) {
        notify(data.error || 'Échec du téléversement du logo.');
        return;
      }

      const nextForm: StoreSettings = {
        ...form,
        brandLogo: data.asset.url,
        showBrandLogo: true,
      };
      setForm(nextForm);
      await loadBrandingAssets();
      await persistSettings(
        nextForm,
        `Nouveau logo téléversé (${data.asset.provider === 'vercel-blob' ? 'Vercel Blob' : 'Local'}) et appliqué.`
      );
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleSelectLogo(url: string) {
    const nextForm: StoreSettings = {
      ...form,
      brandLogo: url,
      showBrandLogo: true,
    };
    setForm(nextForm);
    await persistSettings(nextForm, 'Logo sélectionné et appliqué immédiatement.');
  }

  async function handleRemoveUploadedLogoFile(url: string) {
    setDeletingAssetUrl(url);
    try {
      const res = await fetch(`/api/upload?url=${encodeURIComponent(url)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await loadBrandingAssets();
        if (form.brandLogo === url) {
          const nextForm: StoreSettings = {
            ...form,
            brandLogo: '',
            showBrandLogo: false,
          };
          setForm(nextForm);
          await persistSettings(nextForm, 'Fichier logo supprimé définitivement et retiré du site.');
        } else {
          notify('Fichier logo supprimé du stockage.');
        }
      } else {
        notify('Impossible de supprimer ce fichier logo.');
      }
    } finally {
      setDeletingAssetUrl(null);
    }
  }

  function handleResetDefaults() {
    if (!window.confirm('Rétablir tous les paramètres aux valeurs par défaut de la Maison ?')) {
      return;
    }
    setForm({ ...DEFAULT_STORE_SETTINGS });
    notify('Valeurs par défaut chargées. Cliquez sur Enregistrer pour appliquer.');
  }

  function handleExportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      service: 'rak-group-marketplace',
      storeSettings: form,
      counts: {
        products: db.products.length,
        categories: db.categories.length,
        orders: db.orders.length,
        customers: db.customers.length,
        promotions: db.promotions.length,
        looks: db.looks.length,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rak-group-settings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Configuration exportée au format JSON.');
  }

  const showSection = (id: Exclude<SettingsSectionId, 'all'>) =>
    section === 'all' || section === id;

  return (
    <form className="bo-settings-shell" onSubmit={handleSave}>
      {/* Sticky Summary / Action Bar */}
      <div className="bo-card bo-settings-header-card">
        <div className="bo-card-head" style={{ marginBottom: 14 }}>
          <div>
            <div className="eyebrow">Administration centrale</div>
            <h3>
              <Settings size={19} style={{ verticalAlign: 'middle', marginRight: 7 }} />
              Paramètres de la boutique
            </h3>
            <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
              Modifiez ou supprimez le nom de marque, le logo, les tarifs de livraison FCFA, la
              remise Look complet et la gouvernance.
            </p>
          </div>
          <div className="bo-settings-actions">
            {isDirty && (
              <span className="bo-pill warn">Modifications non enregistrées</span>
            )}
            <button
              type="button"
              className="bo-btn bo-btn-sm"
              onClick={handleResetDefaults}
            >
              <RotateCcw size={14} /> Par défaut
            </button>
            <button
              type="submit"
              className="bo-btn bo-btn-primary"
              disabled={saving}
            >
              {saving ? <RefreshCw size={15} className="spin" /> : <Save size={15} />}
              {saving ? 'Enregistrement…' : 'Enregistrer les paramètres'}
            </button>
          </div>
        </div>

        <div className="bo-settings-tabs" role="tablist" aria-label="Catégories de paramètres">
          {(
            [
              ['all', 'Vue complète'],
              ['identity', 'Marque, Logo & Contact'],
              ['payments', 'Moyens de paiement'],
              ['shipping', 'Livraison & Tarifs'],
              ['commercial', 'Look & Fidélité'],
              ['governance', 'Stocks & Vitrine'],
              ['system', 'Stockage & Santé'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={section === id}
              className={`bo-subtab${section === id ? ' active' : ''}`}
              onClick={() => setSection(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {form.maintenanceMode && (
        <div className="bo-security-note" style={{ marginTop: 0, background: '#fde8e6', color: '#b3261e' }}>
          <AlertTriangle size={16} />
          <span>
            <b>Mode maintenance activé :</b> n&apos;oubliez pas de le désactiver dès la fin de votre
            intervention.
          </span>
        </div>
      )}

      <div className="bo-settings-grid">
        {/* 0. Gestionnaire Identité Visuelle : Nom [Rak'ne] & Logo */}
        {showSection('identity') && (
          <section className="bo-card bo-settings-full">
            <div className="bo-card-head">
              <div>
                <div className="eyebrow">Identité visuelle en direct</div>
                <h3>
                  <Palette size={17} style={{ verticalAlign: 'middle', marginRight: 7 }} />
                  Marque principale ({form.brandName || 'Aucun nom'}) &amp; Logo
                </h3>
                <p className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>
                  Modifiez, masquez ou supprimez le nom principal, le sous-titre et le logo dans
                  l&apos;en-tête, le pied de page, la connexion et le back-office.
                </p>
              </div>
              <div className="bo-settings-actions">
                <button
                  type="button"
                  className="bo-btn bo-btn-sm"
                  onClick={() => void handleRestoreDefaultBranding()}
                  disabled={saving}
                >
                  <RotateCcw size={13} /> Restaurer Rak&apos;ne &amp; logo
                </button>
                <button
                  type="submit"
                  className="bo-btn bo-btn-sm bo-btn-primary"
                  disabled={saving}
                >
                  <Save size={13} /> Appliquer l&apos;identité
                </button>
              </div>
            </div>

            {/* Live Header & Footer Preview */}
            <div className="bo-brand-preview-grid">
              <div className="bo-brand-preview-card is-light">
                <small>Aperçu en-tête boutique (fond clair)</small>
                <div className="bo-brand-preview-lockup">
                  {previewBrand.showLogo && (
                    <span className="bo-brand-preview-logo">
                      <img src={previewBrand.logo} alt={previewBrand.fullName || 'Logo'} />
                    </span>
                  )}
                  {previewBrand.showName && (
                    <div className="bo-brand-preview-text">
                      {previewBrand.name && <b>{previewBrand.name}</b>}
                      {previewBrand.subtitle && <span>{previewBrand.subtitle}</span>}
                    </div>
                  )}
                  {!previewBrand.showLogo && !previewBrand.showName && (
                    <span className="bo-brand-empty-chip">
                      <Home size={14} /> Nom &amp; logo supprimés (icône Accueil seule)
                    </span>
                  )}
                </div>
              </div>

              <div className="bo-brand-preview-card is-dark">
                <small>Aperçu pied de page &amp; back-office (fond sombre)</small>
                <div className="bo-brand-preview-lockup">
                  {previewBrand.showLogo && (
                    <span className="bo-brand-preview-logo">
                      <img src={previewBrand.logo} alt={previewBrand.fullName || 'Logo'} />
                    </span>
                  )}
                  {previewBrand.showName && (
                    <div className="bo-brand-preview-text">
                      {previewBrand.name && <b>{previewBrand.name}</b>}
                      {previewBrand.subtitle && <span>{previewBrand.subtitle}</span>}
                    </div>
                  )}
                  {!previewBrand.showLogo && !previewBrand.showName && (
                    <span className="bo-brand-empty-chip is-dark">
                      <Home size={14} /> Identité masquée / supprimée
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="bo-brand-editor-grid">
              {/* Column 1 : Brand Name & Subtitle */}
              <div className="bo-brand-pane">
                <div className="bo-brand-pane-title">
                  <b>Nom de la marque &amp; sous-titre</b>
                  <span className={`bo-pill ${previewBrand.showName ? 'ok' : 'warn'}`}>
                    {previewBrand.showName ? (
                      <>
                        <Eye size={11} /> Visible
                      </>
                    ) : (
                      <>
                        <EyeOff size={11} /> Supprimé / Masqué
                      </>
                    )}
                  </span>
                </div>

                <div className="bo-field">
                  <label htmlFor="bo-brand-name-input">Nom principal (actuellement Rak&apos;ne par défaut)</label>
                  <div className="bo-input-action-row">
                    <input
                      id="bo-brand-name-input"
                      value={form.brandName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          brandName: val,
                          showBrandName: val.trim() ? true : prev.showBrandName,
                          storeName: buildNextStoreName(val, prev.brandSubtitle, prev),
                        }));
                      }}
                      placeholder="Ex. Rak'ne (laisser vide pour supprimer)"
                    />
                    <button
                      type="button"
                      className="bo-btn bo-btn-sm bo-btn-danger"
                      onClick={() => void handleDeleteBrandName()}
                      disabled={saving || !form.brandName}
                      title="Supprimer le nom principal"
                    >
                      <Trash2 size={13} /> Supprimer
                    </button>
                  </div>
                </div>

                <div className="bo-field">
                  <label htmlFor="bo-brand-subtitle-input">Sous-titre (ex. Belle Allure)</label>
                  <div className="bo-input-action-row">
                    <input
                      id="bo-brand-subtitle-input"
                      value={form.brandSubtitle}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          brandSubtitle: val,
                          showBrandName: val.trim() ? true : prev.showBrandName,
                          storeName: buildNextStoreName(prev.brandName, val, prev),
                        }));
                      }}
                      placeholder="Ex. Belle Allure (facultatif)"
                    />
                    <button
                      type="button"
                      className="bo-btn bo-btn-sm bo-btn-danger"
                      onClick={() => void handleDeleteBrandSubtitle()}
                      disabled={saving || !form.brandSubtitle}
                      title="Supprimer le sous-titre"
                    >
                      <Trash2 size={13} /> Supprimer
                    </button>
                  </div>
                </div>

                <label className="bo-toggle-row" style={{ marginTop: 4 }}>
                  <div>
                    <b>Afficher le texte de la marque</b>
                    <small className="muted">
                      Désactivez pour afficher uniquement le logo sans texte à côté
                    </small>
                  </div>
                  <span className="bo-toggle-switch">
                    <input
                      type="checkbox"
                      checked={form.showBrandName}
                      onChange={(e) =>
                        setForm({ ...form, showBrandName: e.target.checked })
                      }
                    />
                    <span className="bo-toggle-slider" />
                  </span>
                </label>

                <div className="bo-brand-btn-row">
                  <button
                    type="button"
                    className="bo-btn bo-btn-sm bo-btn-danger"
                    onClick={() => void handleDeleteAllBrandText()}
                    disabled={saving || (!form.brandName && !form.brandSubtitle && !form.showBrandName)}
                  >
                    <Trash2 size={13} /> Supprimer nom &amp; sous-titre
                  </button>
                </div>
              </div>

              {/* Column 2 : Logo Manager */}
              <div className="bo-brand-pane">
                <div className="bo-brand-pane-title">
                  <b>Logo officiel</b>
                  <span className={`bo-pill ${previewBrand.showLogo ? 'ok' : 'warn'}`}>
                    {previewBrand.showLogo ? (
                      <>
                        <ImageIcon size={11} /> Actif
                      </>
                    ) : (
                      <>
                        <ImageOff size={11} /> Supprimé / Masqué
                      </>
                    )}
                  </span>
                </div>

                <div className="bo-logo-stage">
                  <div className="bo-logo-stage-thumb">
                    {form.brandLogo ? (
                      <img src={form.brandLogo} alt="Aperçu du logo" />
                    ) : (
                      <div className="bo-logo-stage-empty">
                        <ImageOff size={22} />
                        <span>Aucun logo</span>
                      </div>
                    )}
                  </div>

                  <div className="bo-logo-stage-actions">
                    <input
                      ref={logoFileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                      style={{ display: 'none' }}
                      onChange={(e) => void handleLogoUpload(e)}
                    />
                    <div className="bo-brand-btn-row">
                      <button
                        type="button"
                        className="bo-btn bo-btn-sm bo-btn-primary"
                        onClick={() => logoFileInputRef.current?.click()}
                        disabled={uploadingLogo || saving}
                      >
                        {uploadingLogo ? (
                          <RefreshCw size={13} className="spin" />
                        ) : (
                          <Upload size={13} />
                        )}
                        {uploadingLogo ? 'Téléversement…' : 'Changer / Importer un logo'}
                      </button>
                      <button
                        type="button"
                        className="bo-btn bo-btn-sm bo-btn-danger"
                        onClick={() => void handleDeleteLogo()}
                        disabled={saving || (!form.brandLogo && !form.showBrandLogo)}
                      >
                        <Trash2 size={13} /> Supprimer le logo
                      </button>
                    </div>

                    <div className="bo-brand-storage-row">
                      <select
                        aria-label="Destination de stockage du logo"
                        value={uploadTarget}
                        onChange={(e) => setUploadTarget(e.target.value as UploadTarget)}
                      >
                        <option value="auto">
                          Stockage Auto ({blobConfigured ? 'Vercel Blob' : 'Local'})
                        </option>
                        <option value="local">Stockage Local (/uploads/branding)</option>
                        <option value="blob" disabled={!blobConfigured}>
                          Vercel Blob CDN {blobConfigured ? '(Connecté)' : '(Non configuré)'}
                        </option>
                      </select>
                      <small className="muted">PNG, JPG, WEBP, AVIF · max 5 Mo</small>
                    </div>
                  </div>
                </div>

                <div className="bo-field">
                  <label htmlFor="bo-brand-logo-url">URL ou chemin du logo</label>
                  <input
                    id="bo-brand-logo-url"
                    value={form.brandLogo}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        brandLogo: val,
                        showBrandLogo: val.trim() ? true : prev.showBrandLogo,
                      }));
                    }}
                    placeholder="/images/logos/rakne-belle-allure.jpg ou https://..."
                  />
                </div>

                <label className="bo-toggle-row">
                  <div>
                    <b>Afficher le logo sur le site</b>
                    <small className="muted">
                      Active ou masque le logo sans perdre son fichier
                    </small>
                  </div>
                  <span className="bo-toggle-switch">
                    <input
                      type="checkbox"
                      checked={form.showBrandLogo}
                      onChange={(e) =>
                        setForm({ ...form, showBrandLogo: e.target.checked })
                      }
                    />
                    <span className="bo-toggle-slider" />
                  </span>
                </label>

                {/* Quick Logo Picker Library */}
                <div className="bo-logo-library">
                  <small className="muted">Logos disponibles (cliquer pour appliquer)</small>
                  <div className="bo-logo-library-grid">
                    <button
                      type="button"
                      className={`bo-logo-chip${form.brandLogo === MAIN_BRAND.logo && form.showBrandLogo ? ' is-selected' : ''}`}
                      onClick={() => void handleSelectLogo(MAIN_BRAND.logo)}
                      title="Logo officiel Rak'ne — Belle Allure"
                    >
                      <img src={MAIN_BRAND.logo} alt={MAIN_BRAND.fullName} />
                      <span>Origine</span>
                    </button>

                    {logoAssets.map((asset) => {
                      const selected = form.brandLogo === asset.url && form.showBrandLogo;
                      return (
                        <div
                          key={asset.url}
                          className={`bo-logo-chip-wrap${selected ? ' is-selected' : ''}`}
                        >
                          <button
                            type="button"
                            className={`bo-logo-chip${selected ? ' is-selected' : ''}`}
                            onClick={() => void handleSelectLogo(asset.url)}
                            title={asset.filename}
                          >
                            <img src={asset.url} alt={asset.filename} />
                            <span>{asset.provider === 'vercel-blob' ? 'Blob' : 'Local'}</span>
                          </button>
                          <button
                            type="button"
                            className="bo-logo-chip-del"
                            aria-label={`Supprimer définitivement ${asset.filename}`}
                            title="Supprimer ce fichier du stockage"
                            disabled={deletingAssetUrl === asset.url}
                            onClick={() => void handleRemoveUploadedLogoFile(asset.url)}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 1. Identité & Conciergerie */}
        {showSection('identity') && (
          <section className="bo-card">
            <div className="bo-card-head">
              <div>
                <div className="eyebrow">Identité &amp; Conciergerie</div>
                <h3>
                  <Store size={17} style={{ verticalAlign: 'middle', marginRight: 7 }} />
                  Coordonnées &amp; bandeau boutique
                </h3>
              </div>
            </div>

            <div className="bo-form-grid">
              <div className="bo-field full">
                <label>Nom officiel de la boutique (métadonnées / factures)</label>
                <input
                  value={form.storeName}
                  onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                  placeholder="Ex. Rak'ne — Belle Allure"
                />
              </div>
              <div className="bo-field">
                <label>Email conciergerie</label>
                <input
                  type="email"
                  required
                  value={form.contactEmail}
                  onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>Téléphone boutique</label>
                <input
                  value={form.contactPhone}
                  onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>WhatsApp Conciergerie</label>
                <input
                  value={form.whatsappNumber}
                  onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>Horaires du service client</label>
                <input
                  value={form.supportHours}
                  onChange={(e) => setForm({ ...form, supportHours: e.target.value })}
                />
              </div>
              <div className="bo-field full">
                <label>Bandeau d&apos;annonce global</label>
                <input
                  value={form.announcementBar}
                  onChange={(e) => setForm({ ...form, announcementBar: e.target.value })}
                  placeholder="Ex. Livraison offerte dès 40 000 FCFA…"
                />
              </div>
            </div>

            <div className="bo-announce-preview">
              <small>Aperçu en-tête vitrine</small>
              <div>{form.announcementBar || 'Aucun message défini'}</div>
            </div>
          </section>
        )}

        {/* 1B. Gestionnaire Moyens de Paiement */}
        {showSection('payments') && (
          <>
            <PaymentMethodsSection
              methods={resolvePaymentMethods(form)}
              saving={saving}
              notify={notify}
              onUpdateMethods={async (nextMethods: PaymentMethodConfig[], msg: string) => {
                const codEntry = nextMethods.find((m) => m.id === 'cash-delivery');
                const nextForm: StoreSettings = {
                  ...form,
                  paymentMethods: nextMethods,
                  codEnabled: codEntry ? codEntry.active : form.codEnabled ?? true,
                };
                setForm(nextForm);
                return persistSettings(nextForm, msg);
              }}
            />

            <section className="bo-card bo-settings-full">
              <div className="bo-card-head">
                <div>
                  <div className="eyebrow">Contre-remboursement (COD)</div>
                  <h3>
                    <Truck size={17} style={{ verticalAlign: 'middle', marginRight: 7 }} />
                    Paramètres du paiement à la livraison
                  </h3>
                  <p className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>
                    Permettez aux clientes de régler en espèces, Mobile Money ou TPE mobile à la
                    réception de leur colis.
                  </p>
                </div>
              </div>

              <div className="bo-form-grid">
                <div className="bo-field full">
                  <label className="bo-toggle-row">
                    <div>
                      <b>Activer le paiement à la livraison sur la boutique</b>
                      <small className="muted">
                        Affiche l&apos;option Paiement à la livraison dans le tunnel de commande et les badges
                      </small>
                    </div>
                    <span className="bo-toggle-switch">
                      <input
                        type="checkbox"
                        checked={form.codEnabled !== false}
                        onChange={(e) => {
                          const enabled = e.target.checked;
                          const currentMethods = resolvePaymentMethods(form);
                          const hasCodBadge = currentMethods.some((m) => m.id === 'cash-delivery');
                          const updatedMethods = hasCodBadge
                            ? currentMethods.map((m) =>
                                m.id === 'cash-delivery' ? { ...m, active: enabled } : m
                              )
                            : enabled
                              ? [
                                  ...currentMethods,
                                  {
                                    id: 'cash-delivery',
                                    name: 'Paiement à la livraison',
                                    description: 'Espèces, Mobile Money ou TPE à la réception du colis',
                                    category: 'cash' as const,
                                    icon: 'cash' as const,
                                    accentColor: '#2F6B5E',
                                    active: true,
                                  },
                                ]
                              : currentMethods;
                          setForm({
                            ...form,
                            codEnabled: enabled,
                            paymentMethods: updatedMethods,
                          });
                        }}
                      />
                      <span className="bo-toggle-slider" />
                    </span>
                  </label>
                </div>

                <div className="bo-field">
                  <label>Frais de paiement à la livraison (FCFA)</label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={form.codFee ?? 0}
                    onChange={(e) =>
                      setForm({ ...form, codFee: Math.max(0, Number(e.target.value)) })
                    }
                  />
                  <small className="muted" style={{ fontSize: 11.5 }}>
                    {(form.codFee ?? 0) === 0
                      ? 'Actuellement offert (0 FCFA) — toujours gratuit en retrait boutique.'
                      : `+${formatFcfa(form.codFee ?? 0)} appliqués en livraison (offert en retrait boutique).`}
                  </small>
                </div>

                <div className="bo-field">
                  <label>Plafond maximum autorisé à la livraison (FCFA)</label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={form.codMaxAmount ?? 0}
                    onChange={(e) =>
                      setForm({ ...form, codMaxAmount: Math.max(0, Number(e.target.value)) })
                    }
                  />
                  <small className="muted" style={{ fontSize: 11.5 }}>
                    {(form.codMaxAmount ?? 0) === 0
                      ? '0 = Aucun plafond sur les commandes à la livraison.'
                      : `Au-delà de ${formatFcfa(form.codMaxAmount ?? 0)}, un paiement en ligne sera demandé.`}
                  </small>
                </div>
              </div>
            </section>
          </>
        )}

        {/* 2. Livraison & Tarifs FCFA */}
        {showSection('shipping') && (
          <section className="bo-card">
            <div className="bo-card-head">
              <div>
                <div className="eyebrow">Logistique &amp; Tarification</div>
                <h3>
                  <Truck size={17} style={{ verticalAlign: 'middle', marginRight: 7 }} />
                  Livraison &amp; options FCFA
                </h3>
              </div>
            </div>

            <div className="bo-form-grid">
              <div className="bo-field full">
                <label>Seuil de livraison offerte (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={form.freeShippingThreshold}
                  onChange={(e) =>
                    setForm({ ...form, freeShippingThreshold: Number(e.target.value) })
                  }
                />
                <small className="muted" style={{ fontSize: 11.5 }}>
                  Actuellement offerte à partir de {formatFcfa(form.freeShippingThreshold)}.
                </small>
              </div>
              <div className="bo-field">
                <label>Livraison Standard (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={form.standardShippingFee}
                  onChange={(e) =>
                    setForm({ ...form, standardShippingFee: Number(e.target.value) })
                  }
                />
              </div>
              <div className="bo-field">
                <label>Livraison Express 24 h (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={form.expressShippingFee}
                  onChange={(e) =>
                    setForm({ ...form, expressShippingFee: Number(e.target.value) })
                  }
                />
              </div>
              <div className="bo-field">
                <label>Point Relais (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={form.relayShippingFee}
                  onChange={(e) =>
                    setForm({ ...form, relayShippingFee: Number(e.target.value) })
                  }
                />
              </div>
              <div className="bo-field">
                <label>Écrin cadeau &amp; carte (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={form.giftWrapFee}
                  onChange={(e) => setForm({ ...form, giftWrapFee: Number(e.target.value) })}
                />
                <small className="muted" style={{ fontSize: 11.5 }}>
                  {form.giftWrapFee === 0 ? 'Écrin offert à toutes les commandes' : formatFcfa(form.giftWrapFee)}
                </small>
              </div>
            </div>
          </section>
        )}

        {/* 3. Règles Look Complet & Fidélité */}
        {showSection('commercial') && (
          <section className="bo-card">
            <div className="bo-card-head">
              <div>
                <div className="eyebrow">Avantages multi-marques</div>
                <h3>
                  <Percent size={17} style={{ verticalAlign: 'middle', marginRight: 7 }} />
                  Remise Look complet &amp; Fidélité
                </h3>
              </div>
            </div>

            <div className="bo-form-grid">
              <div className="bo-field">
                <label>Taux de remise Look complet (%)</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={Math.round(form.lookDiscountRate * 100)}
                  onChange={(e) =>
                    setForm({ ...form, lookDiscountRate: Number(e.target.value) / 100 })
                  }
                />
              </div>
              <div className="bo-field">
                <label>Barème fidélité (FCFA = 1 point)</label>
                <input
                  type="number"
                  min={10}
                  step={10}
                  value={form.loyaltyFcfaPerPoint}
                  onChange={(e) =>
                    setForm({ ...form, loyaltyFcfaPerPoint: Number(e.target.value) })
                  }
                />
                <small className="muted" style={{ fontSize: 11.5 }}>
                  1 000 FCFA dépensés = {Math.round(1000 / Math.max(10, form.loyaltyFcfaPerPoint))} pts
                </small>
              </div>
            </div>

            <div className="bo-toggle-list">
              <label className="bo-toggle-row">
                <div>
                  <b>Activer la remise Look complet</b>
                  <small className="muted">
                    Appliquée automatiquement dès que les 3 univers sont réunis au panier
                  </small>
                </div>
                <span className="bo-toggle-switch">
                  <input
                    type="checkbox"
                    checked={form.lookDiscountEnabled}
                    onChange={(e) =>
                      setForm({ ...form, lookDiscountEnabled: e.target.checked })
                    }
                  />
                  <span className="bo-toggle-slider" />
                </span>
              </label>

              <label className="bo-toggle-row">
                <div>
                  <b>Cumul avec les codes promo en %</b>
                  <small className="muted">
                    Autoriser l&apos;addition d&apos;un code en pourcentage avec la remise Look
                  </small>
                </div>
                <span className="bo-toggle-switch">
                  <input
                    type="checkbox"
                    checked={form.lookStackableWithPercentPromo}
                    onChange={(e) =>
                      setForm({ ...form, lookStackableWithPercentPromo: e.target.checked })
                    }
                  />
                  <span className="bo-toggle-slider" />
                </span>
              </label>
            </div>
          </section>
        )}

        {/* 4. Stocks, Séries limitées & Vitrine */}
        {showSection('governance') && (
          <section className="bo-card">
            <div className="bo-card-head">
              <div>
                <div className="eyebrow">Gouvernance &amp; Contrôles</div>
                <h3>
                  <ShieldCheck size={17} style={{ verticalAlign: 'middle', marginRight: 7 }} />
                  Stocks, Séries limitées &amp; Vitrine
                </h3>
              </div>
            </div>

            <div className="bo-form-grid">
              <div className="bo-field">
                <label>Max paires / cliente (série limitée)</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={form.limitedMaxQtyPerCustomer}
                  onChange={(e) =>
                    setForm({ ...form, limitedMaxQtyPerCustomer: Number(e.target.value) })
                  }
                />
              </div>
              <div className="bo-field">
                <label>Seuil d&apos;alerte stock faible</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={form.defaultLowStockThreshold}
                  onChange={(e) =>
                    setForm({ ...form, defaultLowStockThreshold: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div className="bo-toggle-list">
              <label className="bo-toggle-row">
                <div>
                  <b>Autoriser la commande invité</b>
                  <small className="muted">
                    Permettre le paiement sans création de compte préalable
                  </small>
                </div>
                <span className="bo-toggle-switch">
                  <input
                    type="checkbox"
                    checked={form.allowGuestCheckout}
                    onChange={(e) =>
                      setForm({ ...form, allowGuestCheckout: e.target.checked })
                    }
                  />
                  <span className="bo-toggle-slider" />
                </span>
              </label>

              <label className="bo-toggle-row">
                <div>
                  <b>Approbation auto des avis vérifiés</b>
                  <small className="muted">
                    Publier directement les avis issus d&apos;une commande livrée
                  </small>
                </div>
                <span className="bo-toggle-switch">
                  <input
                    type="checkbox"
                    checked={form.autoApproveReviews}
                    onChange={(e) =>
                      setForm({ ...form, autoApproveReviews: e.target.checked })
                    }
                  />
                  <span className="bo-toggle-slider" />
                </span>
              </label>

              <label className="bo-toggle-row">
                <div>
                  <b>Mode maintenance vitrine</b>
                  <small className="muted">
                    Signale une opération technique en cours sur l&apos;environnement
                  </small>
                </div>
                <span className="bo-toggle-switch">
                  <input
                    type="checkbox"
                    checked={form.maintenanceMode}
                    onChange={(e) =>
                      setForm({ ...form, maintenanceMode: e.target.checked })
                    }
                  />
                  <span className="bo-toggle-slider" />
                </span>
              </label>
            </div>
          </section>
        )}

        {/* 5. Stockage Médias & Santé Système */}
        {showSection('system') && (
          <section className="bo-card bo-settings-full">
            <div className="bo-card-head">
              <div>
                <div className="eyebrow">Infrastructure &amp; Médias</div>
                <h3>
                  <Activity size={17} style={{ verticalAlign: 'middle', marginRight: 7 }} />
                  Stockage Vercel Blob, Santé API &amp; Sauvegarde
                </h3>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="bo-btn bo-btn-sm"
                  onClick={() => void checkSystemHealth(false)}
                  disabled={checkingHealth}
                >
                  <RefreshCw size={13} className={checkingHealth ? 'spin' : ''} /> Vérifier la santé
                </button>
                <button
                  type="button"
                  className="bo-btn bo-btn-sm"
                  onClick={handleExportJson}
                >
                  <Download size={13} /> Exporter la config (JSON)
                </button>
              </div>
            </div>

            <div className="bo-health-grid">
              <div className="bo-health-tile">
                <div className="bo-health-tile-head">
                  <span>Statut API</span>
                  <span className={`bo-pill ${health?.status === 'ok' ? 'ok' : 'warn'}`}>
                    <Check size={12} /> {health?.status === 'ok' ? 'Opérationnel' : 'Vérification…'}
                  </span>
                </div>
                <b>{health?.environment === 'vercel' ? 'Cloud Vercel' : 'Serveur Local'}</b>
                <small className="muted">
                  Dernier contrôle :{' '}
                  {health ? new Date(health.timestamp).toLocaleTimeString('fr-FR') : '—'}
                </small>
              </div>

              <div className="bo-health-tile">
                <div className="bo-health-tile-head">
                  <span>Stockage images &amp; logos</span>
                  {health?.blobConfigured ? (
                    <span className="bo-pill ok">
                      <Cloud size={12} /> Vercel Blob
                    </span>
                  ) : (
                    <span className="bo-pill info">
                      <HardDrive size={12} /> Local
                    </span>
                  )}
                </div>
                <b>{health?.blobConfigured ? 'Blob CDN actif' : 'Dossier local /uploads'}</b>
                <small className="muted">
                  {health?.blobConfigured
                    ? 'BLOB_READ_WRITE_TOKEN détecté et actif'
                    : 'Ajoutez BLOB_READ_WRITE_TOKEN pour basculer sur Vercel Blob'}
                </small>
              </div>

              <div className="bo-health-tile">
                <div className="bo-health-tile-head">
                  <span>Base de données</span>
                  <span className="bo-pill ok">
                    <Gift size={12} /> Synchronisée
                  </span>
                </div>
                <b>
                  {db.products.length} produits · {db.categories.length} catégories
                </b>
                <small className="muted">
                  {db.orders.length} commandes · {db.customers.length} clientes · {db.authUsers.length}{' '}
                  comptes auth
                </small>
              </div>
            </div>
          </section>
        )}
      </div>
    </form>
  );
}
