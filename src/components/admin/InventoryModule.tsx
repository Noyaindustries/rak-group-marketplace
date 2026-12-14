'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Download, History, Layers, Ruler, Sparkles } from 'lucide-react';
import { getBrandOrFallback } from '@/lib/brands';
import { computeAnalytics, downloadCsv, toCsv } from '@/lib/admin-helpers';
import { formatFcfa, priceFrom } from '@/lib/pricing';
import type { AdminContextProps } from './AdminShell';

export function InventoryModule({
  db,
  brandScope,
  adminFetch,
  refreshDb,
  notify,
}: AdminContextProps) {
  const [subTab, setSubTab] = useState<'global' | 'sizes' | 'limited' | 'alerts' | 'movements'>('global');
  const [reasonDraft, setReasonDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    if (subTab === 'sizes' && brandScope !== 'all' && brandScope !== 'sandale') {
      setSubTab('global');
    }
  }, [brandScope, subTab]);

  const analytics = useMemo(() => computeAnalytics(db, brandScope), [db, brandScope]);
  const defThresh = db.storeSettings.defaultLowStockThreshold;

  const scopedProducts = useMemo(
    () => db.products.filter((p) => brandScope === 'all' || p.brand === brandScope),
    [db.products, brandScope]
  );

  const sandaleProducts = useMemo(
    () => scopedProducts.filter((p) => p.brand === 'sandale' && p.sizes?.length),
    [scopedProducts]
  );

  const limitedAndPreorder = useMemo(
    () => scopedProducts.filter((p) => p.limited || p.preorder),
    [scopedProducts]
  );

  const scopedAlerts = useMemo(
    () => db.stockAlerts.filter((a) => brandScope === 'all' || a.brand === brandScope),
    [db.stockAlerts, brandScope]
  );

  const scopedMovements = useMemo(
    () => db.stockMovements.filter((m) => brandScope === 'all' || m.brand === brandScope),
    [db.stockMovements, brandScope]
  );

  async function adjustStock(productId: string, delta: number, reason?: string) {
    const res = await adminFetch('/api/inventory', {
      method: 'POST',
      body: JSON.stringify({
        action: 'adjust',
        productId,
        delta,
        reason: reason || (delta > 0 ? 'Réassort entrepôt' : 'Sortie / ajustement'),
      }),
    });
    if (res.ok) {
      await refreshDb();
      notify('Stock mis à jour et journalisé.');
    }
  }

  async function toggleSizeOut(productId: string, size: number) {
    const res = await adminFetch('/api/inventory', {
      method: 'POST',
      body: JSON.stringify({ action: 'toggle_size_out', productId, size }),
    });
    if (res.ok) {
      await refreshDb();
      notify(`Pointure ${size} mise à jour.`);
    }
  }

  async function togglePreorder(productId: string, preorder: boolean) {
    const res = await adminFetch('/api/inventory', {
      method: 'POST',
      body: JSON.stringify({
        action: 'toggle_preorder',
        productId,
        preorder,
        preorderDate: 'Expédition sous 10 jours ouvrés',
      }),
    });
    if (res.ok) {
      await refreshDb();
      notify(preorder ? 'Précommande activée.' : 'Précommande désactivée.');
    }
  }

  async function notifyAlert(alertId: string) {
    const res = await adminFetch('/api/inventory', {
      method: 'POST',
      body: JSON.stringify({ action: 'notify_alert', alertId }),
    });
    if (res.ok) {
      await refreshDb();
      notify('Alerte retour en stock envoyée à la cliente.');
    }
  }

  function exportMovementsCsv() {
    const headers = ['Date', 'Produit', 'Marque', 'Type', 'Variation', 'Avant', 'Après', 'Motif', 'Opérateur'];
    const rows = scopedMovements.map((m) => [
      m.createdAt,
      m.productName,
      getBrandOrFallback(m.brand, db.brands).name,
      m.type,
      m.delta,
      m.previousStock,
      m.newStock,
      m.reason,
      m.actor,
    ]);
    downloadCsv('rak-group-mouvements-stock.csv', toCsv(headers, rows));
    notify('Journal des mouvements exporté.');
  }

  return (
    <>
      <div className="bo-kpi-grid">
        <div className="bo-kpi">
          <span className="eyebrow">Valorisation stock</span>
          <b>{formatFcfa(analytics.stockValue)}</b>
          <div className="bo-kpi-sub">Périmètre sélectionné</div>
        </div>
        <div className="bo-kpi">
          <span className="eyebrow">Ruptures</span>
          <b style={{ color: analytics.outOfStockCount > 0 ? '#b3261e' : undefined }}>
            {analytics.outOfStockCount}
          </b>
          <div className="bo-kpi-sub">Produits à 0 unité</div>
        </div>
        <div className="bo-kpi">
          <span className="eyebrow">Stock faible</span>
          <b>{analytics.lowStockCount}</b>
          <div className="bo-kpi-sub">Seuil ≤ {defThresh} unités</div>
        </div>
        <div className="bo-kpi">
          <span className="eyebrow">Alertes clientes</span>
          <b>{analytics.pendingAlertsCount}</b>
          <div className="bo-kpi-sub">Demandes retour en stock</div>
        </div>
      </div>

      <div className="bo-subtabs">
        <button
          type="button"
          className={`bo-subtab ${subTab === 'global' ? 'active' : ''}`}
          onClick={() => setSubTab('global')}
        >
          <Layers size={15} /> Inventaire global ({scopedProducts.length})
        </button>
        {(brandScope === 'all' || brandScope === 'sandale') && (
          <button
            type="button"
            className={`bo-subtab ${subTab === 'sizes' ? 'active' : ''}`}
            onClick={() => setSubTab('sizes')}
          >
            <Ruler size={15} /> Pointures Mo Sandale ({sandaleProducts.length})
          </button>
        )}
        <button
          type="button"
          className={`bo-subtab ${subTab === 'limited' ? 'active' : ''}`}
          onClick={() => setSubTab('limited')}
        >
          <Sparkles size={15} /> Séries limitées &amp; Précommandes ({limitedAndPreorder.length})
        </button>
        <button
          type="button"
          className={`bo-subtab ${subTab === 'alerts' ? 'active' : ''}`}
          onClick={() => setSubTab('alerts')}
        >
          <Bell size={15} /> Alertes clientes ({scopedAlerts.length})
        </button>
        <button
          type="button"
          className={`bo-subtab ${subTab === 'movements' ? 'active' : ''}`}
          onClick={() => setSubTab('movements')}
        >
          <History size={15} /> Journal des mouvements ({scopedMovements.length})
        </button>
      </div>

      {subTab === 'global' && (
        <div className="bo-table-wrap">
          <table className="bo-table">
            <thead>
              <tr>
                <th>Produit</th>
                <th>Univers</th>
                <th>Stock actuel</th>
                <th>Seuil</th>
                <th>Valeur</th>
                <th>Ajustement rapide</th>
              </tr>
            </thead>
            <tbody>
              {scopedProducts.map((p) => {
                const thresh = p.lowStockThreshold ?? defThresh;
                return (
                  <tr key={p.id}>
                    <td>
                      <b>{p.name}</b>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {p.cat} {p.preorder && '· Précommande'}
                      </div>
                    </td>
                    <td>
                      <span
                        className="bo-pill"
                        style={{
                          background: getBrandOrFallback(p.brand, db.brands).soft,
                          color: getBrandOrFallback(p.brand, db.brands).color,
                        }}
                      >
                        {getBrandOrFallback(p.brand, db.brands).name}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`bo-pill ${
                          p.stock === 0 ? 'bad' : p.stock <= thresh ? 'warn' : 'ok'
                        }`}
                      >
                        {p.stock === 0 ? 'Rupture (0)' : `${p.stock} unités`}
                      </span>
                    </td>
                    <td>{thresh} u.</td>
                    <td>{formatFcfa(priceFrom(p) * p.stock)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="bo-btn bo-btn-sm"
                          onClick={() => adjustStock(p.id, -1, reasonDraft[p.id])}
                        >
                          −1
                        </button>
                        <button
                          type="button"
                          className="bo-btn bo-btn-sm"
                          onClick={() => adjustStock(p.id, 1, reasonDraft[p.id])}
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          className="bo-btn bo-btn-primary bo-btn-sm"
                          onClick={() => adjustStock(p.id, 10, reasonDraft[p.id] || 'Réassort +10')}
                        >
                          +10
                        </button>
                        <input
                          value={reasonDraft[p.id] ?? ''}
                          onChange={(e) =>
                            setReasonDraft((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          placeholder="Motif…"
                          style={{
                            border: '1px solid var(--line)',
                            borderRadius: 999,
                            padding: '4px 10px',
                            fontSize: 12,
                            width: 120,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'sizes' && (
        <div className="bo-card">
          <div className="bo-card-head">
            <div>
              <div className="eyebrow">Pointures Mo Sandale</div>
              <h3>Disponibilité par pointure (cliquer pour basculer épuisé / dispo)</h3>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 14 }}>
            {sandaleProducts.map((p) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 16,
                  padding: '12px 16px',
                  borderRadius: 14,
                  background: 'var(--ivory)',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <b>{p.name}</b>
                  <div className="muted" style={{ fontSize: 12 }}>
                    Stock total : {p.stock} paires · {(p.out ?? []).length} pointure(s) épuisée(s)
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(p.sizes ?? []).map((sz) => {
                    const isOut = p.out?.includes(sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        className={`bo-size-toggle ${isOut ? 'out' : ''}`}
                        onClick={() => toggleSizeOut(p.id, sz)}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'limited' && (
        <div className="bo-card">
          <div className="bo-card-head">
            <div>
              <div className="eyebrow">Éditions numérotées &amp; Précommandes</div>
              <h3>Suivi des séries limitées et précommandes</h3>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 14 }}>
            {scopedProducts.map((p) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 14,
                  padding: '12px 16px',
                  border: '1px solid var(--line)',
                  borderRadius: 14,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <b>{p.name}</b>{' '}
                  <span className="bo-pill" style={{ marginLeft: 6 }}>
                    {getBrandOrFallback(p.brand, db.brands).name}
                  </span>
                  {p.limited && (
                    <div style={{ fontSize: 12.5, marginTop: 4 }}>
                      Série limitée : <b>{p.limited.left}/{p.limited.total}</b> paires restantes · n° {p.limited.no} (max {db.storeSettings.limitedMaxQtyPerCustomer}/cliente)
                    </div>
                  )}
                  {p.preorder && (
                    <div className="bo-pill warn" style={{ marginTop: 4 }}>
                      Précommande active · {p.preorderDate || 'Délai standard'}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`bo-btn bo-btn-sm ${p.preorder ? 'bo-btn-primary' : ''}`}
                    onClick={() => togglePreorder(p.id, !p.preorder)}
                  >
                    {p.preorder ? 'Désactiver précommande' : 'Passer en précommande'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'alerts' && (
        <div className="bo-table-wrap">
          <table className="bo-table">
            <thead>
              <tr>
                <th>Produit</th>
                <th>Variante / Pointure</th>
                <th>Cliente</th>
                <th>Statut</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {scopedAlerts.map((a) => (
                <tr key={a.id}>
                  <td>
                    <b>{a.productName}</b>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {getBrandOrFallback(a.brand, db.brands).name}
                    </div>
                  </td>
                  <td>{a.variantLabel}</td>
                  <td>{a.email}</td>
                  <td>
                    <span className={`bo-pill ${a.notified ? 'ok' : 'warn'}`}>
                      {a.notified ? 'Notifiée' : 'En attente de réassort'}
                    </span>
                  </td>
                  <td>
                    {!a.notified && (
                      <button
                        type="button"
                        className="bo-btn bo-btn-primary bo-btn-sm"
                        onClick={() => notifyAlert(a.id)}
                      >
                        Notifier la cliente
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'movements' && (
        <div className="bo-card">
          <div className="bo-card-head">
            <div>
              <div className="eyebrow">Traçabilité entrepôt</div>
              <h3>Historique des mouvements de stock</h3>
            </div>
            <button type="button" className="bo-btn bo-btn-sm" onClick={exportMovementsCsv}>
              <Download size={14} /> Export CSV
            </button>
          </div>
          <div className="bo-table-wrap" style={{ border: 'none', boxShadow: 'none' }}>
            <table className="bo-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Produit</th>
                  <th>Type</th>
                  <th>Variation</th>
                  <th>Stock</th>
                  <th>Motif &amp; Opérateur</th>
                </tr>
              </thead>
              <tbody>
                {scopedMovements.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <small className="muted">
                        {new Date(m.createdAt).toLocaleDateString('fr-FR')}
                      </small>
                    </td>
                    <td>
                      <b>{m.productName}</b>
                    </td>
                    <td>
                      <span className="bo-pill">{m.type}</span>
                    </td>
                    <td>
                      <b style={{ color: m.delta >= 0 ? '#2F6B5E' : '#b3261e' }}>
                        {m.delta >= 0 ? `+${m.delta}` : m.delta}
                      </b>
                    </td>
                    <td>
                      {m.previousStock} → <b>{m.newStock}</b>
                    </td>
                    <td>
                      <div>{m.reason}</div>
                      <small className="muted">{m.actor}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
