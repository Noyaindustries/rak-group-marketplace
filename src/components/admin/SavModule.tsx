'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Headphones, MessageSquare, ShieldAlert, Tag, X } from 'lucide-react';
import { getBrandOrFallback } from '@/lib/brands';
import { formatFcfa } from '@/lib/pricing';
import type { AdviceStatus, SavTicketStatus } from '@/lib/types';
import type { AdminContextProps } from './AdminShell';

const SAV_STATUSES: SavTicketStatus[] = [
  'Ouvert',
  'Validé',
  'Colis reçu',
  'En cours',
  'Remboursé',
  'Échangé',
  'Résolu',
];

const ADVICE_STATUSES: AdviceStatus[] = ['Nouvelle', 'Contactée', 'Convertie', 'Archivée'];

export function SavModule({
  db,
  brandScope,
  adminFetch,
  refreshDb,
  focusTarget,
  clearFocusTarget,
  notify,
}: AdminContextProps) {
  const [subTab, setSubTab] = useState<'tickets' | 'advice'>('tickets');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [refundAmount, setRefundAmount] = useState(25000);

  useEffect(() => {
    if (subTab === 'advice' && brandScope !== 'all' && brandScope !== 'hair') {
      setSubTab('tickets');
    }
  }, [brandScope, subTab]);

  useEffect(() => {
    if (focusTarget) {
      if (focusTarget.startsWith('SAV-')) {
        setSubTab('tickets');
        setSelectedTicketId(focusTarget);
      } else if (focusTarget.startsWith('ADV-')) {
        setSubTab('advice');
      }
      clearFocusTarget();
    }
  }, [focusTarget, clearFocusTarget]);

  const scopedTickets = useMemo(
    () =>
      db.savTickets.filter(
        (t) => brandScope === 'all' || !t.brand || t.brand === brandScope
      ),
    [db.savTickets, brandScope]
  );

  const selectedTicket = useMemo(
    () => db.savTickets.find((t) => t.id === selectedTicketId) ?? null,
    [db.savTickets, selectedTicketId]
  );

  async function patchTicket(payload: Record<string, unknown>, message: string) {
    const res = await adminFetch('/api/sav', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await refreshDb();
      notify(message);
    }
  }

  async function patchAdvice(payload: Record<string, unknown>, message: string) {
    const res = await adminFetch('/api/advice', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await refreshDb();
      notify(message);
    }
  }

  return (
    <>
      <div className="bo-subtabs">
        <button
          type="button"
          className={`bo-subtab ${subTab === 'tickets' ? 'active' : ''}`}
          onClick={() => setSubTab('tickets')}
        >
          <Headphones size={15} /> Retours &amp; Tickets SAV ({scopedTickets.length})
        </button>
        {(brandScope === 'all' || brandScope === 'hair') && (
          <button
            type="button"
            className={`bo-subtab ${subTab === 'advice' ? 'active' : ''}`}
            onClick={() => setSubTab('advice')}
          >
            <MessageSquare size={15} /> Demandes conseil Rak Hair ({db.adviceRequests.length})
          </button>
        )}
      </div>

      {subTab === 'tickets' && (
        <div className="bo-table-wrap">
          <table className="bo-table">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Commande / Article</th>
                <th>Nature &amp; Motif</th>
                <th>Étiquette / Avoir</th>
                <th>Statut</th>
                <th>Dossier</th>
              </tr>
            </thead>
            <tbody>
              {scopedTickets.map((t) => (
                <tr key={t.id}>
                  <td>
                    <b>{t.id}</b>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {new Date(t.createdAt).toLocaleDateString('fr-FR')}
                    </div>
                  </td>
                  <td>
                    <b>{t.orderNo}</b>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {t.itemName}
                    </div>
                  </td>
                  <td>
                    <div>{t.type}</div>
                    <small className="muted">{t.reason}</small>
                  </td>
                  <td>
                    {t.returnLabelCode && <span className="bo-pill">{t.returnLabelCode}</span>}
                    {t.voucherCode && (
                      <span className="bo-pill ok" style={{ marginLeft: 4 }}>
                        {t.voucherCode}
                      </span>
                    )}
                    {!t.returnLabelCode && !t.voucherCode && <small className="muted">—</small>}
                  </td>
                  <td>
                    <select
                      className="bo-select"
                      value={t.status}
                      onChange={(e) =>
                        patchTicket(
                          { id: t.id, status: e.target.value as SavTicketStatus },
                          `Ticket ${t.id} → ${e.target.value}`
                        )
                      }
                    >
                      {SAV_STATUSES.map((st) => (
                        <option key={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="bo-btn bo-btn-sm"
                      onClick={() => setSelectedTicketId(t.id)}
                    >
                      Traiter
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'advice' && (
        <div style={{ display: 'grid', gap: 14 }}>
          {db.adviceRequests.map((a) => (
            <div key={a.id} className="bo-card" style={{ padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <b>{a.id}</b>
                    <span className="bo-pill" style={{ background: getBrandOrFallback('hair', db.brands).soft, color: getBrandOrFallback('hair', db.brands).color }}>
                      {a.channel}
                    </span>
                    <span className="bo-pill warn">SLA 24 h ouvrées</span>
                  </div>
                  <h4 style={{ fontSize: 22, marginTop: 6 }}>
                    {a.firstName} · {a.productName}
                  </h4>
                  <div className="muted" style={{ fontSize: 13 }}>
                    Occasion : <b>{a.occasion}</b> · Texture : <b>{a.texture}</b>
                  </div>
                  {a.message && (
                    <p style={{ marginTop: 8, fontSize: 13.5, background: 'var(--ivory)', padding: '8px 12px', borderRadius: 10 }}>
                      « {a.message} »
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <select
                    className="bo-select"
                    value={a.status ?? 'Nouvelle'}
                    onChange={(e) =>
                      patchAdvice(
                        { id: a.id, status: e.target.value as AdviceStatus },
                        `Conseil ${a.id} : ${e.target.value}`
                      )
                    }
                  >
                    {ADVICE_STATUSES.map((st) => (
                      <option key={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="bo-form-grid" style={{ marginTop: 12 }}>
                <div className="bo-field">
                  <label>Conseillère assignée</label>
                  <input
                    defaultValue={a.assignedTo ?? 'Fatou · Experte Rak Hair'}
                    onBlur={(e) =>
                      patchAdvice({ id: a.id, assignedTo: e.target.value }, 'Assignation enregistrée.')
                    }
                  />
                </div>
                <div className="bo-field">
                  <label>Produit recommandé</label>
                  <select
                    defaultValue={a.recommendedProductId ?? ''}
                    onChange={(e) =>
                      patchAdvice(
                        { id: a.id, recommendedProductId: e.target.value },
                        'Recommandation enregistrée.'
                      )
                    }
                  >
                    <option value="">Sélectionner…</option>
                    {db.products
                      .filter((p) => p.brand === 'hair')
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="bo-field full">
                  <label>Compte-rendu conseillère</label>
                  <input
                    defaultValue={a.advisorNote ?? ''}
                    placeholder="Notes d’échange WhatsApp / visio…"
                    onBlur={(e) =>
                      patchAdvice({ id: a.id, advisorNote: e.target.value }, 'Note conseillère sauvegardée.')
                    }
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SAV Ticket Workflow Drawer */}
      {selectedTicket && (
        <div className="bo-drawer-backdrop" onClick={() => setSelectedTicketId(null)}>
          <aside className="bo-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="bo-drawer-head">
              <div>
                <div className="eyebrow">Commande {selectedTicket.orderNo}</div>
                <h2 style={{ fontSize: 28 }}>{selectedTicket.id}</h2>
              </div>
              <button
                type="button"
                className="bo-icon-btn"
                onClick={() => setSelectedTicketId(null)}
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bo-drawer-body">
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="eyebrow" style={{ marginBottom: 6 }}>
                  Demande cliente
                </div>
                <b>{selectedTicket.itemName}</b>
                <div style={{ fontSize: 13.5, marginTop: 4 }}>
                  {selectedTicket.type} · Motif : <b>{selectedTicket.reason}</b>
                </div>
                {selectedTicket.comment && (
                  <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
                    « {selectedTicket.comment} »
                  </p>
                )}

                <div
                  style={{
                    marginTop: 12,
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: '#fbf1d6',
                    fontSize: 12.5,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <ShieldAlert size={15} />
                  <span>
                    {selectedTicket.brand
                      ? getBrandOrFallback(selectedTicket.brand, db.brands).returns
                      : 'Vérifier les conditions d’hygiène (14 j scellé pour parfum/perruque, 30 j échange gratuit Mo Sandale).'}
                  </span>
                </div>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    marginTop: 12,
                    fontSize: 13.5,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(selectedTicket.hygieneSealChecked)}
                    onChange={(e) =>
                      patchTicket(
                        { id: selectedTicket.id, hygieneSealChecked: e.target.checked },
                        'Contrôle scellé d’hygiène mis à jour.'
                      )
                    }
                  />
                  Contrôle qualité / scellé d&apos;hygiène vérifié conforme
                </label>
              </div>

              {/* Actions: Etiquette & Avoir */}
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="eyebrow" style={{ marginBottom: 10 }}>
                  Actions workflow (Demande → Validation → Réception → Remboursement / Avoir)
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                  <button
                    type="button"
                    className="bo-btn bo-btn-sm"
                    onClick={() =>
                      patchTicket(
                        { id: selectedTicket.id, generateLabel: true, status: 'Validé' },
                        'Étiquette retour générée et ticket validé.'
                      )
                    }
                  >
                    <CheckCircle2 size={14} /> Générer étiquette retour
                  </button>
                  {selectedTicket.returnLabelCode && (
                    <span className="bo-pill ok">Étiquette : {selectedTicket.returnLabelCode}</span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="number"
                    min={500}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(Number(e.target.value))}
                    style={{
                      width: 130,
                      border: '1px solid var(--line)',
                      borderRadius: 10,
                      padding: '8px 10px',
                    }}
                  />
                  <button
                    type="button"
                    className="bo-btn bo-btn-primary bo-btn-sm"
                    onClick={() =>
                      patchTicket(
                        { id: selectedTicket.id, refundAmount, issueVoucher: true },
                        `Avoir de ${formatFcfa(refundAmount)} créé et lié au ticket.`
                      )
                    }
                  >
                    <Tag size={13} /> Émettre un avoir boutique
                  </button>
                </div>
              </div>

              {/* Conversation Thread */}
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="eyebrow" style={{ marginBottom: 10 }}>
                  Échanges avec la cliente
                </div>
                <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
                  {(selectedTicket.messages ?? []).map((m) => (
                    <div
                      key={m.id}
                      style={{
                        padding: '9px 12px',
                        borderRadius: 12,
                        background: m.role === 'agent' ? '#e2efea' : 'var(--ivory)',
                        fontSize: 13,
                      }}
                    >
                      <b>{m.author}</b>{' '}
                      <small className="muted">
                        · {new Date(m.createdAt).toLocaleString('fr-FR')}
                      </small>
                      <div style={{ marginTop: 3 }}>{m.text}</div>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Répondre à la cliente…"
                    style={{
                      flex: 1,
                      border: '1px solid var(--line)',
                      borderRadius: 10,
                      padding: '9px 12px',
                    }}
                  />
                  <button
                    type="button"
                    className="bo-btn bo-btn-primary bo-btn-sm"
                    onClick={async () => {
                      if (!replyText.trim()) return;
                      await patchTicket(
                        { id: selectedTicket.id, replyMessage: replyText },
                        'Réponse enregistrée dans le dossier SAV.'
                      );
                      setReplyText('');
                    }}
                  >
                    Envoyer
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
