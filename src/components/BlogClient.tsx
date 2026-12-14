'use client';

import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Calendar, Sparkles, X } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { getBrandOrFallback } from '@/lib/brands';
import { useMarketplace } from '@/components/MarketplaceContext';
import type { BlogPost, BrandId, Product } from '@/lib/types';

export function BlogClient({
  posts,
  products,
}: {
  posts: BlogPost[];
  products: Product[];
}) {
  const { branding, brands, brandMap } = useMarketplace();
  const [brandFilter, setBrandFilter] = useState<'all' | BrandId>('all');
  const [activePost, setActivePost] = useState<BlogPost | null>(null);

  const visiblePosts = useMemo(
    () =>
      posts.filter(
        (p) => brandFilter === 'all' || p.brand === 'all' || p.brand === brandFilter
      ),
    [posts, brandFilter]
  );

  const relatedProducts = useMemo(() => {
    if (!activePost) return [];
    if (activePost.brand === 'all') return products.slice(0, 3);
    return products.filter((p) => p.brand === activePost.brand).slice(0, 3);
  }, [activePost, products]);

  return (
    <div className="container" style={{ paddingBottom: 80 }}>
      <div className="page-title">
        <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <BookOpen size={12} color="#B08D57" />{' '}
          {branding.showName && branding.name ? `Le Journal ${branding.name}` : 'Le Journal'}
        </div>
        <h1>Conseils, routines &amp; savoir-faire</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 620 }}>
          Guides capillaires Rak&apos;hair, rituels de sillage Rak&apos;Essence, entretien du cuir
          Mô Sandales et astuces Vos Épices 100% BIO rédigés par les équipes de la Maison.
        </p>
      </div>

      <div className="showcase-tabs">
        <button
          type="button"
          className={`showcase-tab ${brandFilter === 'all' ? 'active' : ''}`}
          onClick={() => setBrandFilter('all')}
        >
          Tous les articles ({posts.length})
        </button>
        {brands.map((brand) => (
          <button
            key={brand.id}
            type="button"
            className={`showcase-tab ${brandFilter === brand.id ? 'active' : ''}`}
            onClick={() => setBrandFilter(brand.id)}
          >
            <i className="ux-dot" style={{ background: brand.color }} />
            {brand.name}
          </button>
        ))}
      </div>

      {visiblePosts.length === 0 ? (
        <div className="empty">Aucun article publié dans cette rubrique pour le moment.</div>
      ) : (
        <div className="blog-grid">
          {visiblePosts.map((post) => {
            const b = post.brand === 'all' ? null : getBrandOrFallback(post.brand, brandMap);
            const coverImg =
              post.brand === 'all'
                ? '/images/products/e5.png'
                : b?.cover || '/images/brands/essence.png';
            return (
              <article key={post.id} className="blog-card">
                <div className="blog-card-media">
                  <img src={coverImg} alt={post.title} />
                  <span
                    className="pill"
                    style={b ? { background: b.soft, color: b.color } : undefined}
                  >
                    {b ? b.name : 'Maison Rak'} · {post.category}
                  </span>
                </div>
                <div className="blog-card-body">
                  <div className="blog-card-top">
                    <span className="muted" style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Calendar size={12} /> {post.publishedAt}
                    </span>
                  </div>
                  <h3>{post.title}</h3>
                  <p className="muted">{post.excerpt}</p>
                  <div className="blog-card-foot">
                    <small className="muted">{post.author}</small>
                    <button
                      type="button"
                      className="link"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 500 }}
                      onClick={() => setActivePost(post)}
                    >
                      Lire l&apos;article <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activePost && (
        <div className="modal" onClick={() => setActivePost(null)}>
          <div
            className="modal-box"
            style={{ maxWidth: 780 }}
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setActivePost(null)}
              aria-label="Fermer"
            >
              <X size={18} />
            </button>

            <div className="blog-modal-cover">
              <img
                src={
                  activePost.brand === 'all'
                    ? '/images/products/e5.png'
                    : getBrandOrFallback(activePost.brand, brandMap).cover
                }
                alt={activePost.title}
              />
            </div>
            <div className="eyebrow">
              {activePost.brand === 'all' ? 'Maison Rak Group' : getBrandOrFallback(activePost.brand, brandMap).name} ·{' '}
              {activePost.category}
            </div>
            <h2 style={{ marginTop: 8 }}>{activePost.title}</h2>
            <p className="muted" style={{ fontSize: 13, marginBottom: 18 }}>
              Par {activePost.author} · Publié le {activePost.publishedAt}
            </p>
            <p style={{ fontSize: 15.5, lineHeight: 1.75, color: 'var(--ink2)' }}>
              {activePost.excerpt}
            </p>
            <p style={{ fontSize: 15.5, lineHeight: 1.75, marginTop: 14, color: 'var(--ink)' }}>
              {activePost.content}
            </p>

            {relatedProducts.length > 0 && (
              <div style={{ marginTop: 28, paddingTop: 22, borderTop: '1px solid var(--line)' }}>
                <div className="eyebrow" style={{ marginBottom: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={12} color="#B08D57" /> Sélection liée à cet article
                </div>
                <div className="grid blog-related-grid">
                  {relatedProducts.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
