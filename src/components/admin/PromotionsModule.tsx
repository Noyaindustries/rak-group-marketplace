'use client';

import React, { useEffect, useState } from 'react';
import { Flame, Plus, Settings, Sparkles, Tag, Trash2, X } from 'lucide-react';
import { getBrandOrFallback, sortBrands } from '@/lib/brands';
import { formatFcfa } from '@/lib/pricing';
import type { BrandId, FlashSale, PromoType, Promotion, StoreSettings } from '@/lib/types';
import type { AdminContextProps } from './AdminShell';

export function PromotionsModule({
  db,
  activeRole,
  brandScope,
  isBrandLocked,
  adminFetch,
  refreshDb,
  navigateTo,
  notify,
}: AdminContextProps) {
  const [settings, setSettings] = useState<StoreSettings>(db.storeSettings);
  const [promoModal, setPromoModal] = useState(false);
  const [flashModal, setFlashModal] = useState(false);

  const [newPromo, setNewPromo] = useState({
    code: '',
    name: '',
    type: 'percent' as PromoType,
    value: 15,
    minOrder: 30000,
    scope: (isBrandLocked ? brandScope : 'all') as BrandId | 'all',
    stackableWithLook: false,
    maxUses: '100',
    startsAt: new Date().toISOString().slice(0, 10),
    endsAt: '2026-12-31',
  });

  const [newFlash, setNewFlash] = useState({
    name: '',
    brand: (isBrandLocked ? brandScope : 'all') as BrandId | 'all',
    discountPercent: 15,
    productIds: [] as string[],
    startsAt: '2026-12-05T08:00',
    endsAt: '2026-12-12T23:59',
    active: true,
  });

  useEffect(() => {
    setSettings(db.storeSettings);
  }, [db.storeSettings]);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await adminFetch('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      await refreshDb();
      notify('Règles Groupe enregistrées et appliquées au site client.');
    }
  }

  async function createPromo(e: React.FormEvent) {
    e.preventDefault();
    const res = await adminFetch('/api/promotions', {
      method: 'POST',
      body: JSON.stringify({
        kind: 'promo',
        promotion: {
          ...newPromo,
          maxUses: newPromo.maxUses.trim() ? Number(newPromo.maxUses) : null,
        },
      }),
    });
    if (res.ok) {
      await refreshDb();
      setPromoModal(false);
      setNewPromo({ ...newPromo, code: '', name: '' });
      notify('Code promo créé.');
    }
  }

  async function togglePromo(p: Promotion) {
    const res = await adminFetch('/api/promotions', {
      method: 'PATCH',
      body: JSON.stringify({ kind: 'promo', id: p.id, patch: { active: !p.active } }),
    });
    if (res.ok) {
      await refreshDb();
      notify(`Code ${p.code} ${!p.active ? 'activé' : 'désactivé'}.`);
    }
  }

  async function deletePromo(id: string) {
    const res = await adminFetch(`/api/promotions?kind=promo&id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshDb();
      notify('Code promo supprimé.');
    }
  }

  async function createFlash(e: React.FormEvent) {
    e.preventDefault();
    const res = await adminFetch('/api/promotions', {
      method: 'POST',
      body: JSON.stringify({ kind: 'flash', flashSale: newFlash }),
    });
    if (res.ok) {
      await refreshDb();
      setFlashModal(false);
      setNewFlash({ ...newFlash, name: '', productIds: [] });
      notify('Vente flash créée.');
    }
  }

  async function toggleFlash(f: FlashSale) {
    const res = await adminFetch('/api/promotions', {
      method: 'PATCH',
      body: JSON.stringify({ kind: 'flash', id: f.id, patch: { active: !f.active } }),
    });
    if (res.ok) {
      await refreshDb();
      notify(`Vente flash ${!f.active ? 'activée' : 'mise en pause'}.`);
    }
  }

  async function deleteFlash(id: string) {
    const res = await adminFetch(`/api/promotions?kind=flash&id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshDb();
      notify('Vente flash supprimée.');
    }
  }

  const scopedPromos = db.promotions.filter(
    (p) => brandScope === 'all' || p.scope === 'all' || p.scope === brandScope
  );
  const scopedFlash = db.flashSales.filter(
    (f) => brandScope === 'all' || f.brand === 'all' || f.brand === brandScope
  );

  return (
    <>
      {/* Storefront Business Rules */}
      {!isBrandLocked && (
        <form className="bo-card" onSubmit={saveSettings}>
          <div className="bo-card-head">
            <div>
              <div className="eyebrow">Règles commerciales</div>
              <h3>
                <Settings size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Remise Look Complet, Livraison &amp; Fidélité
              </h3>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {activeRole === 'super_admin' && (
                <button
                  type="button"
                  className="bo-btn bo-btn-sm"
                  onClick={() => navigateTo('settings')}
                >
                  Tous les paramètres →
                </button>
              )}
              <button type="submit" className="bo-btn bo-btn-primary bo-btn-sm">
                Enregistrer les règles
              </button>
            </div>
          </div>

          <div className="bo-form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
            <div className="bo-field">
              <label>Remise Look complet (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={Math.round(settings.lookDiscountRate * 100)}
                onChange={(e) =>
                  setSettings({ ...settings, lookDiscountRate: Number(e.target.value) / 100 })
                }
              />
            </div>
            <div className="bo-field">
              <label>Seuil livraison offerte (FCFA)</label>
              <input
                type="number"
                min={0}
                value={settings.freeShippingThreshold}
                onChange={(e) =>
                  setSettings({ ...settings, freeShippingThreshold: Number(e.target.value) })
                }
              />
            </div>
            <div className="bo-field">
              <label>Max paires / série limitée</label>
              <input
                type="number"
                min={1}
                max={10}
                value={settings.limitedMaxQtyPerCustomer}
                onChange={(e) =>
                  setSettings({ ...settings, limitedMaxQtyPerCustomer: Number(e.target.value) })
                }
              />
            </div>
            <div className="bo-field">
              <label>Barème fidélité (FCFA = 1 pt)</label>
              <input
                type="number"
                min={10}
                value={settings.loyaltyFcfaPerPoint}
                onChange={(e) =>
                  setSettings({ ...settings, loyaltyFcfaPerPoint: Number(e.target.value) })
                }
              />
            </div>
            <div className="bo-field">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, textTransform: 'none', letterSpacing: 0 }}>
                <input
                  type="checkbox"
                  checked={settings.lookDiscountEnabled}
                  onChange={(e) =>
                    setSettings({ ...settings, lookDiscountEnabled: e.target.checked })
                  }
                />
                Remise Look complet active
              </label>
            </div>
            <div className="bo-field">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, textTransform: 'none', letterSpacing: 0 }}>
                <input
                  type="checkbox"
                  checked={settings.lookStackableWithPercentPromo}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      lookStackableWithPercentPromo: e.target.checked,
                    })
                  }
                />
                Cumulable avec les codes en %
              </label>
            </div>
          </div>
        </form>
      )}

      {/* Promo Codes & Gift Cards */}
      <div className="bo-card">
        <div className="bo-card-head">
          <div>
            <div className="eyebrow">Codes promo, avoirs &amp; cartes cadeaux</div>
            <h3>
              <Tag size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Campagnes promotionnelles ({scopedPromos.length})
            </h3>
          </div>
          <button
            type="button"
            className="bo-btn bo-btn-primary bo-btn-sm"
            onClick={() => setPromoModal(true)}
          >
            <Plus size={14} /> Nouveau code promo
          </button>
        </div>

        <div className="bo-table-wrap" style={{ border: 'none', boxShadow: 'none' }}>
          <table className="bo-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Avantage</th>
                <th>Périmètre</th>
                <th>Min. achat &amp; Cumul</th>
                <th>Utilisation</th>
                <th>Validité</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {scopedPromos.map((p) => (
                <tr key={p.id}>
                  <td>
                    <b style={{ letterSpacing: '0.08em' }}>{p.code}</b>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {p.name}
                    </div>
                  </td>
                  <td>
                    <b>
                      {p.type === 'percent' && `−${p.value} %`}
                      {(p.type === 'fixed' || p.type === 'gift_card') && `−${formatFcfa(p.value)}`}
                      {p.type === 'free_shipping' && 'Livraison offerte'}
                    </b>
                    <div className="muted" style={{ fontSize: 11.5 }}>
                      {p.type === 'gift_card' ? 'Avoir / Carte cadeau' : p.type}
                    </div>
                  </td>
                  <td>
                    <span className="bo-pill">
                      {p.scope === 'all' ? 'Tout le groupe' : getBrandOrFallback(p.scope, db.brands).name}
                    </span>
                  </td>
                  <td>
                    <div>{p.minOrder ? formatFcfa(p.minOrder) : 'Aucun min.'}</div>
                    <small className="muted">
                      {p.stackableWithLook ? 'Cumulable Look' : 'Non cumulable Look'}
                    </small>
                  </td>
                  <td>
                    <b>{p.usedCount}</b> {p.maxUses ? `/ ${p.maxUses}` : '(illimité)'}
                  </td>
                  <td>
                    <small className="muted">
                      {p.startsAt} → {p.endsAt}
                    </small>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`bo-pill ${p.active ? 'ok' : 'bad'}`}
                      onClick={() => togglePromo(p)}
                    >
                      {p.active ? 'Actif' : 'Désactivé'}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="bo-btn bo-btn-danger bo-btn-sm"
                      onClick={() => deletePromo(p.id)}
                      aria-label={`Supprimer ${p.code}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Flash Sales */}
      <div className="bo-card">
        <div className="bo-card-head">
          <div>
            <div className="eyebrow">Opérations limitées dans le temps</div>
            <h3>
              <Flame size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Ventes flash planifiées ({scopedFlash.length})
            </h3>
          </div>
          <button
            type="button"
            className="bo-btn bo-btn-primary bo-btn-sm"
            onClick={() => setFlashModal(true)}
          >
            <Plus size={14} /> Planifier une vente flash
          </button>
        </div>

        <div style={{ display: 'grid', gap: 12 }}>
          {scopedFlash.map((f) => (
            <div
              key={f.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 14,
                padding: '14px 16px',
                borderRadius: 14,
                background: 'var(--ivory)',
                border: '1px solid var(--line)',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={14} color="#B08D57" />
                  <b>{f.name}</b>
                  <span className="bo-pill warn">−{f.discountPercent} %</span>
                  <span className="bo-pill">
                    {f.brand === 'all' ? 'Multi-marques' : getBrandOrFallback(f.brand, db.brands).name}
                  </span>
                </div>
                <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                  Du {f.startsAt.replace('T', ' ')} au {f.endsAt.replace('T', ' ')} ·{' '}
                  {f.productIds.length} produit(s) ciblé(s)
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className={`bo-btn bo-btn-sm ${f.active ? 'bo-btn-primary' : ''}`}
                  onClick={() => toggleFlash(f)}
                >
                  {f.active ? 'Active' : 'En pause'}
                </button>
                <button
                  type="button"
                  className="bo-btn bo-btn-danger bo-btn-sm"
                  onClick={() => deleteFlash(f.id)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal New Promo */}
      {promoModal && (
        <div className="bo-modal-backdrop" onClick={() => setPromoModal(false)}>
          <form className="bo-modal" onClick={(e) => e.stopPropagation()} onSubmit={createPromo}>
            <div className="bo-card-head">
              <h3>Nouveau code promo / carte cadeau</h3>
              <button type="button" onClick={() => setPromoModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="bo-form-grid">
              <div className="bo-field">
                <label>Code (majuscules)</label>
                <input
                  required
                  value={newPromo.code}
                  onChange={(e) => setNewPromo({ ...newPromo, code: e.target.value.toUpperCase() })}
                  placeholder="EX. NOEL20"
                />
              </div>
              <div className="bo-field">
                <label>Libellé campagne</label>
                <input
                  required
                  value={newPromo.name}
                  onChange={(e) => setNewPromo({ ...newPromo, name: e.target.value })}
                  placeholder="Offre spéciale fêtes"
                />
              </div>
              <div className="bo-field">
                <label>Type de remise</label>
                <select
                  value={newPromo.type}
                  onChange={(e) => setNewPromo({ ...newPromo, type: e.target.value as PromoType })}
                >
                  <option value="percent">Pourcentage (%)</option>
                  <option value="fixed">Montant fixe (FCFA)</option>
                  <option value="free_shipping">Livraison offerte</option>
                  <option value="gift_card">Carte cadeau / Avoir</option>
                </select>
              </div>
              <div className="bo-field">
                <label>Valeur ({newPromo.type === 'percent' ? '%' : 'FCFA'})</label>
                <input
                  type="number"
                  min={0}
                  disabled={newPromo.type === 'free_shipping'}
                  value={newPromo.value}
                  onChange={(e) => setNewPromo({ ...newPromo, value: Number(e.target.value) })}
                />
              </div>
              <div className="bo-field">
                <label>Périmètre marque</label>
                <select
                  value={newPromo.scope}
                  disabled={isBrandLocked}
                  onChange={(e) =>
                    setNewPromo({ ...newPromo, scope: e.target.value as BrandId | 'all' })
                  }
                >
                  <option value="all">Tout le groupe</option>
                  {sortBrands(db.brands).map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="bo-field">
                <label>Minimum d&apos;achat (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  value={newPromo.minOrder}
                  onChange={(e) => setNewPromo({ ...newPromo, minOrder: Number(e.target.value) })}
                />
              </div>
              <div className="bo-field">
                <label>Date de début</label>
                <input
                  type="date"
                  value={newPromo.startsAt}
                  onChange={(e) => setNewPromo({ ...newPromo, startsAt: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>Date de fin</label>
                <input
                  type="date"
                  value={newPromo.endsAt}
                  onChange={(e) => setNewPromo({ ...newPromo, endsAt: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>Nombre max d&apos;utilisations (vide = illimité)</label>
                <input
                  type="number"
                  value={newPromo.maxUses}
                  onChange={(e) => setNewPromo({ ...newPromo, maxUses: e.target.value })}
                />
              </div>
              <div className="bo-field" style={{ justifyContent: 'center' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, textTransform: 'none', letterSpacing: 0 }}>
                  <input
                    type="checkbox"
                    checked={newPromo.stackableWithLook}
                    onChange={(e) =>
                      setNewPromo({ ...newPromo, stackableWithLook: e.target.checked })
                    }
                  />
                  Cumulable avec remise Look complet
                </label>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="bo-btn" onClick={() => setPromoModal(false)}>
                Annuler
              </button>
              <button type="submit" className="bo-btn bo-btn-primary">
                Créer le code
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal New Flash Sale */}
      {flashModal && (
        <div className="bo-modal-backdrop" onClick={() => setFlashModal(false)}>
          <form className="bo-modal" onClick={(e) => e.stopPropagation()} onSubmit={createFlash}>
            <div className="bo-card-head">
              <h3>Planifier une vente flash</h3>
              <button type="button" onClick={() => setFlashModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="bo-form-grid">
              <div className="bo-field full">
                <label>Nom de l&apos;opération</label>
                <input
                  required
                  value={newFlash.name}
                  onChange={(e) => setNewFlash({ ...newFlash, name: e.target.value })}
                  placeholder="Vente Privée 48 h"
                />
              </div>
              <div className="bo-field">
                <label>Univers ciblé</label>
                <select
                  value={newFlash.brand}
                  disabled={isBrandLocked}
                  onChange={(e) =>
                    setNewFlash({ ...newFlash, brand: e.target.value as BrandId | 'all' })
                  }
                >
                  <option value="all">Toutes les marques</option>
                  {sortBrands(db.brands).map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="bo-field">
                <label>Remise (%)</label>
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={newFlash.discountPercent}
                  onChange={(e) =>
                    setNewFlash({ ...newFlash, discountPercent: Number(e.target.value) })
                  }
                />
              </div>
              <div className="bo-field">
                <label>Début</label>
                <input
                  type="datetime-local"
                  value={newFlash.startsAt}
                  onChange={(e) => setNewFlash({ ...newFlash, startsAt: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>Fin</label>
                <input
                  type="datetime-local"
                  value={newFlash.endsAt}
                  onChange={(e) => setNewFlash({ ...newFlash, endsAt: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="bo-btn" onClick={() => setFlashModal(false)}>
                Annuler
              </button>
              <button type="submit" className="bo-btn bo-btn-primary">
                Planifier
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
