'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Layout, Megaphone, MessageSquare, Plus, Sparkles, Star, Trash2, X } from 'lucide-react';
import { ProductArt } from '@/components/ProductArt';
import { getBrandOrFallback, sortBrands } from '@/lib/brands';
import { formatFcfa, priceFrom } from '@/lib/pricing';
import type { BlogPost, BrandBanner, BrandId, ProductReview } from '@/lib/types';
import type { AdminContextProps } from './AdminShell';
import { PublicPageEditor } from './PublicPageEditor';

export function ContentModule({
  db,
  brandScope,
  isBrandLocked,
  adminFetch,
  refreshDb,
  notify,
}: AdminContextProps) {
  const [subTab, setSubTab] = useState<'homepage' | 'looks' | 'banners' | 'blog' | 'reviews'>(
    isBrandLocked ? 'banners' : 'homepage'
  );

  useEffect(() => {
    if (isBrandLocked && (subTab === 'looks' || subTab === 'homepage')) {
      setSubTab('banners');
    }
  }, [isBrandLocked, subTab]);
  const [lookModal, setLookModal] = useState(false);
  const [postModal, setPostModal] = useState(false);
  const [announcementDraft, setAnnouncementDraft] = useState(db.storeSettings.announcementBar);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const [newLook, setNewLook] = useState({
    name: '',
    occasion: 'Cérémonie',
    description: '',
    hairId: db.products.find((p) => p.brand === 'hair')?.id ?? 'h1',
    essenceId: db.products.find((p) => p.brand === 'essence')?.id ?? 'e1',
    sandaleId: db.products.find((p) => p.brand === 'sandale')?.id ?? 's1',
  });

  const [newPost, setNewPost] = useState({
    title: '',
    brand: (isBrandLocked ? brandScope : 'all') as BrandId | 'all',
    category: 'Conseils',
    excerpt: '',
    content: '',
    status: 'Publié' as BlogPost['status'],
  });

  const byId = useMemo(() => new Map(db.products.map((p) => [p.id, p])), [db.products]);

  async function createLook(e: React.FormEvent) {
    e.preventDefault();
    const res = await adminFetch('/api/content', {
      method: 'POST',
      body: JSON.stringify({ resource: 'look', look: newLook }),
    });
    if (res.ok) {
      await refreshDb();
      setLookModal(false);
      setNewLook({ ...newLook, name: '', description: '' });
      notify('Look prêt à porter ajouté.');
    }
  }

  async function toggleLook(id: string, active: boolean) {
    const res = await adminFetch('/api/content', {
      method: 'PATCH',
      body: JSON.stringify({ resource: 'look', id, patch: { active } }),
    });
    if (res.ok) {
      await refreshDb();
      notify(active ? 'Look activé sur la boutique.' : 'Look masqué.');
    }
  }

  async function deleteLook(id: string) {
    const res = await adminFetch(`/api/content?resource=look&id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshDb();
      notify('Look supprimé.');
    }
  }

  async function saveBanner(b: BrandBanner) {
    const res = await adminFetch('/api/content', {
      method: 'PATCH',
      body: JSON.stringify({ resource: 'banner', brand: b.brand, patch: b }),
    });
    if (res.ok) {
      await refreshDb();
      notify(`Bannière ${getBrandOrFallback(b.brand, db.brands).name} mise à jour.`);
    }
  }

  async function saveAnnouncement() {
    const res = await adminFetch('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ announcementBar: announcementDraft }),
    });
    if (res.ok) {
      await refreshDb();
      notify('Bandeau supérieur mis à jour en temps réel.');
    }
  }

  async function createPost(e: React.FormEvent) {
    e.preventDefault();
    const res = await adminFetch('/api/content', {
      method: 'POST',
      body: JSON.stringify({ resource: 'blog', post: newPost }),
    });
    if (res.ok) {
      await refreshDb();
      setPostModal(false);
      setNewPost({ ...newPost, title: '', excerpt: '', content: '' });
      notify('Article créé.');
    }
  }

  async function togglePostStatus(p: BlogPost) {
    const next = p.status === 'Publié' ? 'Brouillon' : 'Publié';
    const res = await adminFetch('/api/content', {
      method: 'PATCH',
      body: JSON.stringify({ resource: 'blog', id: p.id, patch: { status: next } }),
    });
    if (res.ok) {
      await refreshDb();
      notify(`Article : ${next}`);
    }
  }

  async function deletePost(id: string) {
    const res = await adminFetch(`/api/content?resource=blog&id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      await refreshDb();
      notify('Article supprimé.');
    }
  }

  async function updateReview(id: string, patch: Partial<ProductReview>, msg: string) {
    const res = await adminFetch('/api/content', {
      method: 'PATCH',
      body: JSON.stringify({ resource: 'review', id, patch }),
    });
    if (res.ok) {
      await refreshDb();
      notify(msg);
    }
  }

  const scopedBanners = db.brandBanners.filter(
    (b) => brandScope === 'all' || b.brand === brandScope
  );
  const scopedPosts = db.blogPosts.filter(
    (p) => brandScope === 'all' || p.brand === 'all' || p.brand === brandScope
  );
  const scopedReviews = db.reviews.filter(
    (r) => brandScope === 'all' || r.brand === brandScope
  );

  return (
    <>
      <div className="bo-subtabs">
        {!isBrandLocked && (
          <button
            type="button"
            className={`bo-subtab ${subTab === 'homepage' ? 'active' : ''}`}
            onClick={() => setSubTab('homepage')}
          >
            <Layout size={15} /> Page publique (Textes &amp; Images)
          </button>
        )}
        {!isBrandLocked && (
          <button
            type="button"
            className={`bo-subtab ${subTab === 'looks' ? 'active' : ''}`}
            onClick={() => setSubTab('looks')}
          >
            <Sparkles size={15} /> Looks prêts à porter ({db.looks.length})
          </button>
        )}
        <button
          type="button"
          className={`bo-subtab ${subTab === 'banners' ? 'active' : ''}`}
          onClick={() => setSubTab('banners')}
        >
          <Megaphone size={15} /> Bannières &amp; Bandeau ({scopedBanners.length})
        </button>
        <button
          type="button"
          className={`bo-subtab ${subTab === 'blog' ? 'active' : ''}`}
          onClick={() => setSubTab('blog')}
        >
          <FileText size={15} /> Blog &amp; Conseils ({scopedPosts.length})
        </button>
        <button
          type="button"
          className={`bo-subtab ${subTab === 'reviews' ? 'active' : ''}`}
          onClick={() => setSubTab('reviews')}
        >
          <Star size={15} /> Modération Avis ({scopedReviews.length})
        </button>
      </div>

      {subTab === 'homepage' && !isBrandLocked && (
        <PublicPageEditor
          db={db}
          adminFetch={adminFetch}
          refreshDb={refreshDb}
          notify={notify}
        />
      )}

      {subTab === 'looks' && !isBrandLocked && (
        <div className="bo-card">
          <div className="bo-card-head">
            <div>
              <div className="eyebrow">Merchandising « Composer mon look »</div>
              <h3>Looks prêts à porter (synchronisés sur /look)</h3>
            </div>
            <button
              type="button"
              className="bo-btn bo-btn-primary bo-btn-sm"
              onClick={() => setLookModal(true)}
            >
              <Plus size={14} /> Créer un look
            </button>
          </div>

          <div className="bo-grid-2">
            {db.looks.map((look) => {
              const hair = byId.get(look.hairId);
              const essence = byId.get(look.essenceId);
              const sandale = byId.get(look.sandaleId);
              const sum =
                (hair ? priceFrom(hair) : 0) +
                (essence ? priceFrom(essence) : 0) +
                (sandale ? priceFrom(sandale) : 0);
              const discounted = Math.round(sum * (1 - db.storeSettings.lookDiscountRate));
              return (
                <div
                  key={look.id}
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: 16,
                    padding: 16,
                    background: 'var(--ivory)',
                    display: 'grid',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <b style={{ fontSize: 18 }}>{look.name}</b>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {look.occasion} · Dès {formatFcfa(discounted)} (−
                        {Math.round(db.storeSettings.lookDiscountRate * 100)} %)
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className={`bo-pill ${look.active ? 'ok' : 'bad'}`}
                        onClick={() => toggleLook(look.id, !look.active)}
                      >
                        {look.active ? 'Actif' : 'Masqué'}
                      </button>
                      <button
                        type="button"
                        className="bo-btn bo-btn-danger bo-btn-sm"
                        onClick={() => deleteLook(look.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <div className="bo-look-mini-grid">
                    {[hair, essence, sandale].map(
                      (p, i) =>
                        p && (
                          <div
                            key={`${p.id}-${i}`}
                            style={{
                              background: '#fff',
                              borderRadius: 10,
                              padding: 8,
                              border: '1px solid var(--line)',
                              fontSize: 12,
                            }}
                          >
                            <div
                              style={{
                                height: 68,
                                borderRadius: 8,
                                overflow: 'hidden',
                                marginBottom: 6,
                                background: 'var(--ivory)',
                              }}
                            >
                              <ProductArt product={p} />
                            </div>
                            <b style={{ display: 'block', fontSize: 12 }}>{p.name}</b>
                            <span className="muted">{getBrandOrFallback(p.brand, db.brands).name}</span>
                          </div>
                        )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'banners' && (
        <div style={{ display: 'grid', gap: 16 }}>
          {!isBrandLocked && (
            <div className="bo-card">
              <div className="bo-card-head">
                <div>
                  <div className="eyebrow">En-tête boutique</div>
                  <h3>Bandeau d&apos;annonce global</h3>
                </div>
                <button
                  type="button"
                  className="bo-btn bo-btn-primary bo-btn-sm"
                  onClick={saveAnnouncement}
                >
                  Publier le bandeau
                </button>
              </div>
              <div className="bo-field">
                <input
                  value={announcementDraft}
                  onChange={(e) => setAnnouncementDraft(e.target.value)}
                />
              </div>
            </div>
          )}

          {scopedBanners.map((b) => (
            <BannerEditorCard key={b.brand} banner={b} onSave={saveBanner} />
          ))}
        </div>
      )}

      {subTab === 'blog' && (
        <div className="bo-card">
          <div className="bo-card-head">
            <div>
              <div className="eyebrow">Éditorial &amp; Conseils métier</div>
              <h3>Articles de blog ({scopedPosts.length})</h3>
            </div>
            <button
              type="button"
              className="bo-btn bo-btn-primary bo-btn-sm"
              onClick={() => setPostModal(true)}
            >
              <Plus size={14} /> Nouvel article
            </button>
          </div>
          <div style={{ display: 'grid', gap: 12 }}>
            {scopedPosts.map((p) => (
              <div
                key={p.id}
                style={{
                  padding: 16,
                  borderRadius: 14,
                  border: '1px solid var(--line)',
                  background: 'var(--ivory)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 14,
                  alignItems: 'center',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4, flexWrap: 'wrap' }}>
                    <span className="bo-pill">
                      {p.brand === 'all' ? 'Maison Rak Group' : getBrandOrFallback(p.brand, db.brands).name}
                    </span>
                    <span className="bo-pill">{p.category}</span>
                    <small className="muted">{p.publishedAt}</small>
                  </div>
                  <b style={{ fontSize: 16 }}>{p.title}</b>
                  <p className="muted" style={{ fontSize: 13, marginTop: 3 }}>
                    {p.excerpt}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`bo-pill ${p.status === 'Publié' ? 'ok' : 'warn'}`}
                    onClick={() => togglePostStatus(p)}
                  >
                    {p.status}
                  </button>
                  <button
                    type="button"
                    className="bo-btn bo-btn-danger bo-btn-sm"
                    onClick={() => deletePost(p.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'reviews' && (
        <div style={{ display: 'grid', gap: 12 }}>
          {scopedReviews.map((r) => (
            <div key={r.id} className="bo-card" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <span
                    className="bo-pill"
                    style={{
                      background: getBrandOrFallback(r.brand, db.brands).soft,
                      color: getBrandOrFallback(r.brand, db.brands).color,
                      marginRight: 6,
                    }}
                  >
                    {getBrandOrFallback(r.brand, db.brands).name}
                  </span>
                  <b>{r.productName}</b> · {r.authorName} · {'★'.repeat(r.rating)}
                  {r.verifiedPurchase && (
                    <span className="bo-pill ok" style={{ marginLeft: 6 }}>
                      Achat vérifié
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(['Approuvé', 'En attente', 'Masqué'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`bo-chip ${r.status === st ? 'active' : ''}`}
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={() => updateReview(r.id, { status: st }, `Avis ${st}.`)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
              <p style={{ marginTop: 8, fontSize: 14 }}>« {r.comment} »</p>
              {r.reply && (
                <div
                  style={{
                    marginTop: 8,
                    padding: '8px 12px',
                    borderRadius: 10,
                    background: 'var(--ivory)',
                    fontSize: 13,
                  }}
                >
                  <b>Réponse Maison Rak Group :</b> {r.reply}
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <input
                  value={replyDrafts[r.id] ?? r.reply ?? ''}
                  onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                  placeholder="Répondre publiquement à cet avis…"
                  style={{
                    flex: 1,
                    border: '1px solid var(--line)',
                    borderRadius: 10,
                    padding: '7px 12px',
                    fontSize: 13,
                  }}
                />
                <button
                  type="button"
                  className="bo-btn bo-btn-primary bo-btn-sm"
                  onClick={() =>
                    updateReview(
                      r.id,
                      { reply: replyDrafts[r.id] ?? r.reply ?? '' },
                      'Réponse officielle publiée.'
                    )
                  }
                >
                  <MessageSquare size={13} /> Répondre
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal New Look */}
      {lookModal && (
        <div className="bo-modal-backdrop" onClick={() => setLookModal(false)}>
          <form className="bo-modal" onClick={(e) => e.stopPropagation()} onSubmit={createLook}>
            <div className="bo-card-head">
              <h3>Nouveau look prêt à porter</h3>
              <button type="button" onClick={() => setLookModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="bo-form-grid">
              <div className="bo-field">
                <label>Nom du look</label>
                <input
                  required
                  value={newLook.name}
                  onChange={(e) => setNewLook({ ...newLook, name: e.target.value })}
                  placeholder="ex. Gala d'Or"
                />
              </div>
              <div className="bo-field">
                <label>Occasion</label>
                <input
                  value={newLook.occasion}
                  onChange={(e) => setNewLook({ ...newLook, occasion: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>1. Coiffure (Rak Hair)</label>
                <select
                  value={newLook.hairId}
                  onChange={(e) => setNewLook({ ...newLook, hairId: e.target.value })}
                >
                  {db.products
                    .filter((p) => p.brand === 'hair')
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="bo-field">
                <label>2. Sillage (Rak&apos;Essence)</label>
                <select
                  value={newLook.essenceId}
                  onChange={(e) => setNewLook({ ...newLook, essenceId: e.target.value })}
                >
                  {db.products
                    .filter((p) => p.brand === 'essence')
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="bo-field full">
                <label>3. Chaussures (Mo Sandale)</label>
                <select
                  value={newLook.sandaleId}
                  onChange={(e) => setNewLook({ ...newLook, sandaleId: e.target.value })}
                >
                  {db.products
                    .filter((p) => p.brand === 'sandale')
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="bo-field full">
                <label>Description</label>
                <textarea
                  rows={2}
                  value={newLook.description}
                  onChange={(e) => setNewLook({ ...newLook, description: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="bo-btn" onClick={() => setLookModal(false)}>
                Annuler
              </button>
              <button type="submit" className="bo-btn bo-btn-primary">
                Publier le look
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal New Blog Post */}
      {postModal && (
        <div className="bo-modal-backdrop" onClick={() => setPostModal(false)}>
          <form className="bo-modal" onClick={(e) => e.stopPropagation()} onSubmit={createPost}>
            <div className="bo-card-head">
              <h3>Nouvel article blog / conseil</h3>
              <button type="button" onClick={() => setPostModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="bo-form-grid">
              <div className="bo-field full">
                <label>Titre</label>
                <input
                  required
                  value={newPost.title}
                  onChange={(e) => setNewPost({ ...newPost, title: e.target.value })}
                />
              </div>
              <div className="bo-field">
                <label>Univers</label>
                <select
                  value={newPost.brand}
                  disabled={isBrandLocked}
                  onChange={(e) => setNewPost({ ...newPost, brand: e.target.value as BrandId | 'all' })}
                >
                  <option value="all">Maison Rak Group</option>
                  {sortBrands(db.brands).map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="bo-field">
                <label>Catégorie</label>
                <input
                  value={newPost.category}
                  onChange={(e) => setNewPost({ ...newPost, category: e.target.value })}
                />
              </div>
              <div className="bo-field full">
                <label>Extrait</label>
                <input
                  value={newPost.excerpt}
                  onChange={(e) => setNewPost({ ...newPost, excerpt: e.target.value })}
                />
              </div>
              <div className="bo-field full">
                <label>Contenu</label>
                <textarea
                  rows={4}
                  value={newPost.content}
                  onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="bo-btn" onClick={() => setPostModal(false)}>
                Annuler
              </button>
              <button type="submit" className="bo-btn bo-btn-primary">
                Enregistrer l&apos;article
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

function BannerEditorCard({
  banner,
  onSave,
}: {
  banner: BrandBanner;
  onSave: (b: BrandBanner) => Promise<void>;
}) {
  const [form, setForm] = useState(banner);
  const bInfo = getBrandOrFallback(banner.brand);
  return (
    <div className="bo-card" style={{ borderLeft: `4px solid ${bInfo.color}` }}>
      <div className="bo-card-head">
        <div>
          <div className="eyebrow" style={{ color: bInfo.color }}>
            Univers {bInfo.name}
          </div>
          <h3>Bannière éditoriale</h3>
        </div>
        <button
          type="button"
          className="bo-btn bo-btn-primary bo-btn-sm"
          onClick={() => onSave(form)}
        >
          Enregistrer
        </button>
      </div>
      <div className="bo-form-grid">
        <div className="bo-field">
          <label>Titre bannière</label>
          <input
            value={form.headline}
            onChange={(e) => setForm({ ...form, headline: e.target.value })}
          />
        </div>
        <div className="bo-field">
          <label>Bouton CTA</label>
          <input
            value={form.ctaLabel}
            onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
          />
        </div>
        <div className="bo-field full">
          <label>Message promotionnel mis en avant</label>
          <input
            value={form.promoText}
            onChange={(e) => setForm({ ...form, promoText: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
}
