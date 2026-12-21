'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Check,
  Download,
  Gift,
  Printer,
  RotateCcw,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { getBrandOrFallback } from '@/lib/brands';
import { downloadCsv, orderMatchesBrand, toCsv } from '@/lib/admin-helpers';
import { formatFcfa } from '@/lib/pricing';
import type {
  LineFulfillmentStatus,
  Order,
  OrderStatus,
} from '@/lib/types';
import type { AdminContextProps } from './AdminShell';

const STATUS_LABELS: Record<OrderStatus, { label: string; cls: string }> = {
  1: { label: '1 · Payée', cls: 'info' },
  2: { label: '2 · En préparation', cls: 'warn' },
  3: { label: '3 · Expédiée', cls: 'info' },
  4: { label: '4 · Livrée', cls: 'ok' },
  5: { label: '5 · Remboursée / Annulée', cls: 'bad' },
};

const LINE_STATUS_LABELS: Record<LineFulfillmentStatus, string> = {
  pending: 'En attente',
  packed: 'Préparé',
  shipped: 'Expédié',
  refunded: 'Remboursé',
};

export function OrdersModule({
  db,
  brandScope,
  adminFetch,
  refreshDb,
  focusTarget,
  clearFocusTarget,
  notify,
}: AdminContextProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [mixFilter, setMixFilter] = useState<'all' | 'multi' | 'mono'>('all');
  const [payFilter, setPayFilter] = useState<'all' | 'online' | 'cod' | 'cod_pending'>('all');
  const [search, setSearch] = useState('');
  const [selectedOrderNo, setSelectedOrderNo] = useState<string | null>(null);
  const [printMode, setPrintMode] = useState<'picking' | 'invoice' | null>(null);
  const [refundOpen, setRefundOpen] = useState(false);

  // Drawer editable fields
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [refundAmount, setRefundAmount] = useState(0);
  const [refundReason, setRefundReason] = useState('Article endommagé / indisponible');
  const [issueVoucher, setIssueVoucher] = useState(true);

  useEffect(() => {
    if (focusTarget) {
      const match = db.orders.find((o) => o.no === focusTarget);
      if (match) setSelectedOrderNo(match.no);
      clearFocusTarget();
    }
  }, [focusTarget, db.orders, clearFocusTarget]);

  const selectedOrder = useMemo(
    () => db.orders.find((o) => o.no === selectedOrderNo) ?? null,
    [db.orders, selectedOrderNo]
  );

  useEffect(() => {
    if (selectedOrder) {
      setCarrier(selectedOrder.carrier ?? '');
      setTrackingNumber(selectedOrder.trackingNumber ?? '');
      setInternalNote(selectedOrder.internalNote ?? '');
      setRefundAmount(selectedOrder.total);
    }
  }, [selectedOrder]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.orders.filter((o) => {
      if (!orderMatchesBrand(o, brandScope)) return false;
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (mixFilter === 'multi' && o.breakdown.length < 2) return false;
      if (mixFilter === 'mono' && o.breakdown.length > 1) return false;
      if (payFilter === 'online' && o.isCod) return false;
      if (payFilter === 'cod' && !o.isCod) return false;
      if (
        payFilter === 'cod_pending' &&
        (!o.isCod || o.paymentStatus === 'cod_collected' || o.status === 5)
      ) {
        return false;
      }
      if (q) {
        const hay = `${o.no} ${o.customerName} ${o.email} ${o.city} ${o.pay} ${o.deliveryNote ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.orders, brandScope, statusFilter, mixFilter, payFilter, search]);

  async function patchOrder(no: string, payload: Record<string, unknown>, message: string) {
    const res = await adminFetch(`/api/orders/${no}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await refreshDb();
      notify(message);
    } else {
      notify('Erreur lors de la mise à jour de la commande.');
    }
  }

  function exportOrdersCsv() {
    const headers = [
      'Numéro',
      'Date',
      'Cliente',
      'Email',
      'Ville',
      'Mode livraison',
      'Paiement',
      'Marques',
      'Sous-total',
      'Remise Look',
      'Remise Promo',
      'Livraison',
      'Total TTC',
      'Statut',
      'Statut paiement',
      'Note livreur',
      'Suivi',
    ];
    const rows = filteredOrders.map((o) => [
      o.no,
      o.date,
      o.customerName,
      o.email,
      `${o.city} (${o.country})`,
      o.ship,
      o.pay,
      o.breakdown.map((b) => `${getBrandOrFallback(b.brand, db.brands).name}:${b.net}`).join(' | '),
      o.subTotal,
      o.lookDiscount,
      o.promoDiscount,
      o.shippingCost,
      o.total,
      STATUS_LABELS[o.status].label,
      o.isCod
        ? o.paymentStatus === 'cod_collected'
          ? 'Encaissée à la livraison'
          : 'À encaisser à la livraison'
        : o.status === 5
          ? 'Remboursée'
          : 'Payée en ligne',
      o.deliveryNote ?? '',
      o.trackingNumber ?? '',
    ]);
    downloadCsv('rak-group-commandes.csv', toCsv(headers, rows));
    notify('Export CSV des commandes téléchargé.');
  }

  async function submitRefund(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrder || refundAmount <= 0) return;
    await patchOrder(
      selectedOrder.no,
      { refund: { amount: refundAmount, reason: refundReason, issueVoucher } },
      issueVoucher
        ? `Avoir de ${formatFcfa(refundAmount)} créé pour ${selectedOrder.no}.`
        : `Remboursement de ${formatFcfa(refundAmount)} enregistré.`
    );
    setRefundOpen(false);
  }

  return (
    <>
      <div className="bo-toolbar">
        <div className="bo-toolbar-group">
          <button
            type="button"
            className={`bo-chip ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            Toutes ({db.orders.filter((o) => orderMatchesBrand(o, brandScope)).length})
          </button>
          {([1, 2, 3, 4, 5] as OrderStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              className={`bo-chip ${statusFilter === st ? 'active' : ''}`}
              onClick={() => setStatusFilter(st)}
            >
              {STATUS_LABELS[st].label}
            </button>
          ))}
        </div>

        <div className="bo-toolbar-group">
          <select
            className="bo-select"
            value={payFilter}
            onChange={(e) =>
              setPayFilter(e.target.value as 'all' | 'online' | 'cod' | 'cod_pending')
            }
          >
            <option value="all">Tous les paiements</option>
            <option value="online">Payées en ligne</option>
            <option value="cod">Paiement à la livraison (COD)</option>
            <option value="cod_pending">À encaisser livreur</option>
          </select>
          <select
            className="bo-select"
            value={mixFilter}
            onChange={(e) => setMixFilter(e.target.value as 'all' | 'multi' | 'mono')}
          >
            <option value="all">Mono &amp; Multi-marques</option>
            <option value="multi">Multi-marques (Look)</option>
            <option value="mono">Mono-marque</option>
          </select>
          <div className="bo-search-box">
            <Search size={14} color="#7A6F66" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="N°, cliente, ville…"
            />
          </div>
          <button type="button" className="bo-btn bo-btn-sm" onClick={exportOrdersCsv}>
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      <div className="bo-table-wrap">
        <table className="bo-table">
          <thead>
            <tr>
              <th>Commande</th>
              <th>Cliente</th>
              <th>Ventilation marques</th>
              <th>Livraison &amp; Suivi</th>
              <th>Total TTC</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredOrders.map((o) => (
              <tr key={o.no}>
                <td>
                  <button
                    type="button"
                    className="link"
                    style={{ fontWeight: 600, fontSize: 14 }}
                    onClick={() => setSelectedOrderNo(o.no)}
                  >
                    {o.no}
                  </button>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {o.date}
                  </div>
                  {o.giftWrap && (
                    <span className="bo-pill warn" style={{ marginTop: 4 }}>
                      <Gift size={11} /> Cadeau
                    </span>
                  )}
                </td>
                <td>
                  <b>{o.customerName}</b>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {o.city} · {o.pay}
                  </div>
                  {o.isCod && o.status !== 5 && (
                    <span
                      className={`bo-pill ${o.paymentStatus === 'cod_collected' ? 'ok' : 'warn'}`}
                      style={{ marginTop: 4 }}
                    >
                      <Banknote size={11} />{' '}
                      {o.paymentStatus === 'cod_collected'
                        ? 'Encaissée livreur'
                        : 'À encaisser livraison'}
                    </span>
                  )}
                </td>
                <td>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {o.breakdown.map((b) => (
                      <span
                        key={b.brand}
                        className="bo-pill"
                        style={{
                          background: getBrandOrFallback(b.brand, db.brands).soft,
                          color: getBrandOrFallback(b.brand, db.brands).color,
                        }}
                      >
                        {getBrandOrFallback(b.brand, db.brands).name} · {formatFcfa(b.net)}
                      </span>
                    ))}
                  </div>
                </td>
                <td>
                  <div style={{ fontSize: 12.5 }}>{o.ship}</div>
                  <small className="muted">
                    {o.carrier ? `${o.carrier} · ` : ''}
                    {o.trackingNumber || 'Suivi non renseigné'}
                  </small>
                </td>
                <td>
                  <b>{formatFcfa(o.total)}</b>
                  {(o.lookDiscount > 0 || o.promoDiscount > 0) && (
                    <div className="muted" style={{ fontSize: 11.5 }}>
                      Remise −{formatFcfa(o.lookDiscount + o.promoDiscount)}
                    </div>
                  )}
                </td>
                <td>
                  <select
                    className="bo-select"
                    value={o.status}
                    onChange={(e) =>
                      patchOrder(
                        o.no,
                        { status: Number(e.target.value) as OrderStatus },
                        `Statut ${o.no} mis à jour.`
                      )
                    }
                  >
                    {([1, 2, 3, 4, 5] as OrderStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st].label}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <button
                    type="button"
                    className="bo-btn bo-btn-sm"
                    onClick={() => setSelectedOrderNo(o.no)}
                  >
                    Détails &amp; colis
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Order Logistics Drawer */}
      {selectedOrder && (
        <div className="bo-drawer-backdrop" onClick={() => setSelectedOrderNo(null)}>
          <aside className="bo-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="bo-drawer-head">
              <div>
                <div className="eyebrow">Commande &amp; Expédition multi-marques</div>
                <h2 style={{ fontSize: 28 }}>{selectedOrder.no}</h2>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="bo-btn bo-btn-sm"
                  onClick={() => setPrintMode('picking')}
                >
                  <Printer size={14} /> Bon de préparation
                </button>
                <button
                  type="button"
                  className="bo-btn bo-btn-sm"
                  onClick={() => setPrintMode('invoice')}
                >
                  <Printer size={14} /> Facture
                </button>
                <button
                  type="button"
                  className="bo-icon-btn"
                  onClick={() => setSelectedOrderNo(null)}
                  aria-label="Fermer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="bo-drawer-body">
              {/* Customer & Gift info */}
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="bo-grid-2" style={{ gap: 12 }}>
                  <div>
                    <div className="eyebrow">Cliente &amp; livraison</div>
                    <b style={{ fontSize: 15 }}>{selectedOrder.customerName}</b>
                    <div className="muted" style={{ fontSize: 13 }}>
                      {selectedOrder.email} · {selectedOrder.phone}
                    </div>
                    <div style={{ fontSize: 13, marginTop: 4 }}>
                      {selectedOrder.address}, {selectedOrder.city}, {selectedOrder.country}
                    </div>
                  </div>
                  <div>
                    <div className="eyebrow">Paiement &amp; remises</div>
                    <div style={{ fontSize: 13 }}>
                      Moyen : <b>{selectedOrder.pay}</b>
                    </div>
                    {selectedOrder.isCod && (
                      <div style={{ marginTop: 6, marginBottom: 6, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span
                          className={`bo-pill ${
                            selectedOrder.paymentStatus === 'cod_collected' ? 'ok' : 'warn'
                          }`}
                        >
                          <Banknote size={11} />{' '}
                          {selectedOrder.paymentStatus === 'cod_collected'
                            ? 'Encaissée à la livraison'
                            : `À encaisser : ${formatFcfa(selectedOrder.total)}`}
                        </span>
                        {selectedOrder.status !== 5 && (
                          <button
                            type="button"
                            className={`bo-btn bo-btn-sm ${
                              selectedOrder.paymentStatus === 'cod_collected' ? '' : 'bo-btn-primary'
                            }`}
                            onClick={() =>
                              patchOrder(
                                selectedOrder.no,
                                {
                                  paymentStatus:
                                    selectedOrder.paymentStatus === 'cod_collected'
                                      ? 'cod_pending'
                                      : 'cod_collected',
                                },
                                selectedOrder.paymentStatus === 'cod_collected'
                                  ? `Commande ${selectedOrder.no} remise en attente d’encaissement.`
                                  : `Encaissement livreur confirmé pour ${selectedOrder.no}.`
                              )
                            }
                          >
                            <Check size={12} />{' '}
                            {selectedOrder.paymentStatus === 'cod_collected'
                              ? 'Remettre à encaisser'
                              : 'Confirmer encaissement livreur'}
                          </button>
                        )}
                      </div>
                    )}
                    {selectedOrder.codFee ? (
                      <div style={{ fontSize: 13 }}>
                        Frais COD : <b>{formatFcfa(selectedOrder.codFee)}</b>
                      </div>
                    ) : null}
                    <div style={{ fontSize: 13 }}>
                      Look complet : <b>−{formatFcfa(selectedOrder.lookDiscount)}</b>
                    </div>
                    <div style={{ fontSize: 13 }}>
                      Promo {selectedOrder.promoCodeUsed || ''} : <b>−{formatFcfa(selectedOrder.promoDiscount)}</b>
                    </div>
                    {selectedOrder.voucherCode && (
                      <div className="bo-pill ok" style={{ marginTop: 4 }}>
                        Avoir généré : {selectedOrder.voucherCode}
                      </div>
                    )}
                  </div>
                </div>
                {selectedOrder.deliveryNote && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: '#F4FAF8',
                      border: '1px solid rgba(47, 107, 94, 0.22)',
                      fontSize: 13,
                    }}
                  >
                    <b>
                      <Truck size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                      Instructions livreur (COD) :
                    </b>{' '}
                    « {selectedOrder.deliveryNote} »
                  </div>
                )}
                {selectedOrder.giftWrap && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: '#fbf1d6',
                      fontSize: 13,
                    }}
                  >
                    <b>
                      <Gift size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                      Emballage cadeau activé — Masquer les prix sur le bon de livraison !
                    </b>
                    {selectedOrder.giftMessage && (
                      <div style={{ marginTop: 4 }}>
                        « {selectedOrder.giftMessage} »
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Partial fulfillment per line */}
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="eyebrow" style={{ marginBottom: 8 }}>
                  Préparation &amp; expédition partielle par ligne
                </div>
                <div style={{ display: 'grid', gap: 10 }}>
                  {selectedOrder.items.map((item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: 'var(--ivory)',
                      }}
                    >
                      <div>
                        <span
                          className="bo-pill"
                          style={{
                            background: getBrandOrFallback(item.brand, db.brands).soft,
                            color: getBrandOrFallback(item.brand, db.brands).color,
                            marginRight: 6,
                          }}
                        >
                          {getBrandOrFallback(item.brand, db.brands).name}
                        </span>
                        <b>{item.name}</b>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {item.label} · Qté {item.qty} · {formatFcfa(item.price * item.qty)}
                        </div>
                      </div>
                      <select
                        className="bo-select"
                        value={item.fulfillmentStatus ?? 'pending'}
                        onChange={(e) =>
                          patchOrder(
                            selectedOrder.no,
                            {
                              itemFulfillment: {
                                index: idx,
                                status: e.target.value as LineFulfillmentStatus,
                              },
                            },
                            `Ligne « ${item.name} » mise à jour.`
                          )
                        }
                      >
                        {(Object.keys(LINE_STATUS_LABELS) as LineFulfillmentStatus[]).map((st) => (
                          <option key={st} value={st}>
                            {LINE_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Carrier & Tracking */}
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="eyebrow" style={{ marginBottom: 10 }}>
                  <Truck size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Transporteur &amp; notes internes
                </div>
                <div className="bo-form-grid">
                  <div className="bo-field">
                    <label>Transporteur</label>
                    <input
                      value={carrier}
                      onChange={(e) => setCarrier(e.target.value)}
                      placeholder="Chronopost CI, DHL, Colissimo…"
                    />
                  </div>
                  <div className="bo-field">
                    <label>Numéro de suivi</label>
                    <input
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder="RG-CI-..."
                    />
                  </div>
                  <div className="bo-field full">
                    <label>Note logistique / SAV interne</label>
                    <textarea
                      rows={2}
                      value={internalNote}
                      onChange={(e) => setInternalNote(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="bo-btn bo-btn-primary bo-btn-sm"
                    onClick={() =>
                      patchOrder(
                        selectedOrder.no,
                        { carrier, trackingNumber, internalNote },
                        'Suivi et note enregistrés.'
                      )
                    }
                  >
                    Enregistrer la logistique
                  </button>
                  <button
                    type="button"
                    className="bo-btn bo-btn-danger bo-btn-sm"
                    onClick={() => setRefundOpen(true)}
                  >
                    <RotateCcw size={13} /> Rembourser / Émettre un avoir
                  </button>
                </div>
              </div>

              {/* Brand Revenue Breakdown */}
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="eyebrow" style={{ marginBottom: 8 }}>
                  Ventilation comptable de la commande
                </div>
                <table className="bo-table">
                  <thead>
                    <tr>
                      <th>Marque</th>
                      <th>Brut</th>
                      <th>Remise proratisée</th>
                      <th>Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.breakdown.map((b) => (
                      <tr key={b.brand}>
                        <td style={{ color: getBrandOrFallback(b.brand, db.brands).color, fontWeight: 600 }}>
                          {getBrandOrFallback(b.brand, db.brands).name}
                        </td>
                        <td>{formatFcfa(b.gross)}</td>
                        <td>−{formatFcfa(b.discountShare)}</td>
                        <td>
                          <b>{formatFcfa(b.net)}</b>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Refund / Voucher Modal */}
      {refundOpen && selectedOrder && (
        <div className="bo-modal-backdrop" onClick={() => setRefundOpen(false)}>
          <form
            className="bo-modal"
            style={{ width: 'min(480px, 100%)' }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={submitRefund}
          >
            <div className="bo-card-head">
              <h3>Remboursement · {selectedOrder.no}</h3>
              <button type="button" onClick={() => setRefundOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="bo-form-grid">
              <div className="bo-field full">
                <label>Montant (FCFA)</label>
                <input
                  type="number"
                  min={1}
                  max={selectedOrder.total}
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(Number(e.target.value))}
                />
              </div>
              <div className="bo-field full">
                <label>Motif</label>
                <input
                  required
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                />
              </div>
              <div className="bo-field full">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, textTransform: 'none', letterSpacing: 0 }}>
                  <input
                    type="checkbox"
                    checked={issueVoucher}
                    onChange={(e) => setIssueVoucher(e.target.checked)}
                  />
                  Générer automatiquement un code avoir utilisable en boutique
                </label>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="bo-btn" onClick={() => setRefundOpen(false)}>
                Annuler
              </button>
              <button type="submit" className="bo-btn bo-btn-danger">
                Confirmer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Picking List / Invoice Modal */}
      {printMode && selectedOrder && (
        <div className="bo-modal-backdrop" onClick={() => setPrintMode(null)}>
          <div className="bo-modal bo-printable" onClick={(e) => e.stopPropagation()}>
            <div className="bo-card-head bo-no-print">
              <h3>
                {printMode === 'picking'
                  ? 'Bon de préparation entrepôt'
                  : 'Facture client Rak Group'}
              </h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="bo-btn bo-btn-primary bo-btn-sm"
                  onClick={() => window.print()}
                >
                  <Printer size={14} /> Imprimer / PDF
                </button>
                <button type="button" className="bo-btn bo-btn-sm" onClick={() => setPrintMode(null)}>
                  Fermer
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid var(--ink)', paddingBottom: 14, marginBottom: 18 }}>
              <div>
                <h2 style={{ fontSize: 30, letterSpacing: '0.14em' }}>RAK GROUP</h2>
                <div className="muted" style={{ fontSize: 12 }}>
                  L&apos;allure de la tête aux pieds · Rak&apos;Essence · Rak Hair · Mo Sandale
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <b>{printMode === 'picking' ? 'BON DE PRÉPARATION' : 'FACTURE'}</b>
                <div>{selectedOrder.no}</div>
                <small className="muted">{selectedOrder.date}</small>
              </div>
            </div>

            <div className="bo-invoice-meta-grid">
              <div>
                <div className="eyebrow">Destinataire</div>
                <b>{selectedOrder.customerName}</b>
                <div>{selectedOrder.address}</div>
                <div>
                  {selectedOrder.city}, {selectedOrder.country}
                </div>
                <div>{selectedOrder.phone}</div>
              </div>
              <div>
                <div className="eyebrow">Expédition</div>
                <div>Mode : {selectedOrder.ship}</div>
                <div>Transporteur : {selectedOrder.carrier || 'Entrepôt central'}</div>
                {selectedOrder.giftWrap && (
                  <div style={{ marginTop: 6, fontWeight: 600 }}>
                    ★ Colis cadeau — Prix masqués sur bordereau
                  </div>
                )}
                {selectedOrder.isCod && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1.5px solid #2F6B5E',
                      background: '#F4FAF8',
                      fontWeight: 600,
                      fontSize: 12.5,
                    }}
                  >
                    {selectedOrder.paymentStatus === 'cod_collected'
                      ? `✓ ENCAISSÉE À LA LIVRAISON (${selectedOrder.pay})`
                      : `★ PAIEMENT À LA LIVRAISON — MONTANT À ENCAISSER : ${formatFcfa(selectedOrder.total)} (${selectedOrder.pay})`}
                    {selectedOrder.deliveryNote && (
                      <div style={{ fontWeight: 400, marginTop: 3 }}>
                        Instructions livreur : {selectedOrder.deliveryNote}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <table className="bo-table" style={{ border: '1px solid var(--line)' }}>
              <thead>
                <tr>
                  <th>Univers</th>
                  <th>Produit</th>
                  <th>Variante</th>
                  <th>Qté</th>
                  {!(printMode === 'picking' && selectedOrder.giftWrap) && <th>Montant</th>}
                </tr>
              </thead>
              <tbody>
                {selectedOrder.items.map((item, idx) => (
                  <tr key={idx}>
                    <td>{getBrandOrFallback(item.brand, db.brands).name}</td>
                    <td>
                      <b>{item.name}</b>
                    </td>
                    <td>{item.label}</td>
                    <td>{item.qty}</td>
                    {!(printMode === 'picking' && selectedOrder.giftWrap) && (
                      <td>{formatFcfa(item.price * item.qty)}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>

            {!(printMode === 'picking' && selectedOrder.giftWrap) && (
              <div style={{ marginTop: 18, textAlign: 'right', display: 'grid', gap: 4 }}>
                <div>Sous-total : {formatFcfa(selectedOrder.subTotal)}</div>
                {selectedOrder.lookDiscount > 0 && (
                  <div>Remise Look complet : −{formatFcfa(selectedOrder.lookDiscount)}</div>
                )}
                {selectedOrder.promoDiscount > 0 && (
                  <div>Remise code promo : −{formatFcfa(selectedOrder.promoDiscount)}</div>
                )}
                <div>Livraison : {selectedOrder.shippingCost ? formatFcfa(selectedOrder.shippingCost) : 'Offerte'}</div>
                {selectedOrder.codFee ? (
                  <div>Frais paiement à la livraison : {formatFcfa(selectedOrder.codFee)}</div>
                ) : null}
                <div style={{ fontSize: 18, fontWeight: 600, marginTop: 6 }}>
                  {selectedOrder.isCod && selectedOrder.paymentStatus !== 'cod_collected'
                    ? `À encaisser à la livraison (${selectedOrder.pay}) : `
                    : `Total TTC (${selectedOrder.pay}) : `}
                  {formatFcfa(selectedOrder.total)}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
