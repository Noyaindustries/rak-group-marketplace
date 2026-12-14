'use client';

import React, { useState } from 'react';
import { Check, Download, History, Lock, Plus, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import { getBrandOrFallback } from '@/lib/brands';
import { ALL_ADMIN_MODULES, ROLE_CONFIG, canAccessModule, downloadCsv, toCsv } from '@/lib/admin-helpers';
import type { AdminRole, StaffUser } from '@/lib/types';
import type { AdminContextProps } from './AdminShell';

export function TeamSecurityModule({
  db,
  adminFetch,
  refreshDb,
  notify,
  onSwitchRole,
}: AdminContextProps & { onSwitchRole: (role: AdminRole) => void }) {
  const [subTab, setSubTab] = useState<'team' | 'matrix' | 'audit'>('team');
  const [modalOpen, setModalOpen] = useState(false);
  const [auditFilter, setAuditFilter] = useState('all');

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'super_admin' as AdminRole,
    twoFactorEnabled: true,
  });

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    const res = await adminFetch('/api/team', {
      method: 'POST',
      body: JSON.stringify(newUser),
    });
    if (res.ok) {
      await refreshDb();
      setModalOpen(false);
      setNewUser({ name: '', email: '', password: '', role: 'super_admin', twoFactorEnabled: true });
      notify(
        newUser.password
          ? 'Compte administrateur créé avec identifiants de connexion.'
          : 'Collaborateur ajouté à l’équipe.'
      );
    } else {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      notify(err.error || 'Impossible de créer ce compte.');
    }
  }

  async function patchStaff(id: string, patch: Partial<StaffUser>, msg: string) {
    const res = await adminFetch('/api/team', {
      method: 'PATCH',
      body: JSON.stringify({ id, patch }),
    });
    if (res.ok) {
      await refreshDb();
      notify(msg);
    }
  }

  async function deleteStaff(id: string) {
    const res = await adminFetch(`/api/team?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshDb();
      notify('Accès révoqué.');
    }
  }

  function exportAuditCsv() {
    const headers = ['Horodatage', 'Opérateur', 'Rôle', 'Module', 'Action', 'Cible', 'Détails'];
    const rows = db.auditLogs.map((l) => [
      l.createdAt,
      l.actorName,
      ROLE_CONFIG[l.actorRole]?.shortLabel ?? l.actorRole,
      l.module,
      l.action,
      l.target,
      l.details,
    ]);
    downloadCsv('rak-group-journal-audit.csv', toCsv(headers, rows));
    notify('Journal d’audit exporté.');
  }

  const filteredLogs = db.auditLogs.filter(
    (l) => auditFilter === 'all' || l.module === auditFilter
  );

  return (
    <>
      <div className="bo-subtabs">
        <button
          type="button"
          className={`bo-subtab ${subTab === 'team' ? 'active' : ''}`}
          onClick={() => setSubTab('team')}
        >
          <Users size={15} /> Équipe &amp; 2FA ({db.staffUsers.length})
        </button>
        <button
          type="button"
          className={`bo-subtab ${subTab === 'matrix' ? 'active' : ''}`}
          onClick={() => setSubTab('matrix')}
        >
          <Lock size={15} /> Matrice des permissions RBAC
        </button>
        <button
          type="button"
          className={`bo-subtab ${subTab === 'audit' ? 'active' : ''}`}
          onClick={() => setSubTab('audit')}
        >
          <History size={15} /> Journal d&apos;audit ({db.auditLogs.length})
        </button>
      </div>

      {subTab === 'team' && (
        <div className="bo-card">
          <div className="bo-card-head">
            <div>
              <div className="eyebrow">Sécurité Back-Office</div>
              <h3>Membres habilités</h3>
            </div>
            <button
              type="button"
              className="bo-btn bo-btn-primary bo-btn-sm"
              onClick={() => setModalOpen(true)}
            >
              <Plus size={14} /> Inviter un membre
            </button>
          </div>

          <div className="bo-table-wrap" style={{ border: 'none', boxShadow: 'none' }}>
            <table className="bo-table">
              <thead>
                <tr>
                  <th>Collaborateur</th>
                  <th>Rôle</th>
                  <th>Périmètre</th>
                  <th>2FA (Exigence §5)</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {db.staffUsers.map((u) => {
                  const roleDef = ROLE_CONFIG[u.role];
                  return (
                    <tr key={u.id}>
                      <td>
                        <b>{u.name}</b>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {u.email}
                        </div>
                      </td>
                      <td>
                        <select
                          className="bo-select"
                          value={u.role}
                          onChange={(e) =>
                            patchStaff(
                              u.id,
                              { role: e.target.value as AdminRole },
                              `Rôle de ${u.name} modifié.`
                            )
                          }
                        >
                          {(Object.keys(ROLE_CONFIG) as AdminRole[]).map((rk) => (
                            <option key={rk} value={rk}>
                              {ROLE_CONFIG[rk].label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <span className="bo-pill">
                          {roleDef.brandScope === 'all'
                            ? 'Groupe (3 marques)'
                            : getBrandOrFallback(roleDef.brandScope, db.brands).name}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`bo-pill ${u.twoFactorEnabled ? 'ok' : 'bad'}`}
                          onClick={() =>
                            patchStaff(
                              u.id,
                              { twoFactorEnabled: !u.twoFactorEnabled },
                              `2FA ${!u.twoFactorEnabled ? 'activée' : 'désactivée'} pour ${u.name}.`
                            )
                          }
                        >
                          <ShieldCheck size={12} /> {u.twoFactorEnabled ? '2FA Active' : '2FA Inactive'}
                        </button>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`bo-pill ${u.active ? 'ok' : 'warn'}`}
                          onClick={() =>
                            patchStaff(
                              u.id,
                              { active: !u.active },
                              `Compte ${!u.active ? 'activé' : 'suspendu'}.`
                            )
                          }
                        >
                          {u.active ? 'Actif' : 'Suspendu'}
                        </button>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="bo-btn bo-btn-sm"
                            onClick={() => onSwitchRole(u.role)}
                          >
                            Simuler ce rôle
                          </button>
                          <button
                            type="button"
                            className="bo-btn bo-btn-danger bo-btn-sm"
                            disabled={u.role === 'super_admin' && db.staffUsers.filter((x) => x.role === 'super_admin').length <= 1}
                            onClick={() => deleteStaff(u.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'matrix' && (
        <div className="bo-card">
          <div className="bo-card-head">
            <div>
              <div className="eyebrow">Gouvernance multi-marques</div>
              <h3>Matrice des rôles et périmètres</h3>
            </div>
          </div>

          <div className="bo-table-wrap" style={{ border: 'none', boxShadow: 'none' }}>
            <table className="bo-table">
              <thead>
                <tr>
                  <th>Module</th>
                  {(Object.keys(ROLE_CONFIG) as AdminRole[]).map((rk) => (
                    <th key={rk}>{ROLE_CONFIG[rk].shortLabel}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <b>Périmètre marque</b>
                  </td>
                  {(Object.keys(ROLE_CONFIG) as AdminRole[]).map((rk) => {
                    const sc = ROLE_CONFIG[rk].brandScope;
                    return (
                      <td key={rk}>
                        <span className="bo-pill">
                          {sc === 'all' ? 'Groupe' : getBrandOrFallback(sc, db.brands).name}
                        </span>
                      </td>
                    );
                  })}
                </tr>
                {ALL_ADMIN_MODULES.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <b>{m.label}</b>
                    </td>
                    {(Object.keys(ROLE_CONFIG) as AdminRole[]).map((rk) => (
                      <td key={rk}>
                        {canAccessModule(rk, m.id) ? (
                          <span className="bo-pill ok">
                            <Check size={12} /> Oui
                          </span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'audit' && (
        <div className="bo-card">
          <div className="bo-card-head">
            <div>
              <div className="eyebrow">Traçabilité complète des opérations</div>
              <h3>Journal d&apos;audit sécurité &amp; métier</h3>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <select
                className="bo-select"
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
              >
                <option value="all">Tous les modules</option>
                {ALL_ADMIN_MODULES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <button type="button" className="bo-btn bo-btn-sm" onClick={exportAuditCsv}>
                <Download size={14} /> Export CSV
              </button>
            </div>
          </div>

          <div className="bo-table-wrap" style={{ border: 'none', boxShadow: 'none' }}>
            <table className="bo-table">
              <thead>
                <tr>
                  <th>Date &amp; heure</th>
                  <th>Opérateur</th>
                  <th>Module</th>
                  <th>Action</th>
                  <th>Cible &amp; Détails</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <small className="muted">
                        {new Date(l.createdAt).toLocaleString('fr-FR')}
                      </small>
                    </td>
                    <td>
                      <b>{l.actorName}</b>
                      <div className="muted" style={{ fontSize: 11.5 }}>
                        {ROLE_CONFIG[l.actorRole]?.shortLabel ?? l.actorRole}
                      </div>
                    </td>
                    <td>
                      <span className="bo-pill">{l.module}</span>
                    </td>
                    <td>
                      <b>{l.action}</b>
                    </td>
                    <td>
                      <div>{l.target}</div>
                      <small className="muted">{l.details}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="bo-modal-backdrop" onClick={() => setModalOpen(false)}>
          <form className="bo-modal" onClick={(e) => e.stopPropagation()} onSubmit={createStaff}>
            <div className="bo-card-head">
              <h3>Créer un compte administrateur</h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="bo-form-grid">
              <div className="bo-field">
                <label>Nom complet</label>
                <input
                  required
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>E-mail de connexion</label>
                <input
                  type="email"
                  required
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                />
              </div>
              <div className="bo-field full">
                <label>Mot de passe de connexion (min. 8 caractères)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  placeholder="Choisissez un mot de passe sécurisé"
                />
              </div>
              <div className="bo-field full">
                <label>Rôle attribué</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value as AdminRole })}
                >
                  {(Object.keys(ROLE_CONFIG) as AdminRole[]).map((rk) => (
                    <option key={rk} value={rk}>
                      {ROLE_CONFIG[rk].label} — {ROLE_CONFIG[rk].description}
                    </option>
                  ))}
                </select>
              </div>
              <div className="bo-field full">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, textTransform: 'none', letterSpacing: 0 }}>
                  <input
                    type="checkbox"
                    checked={newUser.twoFactorEnabled}
                    onChange={(e) =>
                      setNewUser({ ...newUser, twoFactorEnabled: e.target.checked })
                    }
                  />
                  Exiger l&apos;authentification à deux facteurs (2FA)
                </label>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="bo-btn" onClick={() => setModalOpen(false)}>
                Annuler
              </button>
              <button type="submit" className="bo-btn bo-btn-primary">
                Créer l&apos;accès
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
