'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ExternalLink,
  HelpCircle,
  Image as ImageIcon,
  LayoutGrid,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { useMarketplace } from '@/components/MarketplaceContext';
import {
  DEFAULT_PUBLIC_PAGE_CONTENT,
  resolvePublicPageContent,
} from '@/lib/public-page';
import type {
  PublicBentoCard,
  PublicPageContent,
  PublicPromiseCard,
  StoreDb,
  StoreSettings,
} from '@/lib/types';
import type { AdminContextProps } from './AdminShell';

type EditorSection = 'hero' | 'promises' | 'sections' | 'bento' | 'club_faq';

export function PublicPageEditor({
  db,
  adminFetch,
  refreshDb,
  notify,
}: {
  db: StoreDb;
  adminFetch: AdminContextProps['adminFetch'];
  refreshDb: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const { syncStoreSettings } = useMarketplace();
  const [section, setSection] = useState<EditorSection>('hero');
  const [announcementBar, setAnnouncementBar] = useState(db.storeSettings.announcementBar);
  const [content, setContent] = useState<PublicPageContent>(() =>
    resolvePublicPageContent(db.storeSettings)
  );
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  useEffect(() => {
    setAnnouncementBar(db.storeSettings.announcementBar);
    setContent(resolvePublicPageContent(db.storeSettings));
  }, [db.storeSettings]);

  async function uploadImageFile(
    file: File,
    key: string,
    onUrl: (url: string) => void
  ) {
    setUploadingKey(key);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'branding');
      fd.append('target', 'auto');

      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as {
        asset?: { url: string; provider?: string };
        error?: string;
      };
      if (!res.ok || !data.asset?.url) {
        notify(data.error || 'Échec du téléversement de l’image.');
        return;
      }
      onUrl(data.asset.url);
      notify(
        `Image importée (${data.asset.provider === 'vercel-blob' ? 'Vercel Blob' : 'Local'}). Cliquez sur Enregistrer et publier.`
      );
    } catch {
      notify('Erreur réseau lors du téléversement.');
    } finally {
      setUploadingKey(null);
    }
  }

  async function handleSave(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const res = await adminFetch('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          announcementBar,
          publicPage: content,
        }),
      });
      if (!res.ok) {
        notify('Impossible d’enregistrer les modifications de la page publique.');
        return;
      }
      const data = (await res.json()) as { settings?: StoreSettings };
      if (data.settings) {
        syncStoreSettings(data.settings);
      }
      await refreshDb();
      notify('Textes et images de la page publique publiés en direct.');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetDefaults() {
    if (
      !window.confirm(
        'Rétablir tous les textes et images de la page publique aux valeurs par défaut ?'
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const res = await adminFetch('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ publicPage: null }),
      });
      if (res.ok) {
        const data = (await res.json()) as { settings?: StoreSettings };
        if (data.settings) {
          syncStoreSettings(data.settings);
          setContent(resolvePublicPageContent(data.settings));
        } else {
          setContent(DEFAULT_PUBLIC_PAGE_CONTENT);
        }
        await refreshDb();
        notify('Page publique rétablie aux textes et images par défaut.');
      }
    } finally {
      setSaving(false);
    }
  }

  function updatePromise(index: 0 | 1 | 2 | 3, patch: Partial<PublicPromiseCard>) {
    setContent((prev) => {
      const next = [...prev.promises] as PublicPageContent['promises'];
      next[index] = { ...next[index], ...patch };
      return { ...prev, promises: next };
    });
  }

  function updateLookBannerImage(index: 0 | 1 | 2, url: string) {
    setContent((prev) => {
      const next = [...prev.lookBannerImages] as [string, string, string];
      next[index] = url;
      return { ...prev, lookBannerImages: next };
    });
  }

  function updateBento(index: 0 | 1 | 2 | 3, patch: Partial<PublicBentoCard>) {
    setContent((prev) => {
      const next = [...prev.bentoCards] as PublicPageContent['bentoCards'];
      next[index] = { ...next[index], ...patch };
      return { ...prev, bentoCards: next };
    });
  }

  function updateFaq(index: number, patch: { q?: string; a?: string }) {
    setContent((prev) => ({
      ...prev,
      faqs: prev.faqs.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  }

  function addFaq() {
    if (content.faqs.length >= 12) {
      notify('Maximum 12 questions dans la FAQ express.');
      return;
    }
    setContent((prev) => ({
      ...prev,
      faqs: [...prev.faqs, { q: 'Nouvelle question', a: 'Réponse détaillée…' }],
    }));
  }

  function removeFaq(index: number) {
    setContent((prev) => ({
      ...prev,
      faqs: prev.faqs.filter((_, i) => i !== index),
    }));
  }

  function renderImagePicker({
    fieldKey,
    label,
    value,
    defaultUrl,
    placeholder,
    onChange,
  }: {
    fieldKey: string;
    label: string;
    value: string;
    defaultUrl: string;
    placeholder: string;
    onChange: (nextUrl: string) => void;
  }) {
    const isBusy = uploadingKey === fieldKey;
    return (
      <div className="bo-field full">
        <label>{label}</label>
        <div className="bo-upload-box">
          {value ? (
            <img src={value} alt={label} className="bo-upload-preview" />
          ) : (
            <div
              className="bo-upload-preview"
              style={{
                display: 'grid',
                placeItems: 'center',
                color: 'var(--muted)',
                fontSize: 11,
                textAlign: 'center',
              }}
            >
              <ImageIcon size={20} />
              <span>Auto</span>
            </div>
          )}
          <div className="bo-upload-controls">
            <div className="bo-upload-row">
              <label className="bo-btn bo-btn-primary bo-btn-sm" style={{ cursor: 'pointer' }}>
                {isBusy ? <RefreshCw size={13} className="spin" /> : <Upload size={13} />}
                {isBusy ? 'Import…' : 'Téléverser une image'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                  style={{ display: 'none' }}
                  disabled={uploadingKey !== null}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) {
                      await uploadImageFile(f, fieldKey, onChange);
                    }
                  }}
                />
              </label>
              {value !== defaultUrl && (
                <button
                  type="button"
                  className="bo-btn bo-btn-sm"
                  onClick={() => onChange(defaultUrl)}
                >
                  <RotateCcw size={12} /> {defaultUrl ? 'Par défaut' : 'Effacer (Auto)'}
                </button>
              )}
            </div>
            <input
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} style={{ display: 'grid', gap: 16 }}>
      {/* Top Action Header */}
      <div className="bo-card">
        <div className="bo-card-head" style={{ marginBottom: 12 }}>
          <div>
            <div className="eyebrow">Éditeur de la page d&apos;accueil (/)</div>
            <h3>Remplacer les textes et images de la page publique</h3>
            <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
              Modifiez n&apos;importe quel titre, paragraphe, image ou question FAQ de la page
              publique, puis cliquez sur <b>Enregistrer et publier</b>.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link href="/" target="_blank" className="bo-btn bo-btn-sm">
              <ExternalLink size={13} /> Voir la page publique
            </Link>
            <button
              type="button"
              className="bo-btn bo-btn-sm"
              onClick={handleResetDefaults}
              disabled={saving}
            >
              <RotateCcw size={13} /> Rétablir par défaut
            </button>
            <button
              type="submit"
              className="bo-btn bo-btn-primary bo-btn-sm"
              disabled={saving}
            >
              <Save size={13} /> {saving ? 'Publication…' : 'Enregistrer et publier'}
            </button>
          </div>
        </div>

        {/* Section Switcher */}
        <div className="bo-subtabs" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`bo-subtab ${section === 'hero' ? 'active' : ''}`}
            onClick={() => setSection('hero')}
          >
            <Sparkles size={14} /> Hero &amp; Bandeau
          </button>
          <button
            type="button"
            className={`bo-subtab ${section === 'promises' ? 'active' : ''}`}
            onClick={() => setSection('promises')}
          >
            <ImageIcon size={14} /> 4 Cartes Promesses
          </button>
          <button
            type="button"
            className={`bo-subtab ${section === 'sections' ? 'active' : ''}`}
            onClick={() => setSection('sections')}
          >
            <Type size={14} /> Univers, Look &amp; Vitrine
          </button>
          <button
            type="button"
            className={`bo-subtab ${section === 'bento' ? 'active' : ''}`}
            onClick={() => setSection('bento')}
          >
            <LayoutGrid size={14} /> Grille Savoir-faire (4)
          </button>
          <button
            type="button"
            className={`bo-subtab ${section === 'club_faq' ? 'active' : ''}`}
            onClick={() => setSection('club_faq')}
          >
            <HelpCircle size={14} /> Club, FAQ &amp; Pied de page
          </button>
        </div>
      </div>

      {/* SECTION 1: HERO & BANDEAU */}
      {section === 'hero' && (
        <div className="bo-card" style={{ display: 'grid', gap: 16 }}>
          <div>
            <div className="eyebrow">En-tête &amp; Bannière principale</div>
            <h3>Hero de la page d&apos;accueil</h3>
          </div>

          <div className="bo-form-grid">
            <div className="bo-field full">
              <label>Bandeau d&apos;annonce supérieur (barre noire tout en haut)</label>
              <input
                value={announcementBar}
                onChange={(e) => setAnnouncementBar(e.target.value)}
                placeholder="ex. Livraison offerte dès 40 000 FCFA · −10 % dès 3 marques"
              />
            </div>

            {renderImagePicker({
              fieldKey: 'heroBgImage',
              label:
                'Image de fond du Hero (optionnel — laisser vide pour le carrousel automatique des marques)',
              value: content.heroBgImage,
              defaultUrl: '',
              placeholder: 'Vide = carrousel automatique, ou importer une photo de fond',
              onChange: (url) => setContent((prev) => ({ ...prev, heroBgImage: url })),
            })}

            <div className="bo-field full">
              <label>Badge supérieur du Hero (laisser vide pour le texte automatique)</label>
              <input
                value={content.heroBadge}
                onChange={(e) => setContent((prev) => ({ ...prev, heroBadge: e.target.value }))}
                placeholder="ex. Rak'ne — Belle Allure · Quatre univers"
              />
            </div>

            <div className="bo-field">
              <label>Titre principal (partie 1)</label>
              <input
                value={content.heroTitle}
                onChange={(e) => setContent((prev) => ({ ...prev, heroTitle: e.target.value }))}
                placeholder="L'allure de la tête"
              />
            </div>
            <div className="bo-field">
              <label>Titre principal (accent doré)</label>
              <input
                value={content.heroTitleAccent}
                onChange={(e) =>
                  setContent((prev) => ({ ...prev, heroTitleAccent: e.target.value }))
                }
                placeholder="aux pieds."
              />
            </div>

            <div className="bo-field full">
              <label>Paragraphe d&apos;introduction du Hero (laisser vide pour le texte auto)</label>
              <textarea
                rows={3}
                value={content.heroLead}
                onChange={(e) => setContent((prev) => ({ ...prev, heroLead: e.target.value }))}
                placeholder="Présentez votre boutique et vos univers en quelques mots…"
              />
            </div>

            <div className="bo-field">
              <label>Bouton principal (doré)</label>
              <input
                value={content.heroPrimaryCta}
                onChange={(e) =>
                  setContent((prev) => ({ ...prev, heroPrimaryCta: e.target.value }))
                }
              />
            </div>
            <div className="bo-field">
              <label>Bouton secondaire (contour)</label>
              <input
                value={content.heroSecondaryCta}
                onChange={(e) =>
                  setContent((prev) => ({ ...prev, heroSecondaryCta: e.target.value }))
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: 4 CARTES PROMESSES */}
      {section === 'promises' && (
        <div style={{ display: 'grid', gap: 14 }}>
          {([0, 1, 2, 3] as const).map((idx) => {
            const card = content.promises[idx];
            const def = DEFAULT_PUBLIC_PAGE_CONTENT.promises[idx];
            return (
              <div key={idx} className="bo-card">
                <div className="eyebrow" style={{ marginBottom: 8 }}>
                  Carte Promesse {idx + 1} / 4
                </div>
                <div className="bo-form-grid">
                  {renderImagePicker({
                    fieldKey: `promise-${idx}`,
                    label: `Image de la carte ${idx + 1}`,
                    value: card.image,
                    defaultUrl: def.image,
                    placeholder: def.image,
                    onChange: (url) => updatePromise(idx, { image: url }),
                  })}
                  <div className="bo-field">
                    <label>Titre</label>
                    <input
                      value={card.title}
                      onChange={(e) => updatePromise(idx, { title: e.target.value })}
                    />
                  </div>
                  <div className="bo-field">
                    <label>Texte descriptif</label>
                    <input
                      value={card.description}
                      onChange={(e) => updatePromise(idx, { description: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SECTION 3: UNIVERS, LOOK & VITRINE */}
      {section === 'sections' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="bo-card">
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              Section « Nos univers / marques »
            </div>
            <div className="bo-form-grid">
              <div className="bo-field">
                <label>Sur-titre (vide = « Nos X marques »)</label>
                <input
                  value={content.universesEyebrow}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, universesEyebrow: e.target.value }))
                  }
                  placeholder="Nos marques"
                />
              </div>
              <div className="bo-field">
                <label>Titre partie 1 (vide = « X univers, »)</label>
                <input
                  value={content.universesTitle}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, universesTitle: e.target.value }))
                  }
                  placeholder="4 univers,"
                />
              </div>
              <div className="bo-field">
                <label>Titre partie accentuée</label>
                <input
                  value={content.universesTitleAccent}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, universesTitleAccent: e.target.value }))
                  }
                  placeholder="une même exigence"
                />
              </div>
              <div className="bo-field full">
                <label>Texte d&apos;accompagnement (à droite)</label>
                <textarea
                  rows={2}
                  value={content.universesSubtitle}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, universesSubtitle: e.target.value }))
                  }
                  placeholder="Vide = texte automatique"
                />
              </div>
            </div>
          </div>

          <div className="bo-card">
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              Bannière sombre « Composer mon look »
            </div>
            <div className="bo-form-grid">
              <div className="bo-field">
                <label>Sur-titre</label>
                <input
                  value={content.lookBannerEyebrow}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, lookBannerEyebrow: e.target.value }))
                  }
                />
              </div>
              <div className="bo-field">
                <label>Bouton CTA</label>
                <input
                  value={content.lookBannerCta}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, lookBannerCta: e.target.value }))
                  }
                />
              </div>
              <div className="bo-field">
                <label>Titre (partie 1)</label>
                <input
                  value={content.lookBannerTitle}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, lookBannerTitle: e.target.value }))
                  }
                />
              </div>
              <div className="bo-field">
                <label>Titre (accent doré)</label>
                <input
                  value={content.lookBannerTitleAccent}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, lookBannerTitleAccent: e.target.value }))
                  }
                />
              </div>
              <div className="bo-field full">
                <label>Description</label>
                <textarea
                  rows={2}
                  value={content.lookBannerDesc}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, lookBannerDesc: e.target.value }))
                  }
                />
              </div>
              {([0, 1, 2] as const).map((idx) => (
                <React.Fragment key={idx}>
                  {renderImagePicker({
                    fieldKey: `look-img-${idx}`,
                    label: `Image personnalisée Arche ${idx + 1} (optionnel — vide = produits automatiques)`,
                    value: content.lookBannerImages[idx],
                    defaultUrl: '',
                    placeholder: 'Vide = image produit automatique',
                    onChange: (url) => updateLookBannerImage(idx, url),
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="bo-card">
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              Section Vitrine Produits
            </div>
            <div className="bo-form-grid">
              <div className="bo-field">
                <label>Titre (partie 1)</label>
                <input
                  value={content.showcaseTitle}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, showcaseTitle: e.target.value }))
                  }
                />
              </div>
              <div className="bo-field">
                <label>Titre (accent)</label>
                <input
                  value={content.showcaseTitleAccent}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, showcaseTitleAccent: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: GRILLE SAVOIR-FAIRE (4 CARTES BENTO) */}
      {section === 'bento' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div className="bo-card">
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              En-tête de la section Savoir-faire
            </div>
            <div className="bo-form-grid">
              <div className="bo-field">
                <label>Sur-titre</label>
                <input
                  value={content.bentoEyebrow}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, bentoEyebrow: e.target.value }))
                  }
                />
              </div>
              <div className="bo-field">
                <label>Titre principal</label>
                <input
                  value={content.bentoTitle}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, bentoTitle: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>

          {([0, 1, 2, 3] as const).map((idx) => {
            const card = content.bentoCards[idx];
            const def = DEFAULT_PUBLIC_PAGE_CONTENT.bentoCards[idx];
            const slotLabels = [
              'Grande carte gauche (Parfumerie / Univers 1)',
              'Carte supérieure droite (Conseil / Univers 2)',
              'Carte centrale droite (Pointures / Univers 3)',
              'Grande carte basse (Conciergerie & Écrin cadeau)',
            ];
            return (
              <div key={idx} className="bo-card">
                <div className="eyebrow" style={{ marginBottom: 8 }}>
                  Carte {idx + 1} / 4 · {slotLabels[idx]}
                </div>
                <div className="bo-form-grid">
                  {renderImagePicker({
                    fieldKey: `bento-${idx}`,
                    label: `Image de fond carte ${idx + 1}`,
                    value: card.image,
                    defaultUrl: def.image,
                    placeholder: def.image,
                    onChange: (url) => updateBento(idx, { image: url }),
                  })}
                  <div className="bo-field">
                    <label>Badge / Étiquette</label>
                    <input
                      value={card.tag ?? ''}
                      onChange={(e) => updateBento(idx, { tag: e.target.value })}
                    />
                  </div>
                  <div className="bo-field">
                    <label>Titre</label>
                    <input
                      value={card.title}
                      onChange={(e) => updateBento(idx, { title: e.target.value })}
                    />
                  </div>
                  <div className="bo-field full">
                    <label>Description</label>
                    <textarea
                      rows={2}
                      value={card.description}
                      onChange={(e) => updateBento(idx, { description: e.target.value })}
                    />
                  </div>
                  {idx < 3 && (
                    <div className="bo-field full">
                      <label>Libellé du lien / bouton</label>
                      <input
                        value={card.ctaLabel ?? ''}
                        onChange={(e) => updateBento(idx, { ctaLabel: e.target.value })}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SECTION 5: CLUB, FAQ & PIED DE PAGE */}
      {section === 'club_faq' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="bo-card">
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              Carte « Club Privilège Unifié »
            </div>
            <div className="bo-form-grid">
              <div className="bo-field">
                <label>Sur-titre</label>
                <input
                  value={content.clubEyebrow}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, clubEyebrow: e.target.value }))
                  }
                />
              </div>
              <div className="bo-field">
                <label>Titre</label>
                <input
                  value={content.clubTitle}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, clubTitle: e.target.value }))
                  }
                />
              </div>
              <div className="bo-field full">
                <label>Description</label>
                <textarea
                  rows={2}
                  value={content.clubDesc}
                  onChange={(e) => setContent((prev) => ({ ...prev, clubDesc: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div className="bo-card">
            <div className="bo-card-head">
              <div>
                <div className="eyebrow">FAQ de la page d&apos;accueil</div>
                <h3>Questions fréquentes ({content.faqs.length})</h3>
              </div>
              <button type="button" className="bo-btn bo-btn-sm" onClick={addFaq}>
                <Plus size={13} /> Ajouter une question
              </button>
            </div>

            <div className="bo-form-grid" style={{ marginBottom: 14 }}>
              <div className="bo-field">
                <label>Sur-titre FAQ</label>
                <input
                  value={content.faqEyebrow}
                  onChange={(e) =>
                    setContent((prev) => ({ ...prev, faqEyebrow: e.target.value }))
                  }
                />
              </div>
              <div className="bo-field">
                <label>Titre FAQ</label>
                <input
                  value={content.faqTitle}
                  onChange={(e) => setContent((prev) => ({ ...prev, faqTitle: e.target.value }))}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gap: 12 }}>
              {content.faqs.map((faq, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    border: '1px solid var(--line)',
                    background: 'var(--ivory)',
                    display: 'grid',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <small className="muted" style={{ fontWeight: 600 }}>
                      Question {idx + 1}
                    </small>
                    <button
                      type="button"
                      className="bo-btn bo-btn-danger bo-btn-sm"
                      onClick={() => removeFaq(idx)}
                      aria-label={`Supprimer la question ${idx + 1}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  <div className="bo-field">
                    <label>Question</label>
                    <input
                      value={faq.q}
                      onChange={(e) => updateFaq(idx, { q: e.target.value })}
                    />
                  </div>
                  <div className="bo-field">
                    <label>Réponse</label>
                    <textarea
                      rows={2}
                      value={faq.a}
                      onChange={(e) => updateFaq(idx, { a: e.target.value })}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bo-card">
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              Pied de page public
            </div>
            <div className="bo-field">
              <label>Texte de présentation (sous le logo en bas de page — vide = texte auto)</label>
              <textarea
                rows={2}
                value={content.footerTagline}
                onChange={(e) =>
                  setContent((prev) => ({ ...prev, footerTagline: e.target.value }))
                }
                placeholder="ex. Une seule maison, 4 univers : se parfumer, se coiffer, se chausser et cuisiner bio."
              />
            </div>
          </div>
        </div>
      )}

      {/* Bottom Save Bar */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
        <button
          type="submit"
          className="bo-btn bo-btn-primary"
          disabled={saving}
        >
          <Save size={15} /> {saving ? 'Publication en cours…' : 'Enregistrer et publier sur la page publique'}
        </button>
      </div>
    </form>
  );
}
