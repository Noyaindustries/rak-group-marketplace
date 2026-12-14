'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Crown, Download, Plus, Search, ShieldCheck, Sparkles, X } from 'lucide-react';
import { getBrandOrFallback } from '@/lib/brands';
import { downloadCsv, toCsv } from '@/lib/admin-helpers';
import { formatFcfa } from '@/lib/pricing';
import type { BeautyProfile, BrandId, CrmCustomer, CustomerSegment } from '@/lib/types';
import type { AdminContextProps } from './AdminShell';

const SEGMENTS: CustomerSegment[] = [
  'VIP Multi-marques',
  'Événement',
  'Fidèle Mono-marque',
  'Nouvelle',
  'À réactiver',
];

const BEAUTY_OPTIONS = {
  olfactoryFamilies: ['Orientale', 'Florale', 'Boisée', 'Gourmande'],
  hairTexture: ['Lisses', 'Ondulés', 'Bouclés', 'Crépus / Kinky'],
  hairLength: ['Court (10–14")', 'Mi-long (16–18")', 'Long (20–24")'],
  shoeSize: ['36', '37', '38', '39', '40', '41', '42'],
  occasions: ['Quotidien', 'Mariage', 'Soirée', 'Vacances', 'Cadeaux'],
};

function loyaltyTier(points: number): { name: string; cls: string } {
  if (points >= 1500) return { name: 'Privé Rak', cls: 'warn' };
  if (points >= 800) return { name: 'Or', cls: 'ok' };
  return { name: 'Bronze', cls: '' };
}

export function CustomersModule({
  db,
  adminFetch,
  refreshDb,
  focusTarget,
  clearFocusTarget,
  notify,
}: AdminContextProps) {
  const [segmentFilter, setSegmentFilter] = useState<'all' | CustomerSegment>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [loyaltyDelta, setLoyaltyDelta] = useState(100);
  const [loyaltyReason, setLoyaltyReason] = useState('Geste fidélité');
  const [notesDraft, setNotesDraft] = useState('');

  const [newCustomer, setNewCustomer] = useState({
    fullName: '',
    email: '',
    phone: '',
    city: 'Abidjan',
    country: "Côte d'Ivoire",
    segment: 'Nouvelle' as CustomerSegment,
  });

  useEffect(() => {
    if (focusTarget) {
      const c = db.customers.find((cust) => cust.id === focusTarget);
      if (c) setSelectedId(c.id);
      clearFocusTarget();
    }
  }, [focusTarget, db.customers, clearFocusTarget]);

  const customerStats = useMemo(() => {
    const map = new Map<string, { orderCount: number; ltv: number; brands: BrandId[] }>();
    for (const o of db.orders) {
      if (o.status === 5) continue;
      const key = o.email.toLowerCase();
      const prev = map.get(key) ?? { orderCount: 0, ltv: 0, brands: [] };
      const brandSet = new Set<BrandId>(prev.brands);
      o.breakdown.forEach((b) => brandSet.add(b.brand));
      map.set(key, {
        orderCount: prev.orderCount + 1,
        ltv: prev.ltv + o.total,
        brands: Array.from(brandSet),
      });
    }
    return map;
  }, [db.orders]);

  const selectedCustomer = useMemo(
    () => db.customers.find((c) => c.id === selectedId) ?? null,
    [db.customers, selectedId]
  );

  useEffect(() => {
    if (selectedCustomer) {
      setNotesDraft(selectedCustomer.notes);
    }
  }, [selectedCustomer]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.customers.filter((c) => {
      if (segmentFilter !== 'all' && c.segment !== segmentFilter) return false;
      if (q) {
        const hay = `${c.fullName} ${c.email} ${c.city} ${c.segment}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.customers, segmentFilter, search]);

  async function patchCustomer(id: string, payload: Record<string, unknown>, message: string) {
    const res = await adminFetch('/api/customers', {
      method: 'PATCH',
      body: JSON.stringify({ id, ...payload }),
    });
    if (res.ok) {
      await refreshDb();
      notify(message);
    }
  }

  async function createCustomer(e: React.FormEvent) {
    e.preventDefault();
    const res = await adminFetch('/api/customers', {
      method: 'POST',
      body: JSON.stringify(newCustomer),
    });
    if (res.ok) {
      await refreshDb();
      setCreateOpen(false);
      setNewCustomer({ ...newCustomer, fullName: '', email: '', phone: '' });
      notify('Fiche cliente créée.');
    }
  }

  function exportCustomersCsv() {
    const headers = ['Nom', 'Email', 'Téléphone', 'Ville', 'Pays', 'Segment', 'Points fidélité', 'Commandes', 'LTV (FCFA)'];
    const rows = filteredCustomers.map((c) => {
      const st = customerStats.get(c.email.toLowerCase()) ?? { orderCount: 0, ltv: 0 };
      return [
        c.fullName,
        c.email,
        c.phone,
        c.city,
        c.country,
        c.segment,
        c.loyaltyPoints,
        st.orderCount,
        st.ltv,
      ];
    });
    downloadCsv('rak-group-clientes-crm.csv', toCsv(headers, rows));
    notify('Base CRM exportée en CSV.');
  }

  function exportRgpdJson(c: CrmCustomer) {
    const orders = db.orders.filter((o) => o.email.toLowerCase() === c.email.toLowerCase());
    const blob = new Blob([JSON.stringify({ customer: c, orders }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rgpd-${c.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Export RGPD généré.');
  }

  function toggleBeautyTag(c: CrmCustomer, field: keyof BeautyProfile, val: string) {
    const current = c.beautyProfile[field];
    const updated = current.includes(val) ? current.filter((x) => x !== val) : [...current, val];
    patchCustomer(
      c.id,
      { patch: { beautyProfile: { ...c.beautyProfile, [field]: updated } } },
      'Profil beauté mis à jour.'
    );
  }

  return (
    <>
      <div className="bo-kpi-grid">
        <div className="bo-kpi">
          <span className="eyebrow">Base clientes CRM</span>
          <b>{db.customers.length}</b>
          <div className="bo-kpi-sub">Compte unique Rak Group</div>
        </div>
        <div className="bo-kpi">
          <span className="eyebrow">VIP Multi-marques</span>
          <b>{db.customers.filter((c) => c.segment === 'VIP Multi-marques').length}</b>
          <div className="bo-kpi-sub">Achats ≥ 2 univers</div>
        </div>
        <div className="bo-kpi">
          <span className="eyebrow">Opt-in Newsletter</span>
          <b>{db.customers.filter((c) => c.consents.newsletter).length}</b>
          <div className="bo-kpi-sub">Consentements RGPD actifs</div>
        </div>
        <div className="bo-kpi">
          <span className="eyebrow">Points en circulation</span>
          <b>{db.customers.reduce((s, c) => s + c.loyaltyPoints, 0).toLocaleString('fr-FR')}</b>
          <div className="bo-kpi-sub">Programme fidélité commun</div>
        </div>
      </div>

      <div className="bo-toolbar">
        <div className="bo-toolbar-group">
          <button
            type="button"
            className={`bo-chip ${segmentFilter === 'all' ? 'active' : ''}`}
            onClick={() => setSegmentFilter('all')}
          >
            Tous ({db.customers.length})
          </button>
          {SEGMENTS.map((seg) => (
            <button
              key={seg}
              type="button"
              className={`bo-chip ${segmentFilter === seg ? 'active' : ''}`}
              onClick={() => setSegmentFilter(seg)}
            >
              {seg}
            </button>
          ))}
        </div>
        <div className="bo-toolbar-group">
          <div className="bo-search-box">
            <Search size={14} color="#7A6F66" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nom, e-mail, ville…"
            />
          </div>
          <button type="button" className="bo-btn bo-btn-sm" onClick={exportCustomersCsv}>
            <Download size={14} /> Export CSV
          </button>
          <button
            type="button"
            className="bo-btn bo-btn-primary bo-btn-sm"
            onClick={() => setCreateOpen(true)}
          >
            <Plus size={14} /> Nouvelle cliente
          </button>
        </div>
      </div>

      <div className="bo-table-wrap">
        <table className="bo-table">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Segment</th>
              <th>Univers achetés</th>
              <th>Commandes &amp; LTV</th>
              <th>Fidélité</th>
              <th>Profil beauté</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredCustomers.map((c) => {
              const st = customerStats.get(c.email.toLowerCase()) ?? {
                orderCount: 0,
                ltv: 0,
                brands: [] as BrandId[],
              };
              const tier = loyaltyTier(c.loyaltyPoints);
              return (
                <tr key={c.id}>
                  <td>
                    <b>{c.fullName}</b>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {c.email} · {c.city}
                    </div>
                  </td>
                  <td>
                    <span className="bo-pill">{c.segment}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {st.brands.length === 0 ? (
                        <small className="muted">Prospect</small>
                      ) : (
                        st.brands.map((b) => (
                          <span
                            key={b}
                            className="bo-pill"
                            style={{
                              background: getBrandOrFallback(b, db.brands).soft,
                              color: getBrandOrFallback(b, db.brands).color,
                            }}
                          >
                            {getBrandOrFallback(b, db.brands).name}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td>
                    <b>{formatFcfa(st.ltv)}</b>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {st.orderCount} commande(s)
                    </div>
                  </td>
                  <td>
                    <span className={`bo-pill ${tier.cls}`}>
                      <Crown size={11} /> {tier.name} · {c.loyaltyPoints} pts
                    </span>
                  </td>
                  <td style={{ fontSize: 12 }}>
                    {c.beautyProfile.shoeSize[0] ? `P.${c.beautyProfile.shoeSize[0]}` : ''} ·{' '}
                    {c.beautyProfile.olfactoryFamilies[0] || '—'}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="bo-btn bo-btn-sm"
                      onClick={() => setSelectedId(c.id)}
                    >
                      Fiche 360°
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Customer 360 Drawer */}
      {selectedCustomer && (
        <div className="bo-drawer-backdrop" onClick={() => setSelectedId(null)}>
          <aside className="bo-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="bo-drawer-head">
              <div>
                <div className="eyebrow">Fiche cliente</div>
                <h2 style={{ fontSize: 28 }}>{selectedCustomer.fullName}</h2>
              </div>
              <button
                type="button"
                className="bo-icon-btn"
                onClick={() => setSelectedId(null)}
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bo-drawer-body">
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="bo-form-grid">
                  <div>
                    <div className="eyebrow">Coordonnées</div>
                    <div>{selectedCustomer.email}</div>
                    <div>{selectedCustomer.phone || 'Téléphone non renseigné'}</div>
                    <div className="muted">
                      {selectedCustomer.city}, {selectedCustomer.country}
                    </div>
                  </div>
                  <div className="bo-field">
                    <label>Segment CRM</label>
                    <select
                      value={selectedCustomer.segment}
                      onChange={(e) =>
                        patchCustomer(
                          selectedCustomer.id,
                          { patch: { segment: e.target.value as CustomerSegment } },
                          'Segment mis à jour.'
                        )
                      }
                    >
                      {SEGMENTS.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Loyalty */}
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="eyebrow" style={{ marginBottom: 8 }}>
                  <Crown size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Programme de fidélité ({selectedCustomer.loyaltyPoints} pts · Palier{' '}
                  {loyaltyTier(selectedCustomer.loyaltyPoints).name})
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="number"
                    value={loyaltyDelta}
                    onChange={(e) => setLoyaltyDelta(Number(e.target.value))}
                    style={{
                      width: 100,
                      border: '1px solid var(--line)',
                      borderRadius: 10,
                      padding: '8px 10px',
                    }}
                  />
                  <input
                    value={loyaltyReason}
                    onChange={(e) => setLoyaltyReason(e.target.value)}
                    placeholder="Motif…"
                    style={{
                      flex: 1,
                      minWidth: 150,
                      border: '1px solid var(--line)',
                      borderRadius: 10,
                      padding: '8px 10px',
                    }}
                  />
                  <button
                    type="button"
                    className="bo-btn bo-btn-primary bo-btn-sm"
                    onClick={() =>
                      patchCustomer(
                        selectedCustomer.id,
                        { loyaltyDelta, loyaltyReason },
                        'Points de fidélité crédités.'
                      )
                    }
                  >
                    Appliquer
                  </button>
                </div>
              </div>

              {/* Beauty Profile */}
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="eyebrow" style={{ marginBottom: 10 }}>
                  <Sparkles size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Profil beauté (personnalisation des recommandations)
                </div>
                {(
                  [
                    ['Familles olfactives', 'olfactoryFamilies'],
                    ['Textures capillaires', 'hairTexture'],
                    ['Longueurs préférées', 'hairLength'],
                    ['Pointure habituelle', 'shoeSize'],
                    ['Occasions', 'occasions'],
                  ] as const
                ).map(([label, field]) => (
                  <div key={field} style={{ marginBottom: 10 }}>
                    <div className="muted" style={{ fontSize: 12, marginBottom: 4 }}>
                      {label}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {BEAUTY_OPTIONS[field].map((opt) => {
                        const on = selectedCustomer.beautyProfile[field].includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            className={`bo-chip ${on ? 'active' : ''}`}
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={() => toggleBeautyTag(selectedCustomer, field, opt)}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Notes & RGPD */}
              <div className="bo-card" style={{ padding: 16 }}>
                <div className="eyebrow" style={{ marginBottom: 8 }}>
                  <ShieldCheck size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Notes conseillère &amp; Consentements RGPD
                </div>
                <div className="bo-field" style={{ marginBottom: 10 }}>
                  <textarea
                    rows={2}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 12 }}>
                  {(
                    [
                      ['newsletter', 'Newsletter'],
                      ['sms', 'Suivi SMS'],
                      ['profiling', 'Personnalisation'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                      <input
                        type="checkbox"
                        checked={selectedCustomer.consents[key]}
                        onChange={(e) =>
                          patchCustomer(
                            selectedCustomer.id,
                            {
                              patch: {
                                consents: {
                                  ...selectedCustomer.consents,
                                  [key]: e.target.checked,
                                },
                              },
                            },
                            'Consentement RGPD mis à jour.'
                          )
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="bo-btn bo-btn-primary bo-btn-sm"
                    onClick={() =>
                      patchCustomer(
                        selectedCustomer.id,
                        { patch: { notes: notesDraft } },
                        'Note CRM enregistrée.'
                      )
                    }
                  >
                    Enregistrer la note
                  </button>
                  <button
                    type="button"
                    className="bo-btn bo-btn-sm"
                    onClick={() => exportRgpdJson(selectedCustomer)}
                  >
                    <Download size={13} /> Export données RGPD (JSON)
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Modal New Customer */}
      {createOpen && (
        <div className="bo-modal-backdrop" onClick={() => setCreateOpen(false)}>
          <form className="bo-modal" onClick={(e) => e.stopPropagation()} onSubmit={createCustomer}>
            <div className="bo-card-head">
              <h3>Nouvelle fiche cliente</h3>
              <button type="button" onClick={() => setCreateOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="bo-form-grid">
              <div className="bo-field">
                <label>Nom complet</label>
                <input
                  required
                  value={newCustomer.fullName}
                  onChange={(e) => setNewCustomer({ ...newCustomer, fullName: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>E-mail</label>
                <input
                  type="email"
                  required
                  value={newCustomer.email}
                  onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>Téléphone</label>
                <input
                  value={newCustomer.phone}
                  onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>Segment</label>
                <select
                  value={newCustomer.segment}
                  onChange={(e) =>
                    setNewCustomer({
                      ...newCustomer,
                      segment: e.target.value as CustomerSegment,
                    })
                  }
                >
                  {SEGMENTS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="bo-field">
                <label>Ville</label>
                <input
                  value={newCustomer.city}
                  onChange={(e) => setNewCustomer({ ...newCustomer, city: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>Pays</label>
                <input
                  value={newCustomer.country}
                  onChange={(e) => setNewCustomer({ ...newCustomer, country: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="bo-btn" onClick={() => setCreateOpen(false)}>
                Annuler
              </button>
              <button type="submit" className="bo-btn bo-btn-primary">
                Créer la fiche
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
