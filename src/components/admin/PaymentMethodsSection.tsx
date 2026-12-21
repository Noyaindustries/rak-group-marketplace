'use client';

import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CreditCard,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  PaymentMethodIcon,
  PaymentSecurityBadges,
} from '@/components/PaymentSecurityBadges';
import {
  DEFAULT_PAYMENT_METHODS,
  PAYMENT_METHOD_PRESETS,
  slugifyPaymentId,
} from '@/lib/payments';
import type {
  PaymentIconKey,
  PaymentMethodCategory,
  PaymentMethodConfig,
} from '@/lib/types';

const CATEGORY_LABELS: Record<PaymentMethodCategory, string> = {
  card: 'Carte bancaire',
  momo: 'Mobile Money',
  wallet: 'Portefeuille / Passerelle',
  installment: 'Paiement fractionné',
  cash: 'À la livraison',
  bank: 'Virement bancaire',
};

const ICON_CHOICES: Array<{ key: PaymentIconKey; label: string }> = [
  { key: 'visa', label: 'Visa' },
  { key: 'mastercard', label: 'Mastercard' },
  { key: 'apple-pay', label: 'Apple Pay' },
  { key: 'google-pay', label: 'Google Pay' },
  { key: 'wave', label: 'Wave' },
  { key: 'orange-money', label: 'Orange Money' },
  { key: 'mtn-momo', label: 'MTN MoMo' },
  { key: 'moov-money', label: 'Moov Money' },
  { key: 'djamo', label: 'Djamo' },
  { key: 'free-money', label: 'Free Money' },
  { key: 'cinetpay', label: 'CinetPay' },
  { key: 'amex', label: 'Amex' },
  { key: 'paypal', label: 'PayPal' },
  { key: 'x3', label: '3× sans frais' },
  { key: 'cash', label: 'Espèces' },
  { key: 'bank', label: 'Banque' },
  { key: 'custom', label: 'Initiales' },
];

interface DraftState {
  mode: 'create' | 'edit';
  originalId?: string;
  name: string;
  description: string;
  category: PaymentMethodCategory;
  icon: PaymentIconKey;
  customIconUrl: string;
  accentColor: string;
  highlight: boolean;
  active: boolean;
}

function blankDraft(): DraftState {
  return {
    mode: 'create',
    name: '',
    description: '',
    category: 'momo',
    icon: 'custom',
    customIconUrl: '',
    accentColor: '#1B1613',
    highlight: false,
    active: true,
  };
}

export function PaymentMethodsSection({
  methods,
  saving,
  onUpdateMethods,
  notify,
}: {
  methods: PaymentMethodConfig[];
  saving: boolean;
  onUpdateMethods: (next: PaymentMethodConfig[], toastMessage: string) => Promise<boolean>;
  notify: (msg: string) => void;
}) {
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const iconFileRef = useRef<HTMLInputElement | null>(null);

  const activeCount = methods.filter((m) => m.active).length;

  function openCreate() {
    setDraft(blankDraft());
  }

  function openEdit(m: PaymentMethodConfig) {
    setDraft({
      mode: 'edit',
      originalId: m.id,
      name: m.name,
      description: m.description,
      category: m.category,
      icon: m.icon,
      customIconUrl: m.customIconUrl ?? '',
      accentColor: m.accentColor ?? '#1B1613',
      highlight: Boolean(m.highlight),
      active: m.active,
    });
  }

  async function handleQuickAddPreset(preset: Omit<PaymentMethodConfig, 'active'>) {
    if (methods.some((m) => m.id === preset.id || m.name.toLowerCase() === preset.name.toLowerCase())) {
      notify(`« ${preset.name} » est déjà dans votre liste.`);
      return;
    }
    const next: PaymentMethodConfig[] = [...methods, { ...preset, active: true }];
    await onUpdateMethods(next, `Moyen de paiement « ${preset.name} » ajouté et publié.`);
  }

  async function handleToggleActive(id: string) {
    const target = methods.find((m) => m.id === id);
    if (!target) return;
    const next = methods.map((m) => (m.id === id ? { ...m, active: !m.active } : m));
    await onUpdateMethods(
      next,
      target.active
        ? `« ${target.name} » masqué sur la boutique.`
        : `« ${target.name} » activé sur la boutique.`
    );
  }

  async function handleMove(index: number, delta: -1 | 1) {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= methods.length) return;
    const next = [...methods];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    await onUpdateMethods(next, `Ordre des moyens de paiement mis à jour.`);
  }

  async function handleDelete(m: PaymentMethodConfig) {
    const next = methods.filter((item) => item.id !== m.id);
    await onUpdateMethods(next, `Moyen de paiement « ${m.name} » supprimé.`);
  }

  async function handleRestoreDefaults() {
    await onUpdateMethods(
      DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m })),
      `Les ${DEFAULT_PAYMENT_METHODS.length} moyens de paiement par défaut ont été restaurés.`
    );
  }

  async function handleIconUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !draft) return;

    setUploadingIcon(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'branding');
      fd.append('target', 'auto');
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as {
        asset?: { url: string };
        error?: string;
      };
      if (!res.ok || !data.asset) {
        notify(data.error || 'Téléversement impossible.');
        return;
      }
      setDraft((prev) =>
        prev ? { ...prev, customIconUrl: data.asset!.url, icon: 'custom' } : null
      );
      notify('Icône personnalisée téléversée.');
    } finally {
      setUploadingIcon(false);
    }
  }

  async function handleSubmitDraft() {
    if (!draft) return;
    const name = draft.name.trim();
    if (!name) {
      notify('Veuillez saisir le nom du moyen de paiement.');
      return;
    }

    const baseId =
      draft.mode === 'edit' && draft.originalId
        ? draft.originalId
        : slugifyPaymentId(name) || `pay-${Date.now().toString(36)}`;

    let finalId = baseId;
    if (draft.mode === 'create') {
      let suffix = 2;
      while (methods.some((m) => m.id === finalId)) {
        finalId = `${baseId}-${suffix}`;
        suffix += 1;
      }
    }

    const item: PaymentMethodConfig = {
      id: finalId,
      name,
      description: draft.description.trim() || name,
      category: draft.category,
      icon: draft.customIconUrl.trim() ? 'custom' : draft.icon,
      customIconUrl: draft.customIconUrl.trim() || undefined,
      accentColor: draft.accentColor || '#1B1613',
      highlight: draft.highlight,
      active: draft.active,
    };

    const next =
      draft.mode === 'edit' && draft.originalId
        ? methods.map((m) => (m.id === draft.originalId ? item : m))
        : [...methods, item];

    const ok = await onUpdateMethods(
      next,
      draft.mode === 'create'
        ? `Moyen de paiement « ${item.name} » ajouté et publié.`
        : `Moyen de paiement « ${item.name} » mis à jour.`
    );
    if (ok) setDraft(null);
  }

  return (
    <section className="bo-card bo-settings-full">
      <div className="bo-card-head">
        <div>
          <div className="eyebrow">Encaissement &amp; badges sécurité</div>
          <h3>
            <CreditCard size={17} style={{ verticalAlign: 'middle', marginRight: 7 }} />
            Moyens de paiement acceptés ({activeCount} actifs / {methods.length})
          </h3>
          <p className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>
            Ajoutez, modifiez, réordonnez ou supprimez les moyens de paiement affichés dans le
            pied de page, le panier, la fiche produit et le tunnel de commande.
          </p>
        </div>
        <div className="bo-settings-actions">
          <button
            type="button"
            className="bo-btn bo-btn-sm"
            onClick={() => void handleRestoreDefaults()}
            disabled={saving}
          >
            <RotateCcw size={13} /> Restaurer par défaut ({DEFAULT_PAYMENT_METHODS.length})
          </button>
          <button
            type="button"
            className="bo-btn bo-btn-sm bo-btn-primary"
            onClick={openCreate}
            disabled={saving}
          >
            <Plus size={14} /> Ajouter un moyen
          </button>
        </div>
      </div>

      {/* Live Dark Bar Preview (mirrors exact storefront footer bar) */}
      <div className="bo-pay-preview-wrap">
        <small>Aperçu en direct de la barre vitrine (pied de page &amp; checkout)</small>
        <div className="bo-pay-preview-dark">
          {activeCount > 0 ? (
            <PaymentSecurityBadges variant="dark" showHeader={false} methods={methods} />
          ) : (
            <span style={{ color: 'rgba(255,255,255,0.65)', fontSize: 12 }}>
              Aucun moyen de paiement actif actuellement.
            </span>
          )}
        </div>
      </div>

      {/* 1-Click Quick-Add Presets */}
      <div className="bo-pay-presets-block">
        <small className="muted">Ajout rapide en 1 clic :</small>
        <div className="bo-pay-presets-row">
          {PAYMENT_METHOD_PRESETS.map((preset) => {
            const exists = methods.some(
              (m) => m.id === preset.id || m.name.toLowerCase() === preset.name.toLowerCase()
            );
            return (
              <button
                key={preset.id}
                type="button"
                className={`bo-pay-preset-btn${exists ? ' is-added' : ''}`}
                disabled={saving || exists}
                onClick={() => void handleQuickAddPreset(preset)}
                title={exists ? 'Déjà ajouté' : `Ajouter ${preset.name}`}
              >
                <PaymentMethodIcon method={preset} />
                <span>{preset.name}</span>
                {exists ? <Check size={12} /> : <Plus size={12} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Add / Edit Form */}
      {draft && (
        <div className="bo-pay-editor">
          <div className="bo-pay-editor-head">
            <b>
              {draft.mode === 'create'
                ? 'Nouveau moyen de paiement personnalisé'
                : `Modifier « ${draft.name} »`}
            </b>
            <button
              type="button"
              className="bo-icon-btn"
              onClick={() => setDraft(null)}
              aria-label="Fermer l’éditeur"
            >
              <X size={15} />
            </button>
          </div>

          <div className="bo-form-grid">
            <div className="bo-field">
              <label>Nom affiché *</label>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Ex. Moov Money, Djamo, Paiement à la livraison…"
              />
            </div>

            <div className="bo-field">
              <label>Catégorie</label>
              <select
                value={draft.category}
                onChange={(e) =>
                  setDraft({ ...draft, category: e.target.value as PaymentMethodCategory })
                }
              >
                {(Object.keys(CATEGORY_LABELS) as PaymentMethodCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="bo-field full">
              <label>Description / info-bulle</label>
              <input
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="Ex. Paiement mobile instantané sans frais cachés"
              />
            </div>

            <div className="bo-field full">
              <label>Icône du badge (bibliothèque SVG ou logo importé)</label>
              <div className="bo-pay-icon-grid">
                {ICON_CHOICES.map((choice) => {
                  const selected = !draft.customIconUrl && draft.icon === choice.key;
                  return (
                    <button
                      key={choice.key}
                      type="button"
                      className={`bo-pay-icon-choice${selected ? ' is-selected' : ''}`}
                      onClick={() =>
                        setDraft({ ...draft, icon: choice.key, customIconUrl: '' })
                      }
                    >
                      <PaymentMethodIcon
                        method={{
                          icon: choice.key,
                          name: draft.name || choice.label,
                          accentColor: draft.accentColor,
                        }}
                      />
                      <span>{choice.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="bo-brand-btn-row" style={{ marginTop: 10 }}>
                <input
                  ref={iconFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                  style={{ display: 'none' }}
                  onChange={(e) => void handleIconUpload(e)}
                />
                <button
                  type="button"
                  className="bo-btn bo-btn-sm"
                  disabled={uploadingIcon}
                  onClick={() => iconFileRef.current?.click()}
                >
                  {uploadingIcon ? <RefreshCw size={13} className="spin" /> : <Upload size={13} />}
                  Importer un logo personnalisé
                </button>
                <input
                  value={draft.customIconUrl}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      customIconUrl: e.target.value,
                      icon: e.target.value.trim() ? 'custom' : draft.icon,
                    })
                  }
                  placeholder="Ou coller l’URL d’un logo…"
                  style={{ flex: '1 1 200px', minWidth: 0 }}
                />
                <input
                  type="color"
                  className="bo-color-native"
                  value={draft.accentColor}
                  onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                  title="Couleur d’accent (utilisée pour le badge initiales)"
                />
              </div>
            </div>
          </div>

          <div className="bo-pay-editor-flags">
            <label className="check">
              <input
                type="checkbox"
                checked={draft.highlight}
                onChange={(e) => setDraft({ ...draft, highlight: e.target.checked })}
              />
              <span>Mise en avant dorée (comme « 3× sans frais »)</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
              />
              <span>Actif immédiatement sur la boutique</span>
            </label>
          </div>

          <div className="bo-brand-btn-row" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
            <button type="button" className="bo-btn bo-btn-sm" onClick={() => setDraft(null)}>
              Annuler
            </button>
            <button
              type="button"
              className="bo-btn bo-btn-sm bo-btn-primary"
              disabled={saving}
              onClick={() => void handleSubmitDraft()}
            >
              {saving ? <RefreshCw size={13} className="spin" /> : <Save size={13} />}
              {draft.mode === 'create' ? 'Ajouter et publier' : 'Enregistrer'}
            </button>
          </div>
        </div>
      )}

      {/* Configured Methods List */}
      <div className="bo-pay-list">
        {methods.map((m, idx) => (
          <div key={m.id} className={`bo-pay-row${m.active ? '' : ' is-inactive'}`}>
            <div className="bo-pay-row-main">
              <span className={`pay-badge${m.highlight ? ' pay-badge-gold' : ''}`}>
                <PaymentMethodIcon method={m} />
                <span>{m.name}</span>
              </span>
              <div className="bo-pay-row-meta">
                <small className="muted">{m.description}</small>
                <div className="bo-pay-row-tags">
                  <span className="bo-mini-tag">{CATEGORY_LABELS[m.category] ?? m.category}</span>
                  <span className={`bo-pill ${m.active ? 'ok' : 'warn'}`}>
                    {m.active ? 'Actif' : 'Masqué'}
                  </span>
                </div>
              </div>
            </div>

            <div className="bo-pay-row-actions">
              <button
                type="button"
                className="bo-btn bo-btn-sm"
                disabled={saving || idx === 0}
                onClick={() => void handleMove(idx, -1)}
                title="Monter"
                aria-label={`Monter ${m.name}`}
              >
                <ArrowUp size={13} />
              </button>
              <button
                type="button"
                className="bo-btn bo-btn-sm"
                disabled={saving || idx === methods.length - 1}
                onClick={() => void handleMove(idx, 1)}
                title="Descendre"
                aria-label={`Descendre ${m.name}`}
              >
                <ArrowDown size={13} />
              </button>
              <button
                type="button"
                className="bo-btn bo-btn-sm"
                disabled={saving}
                onClick={() => void handleToggleActive(m.id)}
                title={m.active ? 'Masquer' : 'Activer'}
              >
                {m.active ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
              <button
                type="button"
                className="bo-btn bo-btn-sm"
                disabled={saving}
                onClick={() => openEdit(m)}
                title="Modifier"
              >
                <Edit3 size={13} />
              </button>
              <button
                type="button"
                className="bo-btn bo-btn-sm bo-btn-danger"
                disabled={saving}
                onClick={() => void handleDelete(m)}
                title="Supprimer"
                aria-label={`Supprimer ${m.name}`}
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
