import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  CreditCard,
  Flame,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { HeroBgCarousel } from '@/components/HeroBgCarousel';
import {
  InteractiveRitualBuilder,
  LimitedEditionsSpotlight,
  MaisonStatsBand,
  PrivilegeClubAndFaqSection,
  SavoirFaireBentoSection,
} from '@/components/HomeEnhancedSections';
import { HomeInteractiveShowcase } from '@/components/HomeInteractiveShowcase';
import { ProductArt } from '@/components/ProductArt';
import { RatingStars } from '@/components/RatingStars';
import { ScrollReveal } from '@/components/ScrollReveal';
import { resolveBrandIdentity } from '@/lib/branding';
import { buildBrandMap, getActiveBrands, getBrandOrFallback } from '@/lib/brands';
import { resolvePublicPageContent } from '@/lib/public-page';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const db = await readDb();
  const activeProducts = db.products.filter((p) => p.active !== false);
  const branding = resolveBrandIdentity(db.storeSettings);
  const pageContent = resolvePublicPageContent(db.storeSettings);
  const activeBrands = getActiveBrands(db.brands);
  const brandMap = buildBrandMap(db.brands);
  const byId = new Map(db.products.map((p) => [p.id, p]));
  const lookPct = Math.round(db.storeSettings.lookDiscountRate * 100);
  const activeLooks = db.looks.filter((l) => l.active);
  const activeFlash = db.flashSales.find((f) => f.active);
  const publishedPosts = db.blogPosts.filter((p) => p.status === 'Publié').slice(0, 3);
  const approvedReviews = db.reviews.filter((r) => r.status === 'Approuvé');
  const publicPromos = db.promotions
    .filter((p) => p.active && !p.code.startsWith('AVOIR-') && !p.code.startsWith('SAV-'))
    .slice(0, 3);

  const stackItems: Array<{
    brand: (typeof activeBrands)[number];
    product: (typeof db.products)[number];
  }> = [];
  const usedStackIds = new Set<string>();
  for (const brand of activeBrands) {
    const product = activeProducts.find((p) => p.brand === brand.id);
    if (product) {
      stackItems.push({ brand, product });
      usedStackIds.add(product.id);
    }
  }
  if (stackItems.length < 3) {
    for (const product of activeProducts) {
      if (stackItems.length >= 3) break;
      if (!usedStackIds.has(product.id)) {
        stackItems.push({
          brand: getBrandOrFallback(product.brand, brandMap),
          product,
        });
        usedStackIds.add(product.id);
      }
    }
  }

  const lookVisualProducts = activeProducts.slice(0, 3);
  const tileCandidates = [
    { id: 'e5', title: 'Coffrets à offrir', sub: "Rak'Essence" },
    { id: 'p4', title: 'Coffrets 100 % BIO', sub: 'Vos Épices 100% BIO' },
    { id: 's5', title: 'Séries limitées', sub: 'Mô Sandales · numérotées' },
    { id: 'h5', title: 'Soins capillaires', sub: "Rak'hair · au quotidien" },
  ]
    .map((tile) => ({ ...tile, product: byId.get(tile.id) }))
    .filter((t): t is typeof t & { product: NonNullable<typeof t.product> } => Boolean(t.product));

  const marqueeItems = [
    ...activeBrands.map((b) => `${b.name} · ${b.zone}`),
    `−${lookPct} % dès 3 marques réunies`,
    'Livraison offerte dès 40 000 FCFA',
    'Un compte · Un panier · Un paiement',
  ];

  const promiseIcons = [UserCheck, ShoppingBag, CreditCard, MessageCircle] as const;

  return (
    <div>
      <HeroBgCarousel
        stackItems={stackItems}
        banners={db.brandBanners}
        publicPage={pageContent}
      />

      <div className="ux-marquee" aria-hidden="true">
        <div className="ux-marquee-track">
          {[...marqueeItems, ...marqueeItems].map((text, idx) => (
            <span key={idx} className="ux-marquee-item">
              <Sparkles size={11} color="#B08D57" />
              <span>{text}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="home-page-sections">
      <ScrollReveal variant="up">
        <section className="home-section-slot">
          <div className="container">
            <div className="home-section-frame">
              <div className="promises">
                {pageContent.promises.map((card, idx) => {
                  const Icon = promiseIcons[idx] ?? Sparkles;
                  return (
                    <div key={idx} className="promise">
                      <div className="promise-media">
                        <img src={card.image} alt={card.title} />
                        <div className="ic">
                          <Icon size={20} />
                        </div>
                      </div>
                      <div className="promise-body">
                        <h4>{card.title}</h4>
                        <p>{card.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </ScrollReveal>

      <MaisonStatsBand
        productCount={activeProducts.length}
        brandCount={activeBrands.length}
        lookDiscountPct={lookPct}
        reviewsCount={approvedReviews.length}
      />

      <ScrollReveal variant="up">
        <section className="home-section-slot" id="universes">
          <div className="container">
            <div className="home-section-frame">
              <div className="section-head">
                <div>
                  <div className="eyebrow">
                    {pageContent.universesEyebrow || `Nos ${activeBrands.length} marques`}
                  </div>
                  <h2>
                    {pageContent.universesTitle || `${activeBrands.length} univers,`}
                    {pageContent.universesTitleAccent ? (
                      <>
                        {' '}
                        <em>{pageContent.universesTitleAccent}</em>
                      </>
                    ) : null}
                  </h2>
                </div>
                <p className="muted" style={{ maxWidth: 420 }}>
                  {pageContent.universesSubtitle || (
                    <>
                      Chaque marque a son identité et son savoir-faire. Toutes partagent{' '}
                      {branding.showName && branding.fullName
                        ? `l'exigence ${branding.fullName}`
                        : 'la même exigence'}{' '}
                      et un panier unique.
                    </>
                  )}
                </p>
              </div>
              <div className="universe-cards">
                {activeBrands.map((brand) => {
                  const b = brand.id;
                  return (
                    <Link
                      key={b}
                      href={`/marques/${b}`}
                      className="ucard"
                      style={{ background: brand.dark }}
                    >
                      <img
                        src={brand.cover || '/images/brands/essence.png'}
                        alt={brand.name}
                        className="ucard-img"
                      />
                      <div className="ucard-scrim" />
                      <div className="ucard-top-row">
                        <span className="zone">{brand.verb}</span>
                        <span
                          className={`ucard-brand-logo is-${b}`}
                          style={!brand.logo ? { background: brand.color, color: '#fff' } : undefined}
                        >
                          {brand.logo ? (
                            <img src={brand.logo} alt={`Logo ${brand.name}`} />
                          ) : (
                            <b style={{ fontSize: 13 }}>{brand.shortName.slice(0, 2).toUpperCase()}</b>
                          )}
                        </span>
                      </div>
                      <h3>{brand.name}</h3>
                      <p>{brand.desc.split('.')[0]}.</p>
                      <span className="go">
                        Entrer dans l&apos;univers <ArrowRight size={16} />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </ScrollReveal>

      <InteractiveRitualBuilder
        looks={activeLooks}
        products={activeProducts}
        lookDiscountRate={db.storeSettings.lookDiscountRate}
      />

      <ScrollReveal variant="up">
        <section className="home-section-slot">
          <div className="container">
            <div className="home-section-frame home-section-frame-tight">
              <div className="look-banner">
                <div>
                  <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={12} /> {pageContent.lookBannerEyebrow}
                  </div>
                  <h2>
                    {pageContent.lookBannerTitle}
                    {pageContent.lookBannerTitleAccent ? (
                      <>
                        {' '}
                        <em>{pageContent.lookBannerTitleAccent}</em>
                      </>
                    ) : null}
                  </h2>
                  <p>{pageContent.lookBannerDesc}</p>
                  <Link className="btn btn-gold" href="/look">
                    {pageContent.lookBannerCta} <ArrowRight size={17} />
                  </Link>
                  <div className="look-presets-bar">
                    {activeLooks.map((look) => (
                      <Link key={look.id} href={`/look?preset=${look.slug}`}>
                        Look {look.name}
                      </Link>
                    ))}
                  </div>
                </div>
                <div className="look-visual">
                  {[0, 1, 2].map((idx) => {
                    const customImg = pageContent.lookBannerImages[idx];
                    if (customImg) {
                      return (
                        <div
                          key={`custom-lv-${idx}`}
                          className="lv"
                          style={{ background: 'linear-gradient(180deg, #F7EDE2, #E9D4BD)' }}
                        >
                          <img src={customImg} alt="" className="prod-photo" />
                        </div>
                      );
                    }
                    const p = lookVisualProducts[idx];
                    if (!p) return null;
                    const b = getBrandOrFallback(p.brand, brandMap);
                    const bg = p.bg ?? b.bg;
                    return (
                      <div
                        key={p.id}
                        className="lv"
                        style={{ background: `linear-gradient(180deg, ${bg[0]}, ${bg[1]})` }}
                      >
                        <ProductArt product={p} />
                        <span className="lv-caption">{b.zone}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>
      </ScrollReveal>

      <ScrollReveal variant="up">
        <HomeInteractiveShowcase products={activeProducts} publicPage={pageContent} />
      </ScrollReveal>

      <LimitedEditionsSpotlight products={activeProducts} />

      {(activeFlash || publicPromos.length > 0) && (
        <ScrollReveal variant="scale">
          <section className="home-section-slot">
            <div className="container">
              <div className="home-section-frame home-section-frame-tight">
                <div className="home-offers-panel">
                  <div>
                    <span className="eyebrow" style={{ color: 'var(--gold2)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Flame size={13} /> Privilèges &amp; Ventes Flash
                    </span>
                    <h2 style={{ fontSize: 'clamp(28px, 3.6vw, 40px)', margin: '8px 0 8px' }}>
                      {activeFlash ? activeFlash.name : 'Offres & codes de la Maison'}
                    </h2>
                    <p style={{ opacity: 0.82, fontSize: 14, maxWidth: 480 }}>
                      Profitez de nos codes privilèges cumulables ou dédiés à chaque univers ainsi que des
                      séries limitées Mo Sandale.
                    </p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
                      {publicPromos.map((pr) => (
                        <span key={pr.id} className="home-promo-pill">
                          <b>{pr.code}</b> · {pr.name}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="home-offers-right">
                    <div className="home-offers-media" aria-hidden="true">
                      <img src="/images/products/e5.png" alt="" />
                      <img src="/images/products/s5.png" alt="" />
                    </div>
                    <Link href="/offres" className="btn btn-gold">
                      Voir toutes les offres <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </ScrollReveal>
      )}

      <SavoirFaireBentoSection publicPage={pageContent} />

      {tileCandidates.length > 0 && (
        <ScrollReveal variant="up">
          <section className="home-section-slot">
            <div className="container">
              <div className="home-section-frame">
                <div className="section-head">
                  <div>
                    <div className="eyebrow">Pour chaque moment</div>
                    <h2>
                      Offrir, essayer, <em>se distinguer</em>
                    </h2>
                  </div>
                </div>
                <div className="tiles">
                  {tileCandidates.map((tile) => {
                    const bg = tile.product.bg ?? getBrandOrFallback(tile.product.brand, brandMap).bg;
                    return (
                      <Link key={tile.id} href={`/produits/${tile.id}`} className="tile">
                        <div
                          className="ta"
                          style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                        >
                          <ProductArt product={tile.product} />
                        </div>
                        <div>
                          <b>{tile.title}</b>
                          <small>{tile.sub}</small>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </ScrollReveal>
      )}

      {approvedReviews.length > 0 && (
        <ScrollReveal variant="up">
          <section className="home-section-slot">
            <div className="container">
              <div className="home-section-frame">
                <div className="section-head">
                  <div>
                    <div className="eyebrow">Avis vérifiés</div>
                    <h2>
                      Elles ont composé <em>leur allure</em>
                    </h2>
                  </div>
                  <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <RatingStars
                      rating={
                        Math.round(
                          (approvedReviews.reduce((s, r) => s + r.rating, 0) /
                            approvedReviews.length) *
                            10
                        ) / 10
                      }
                    />{' '}
                    {approvedReviews.length} avis vérifié{approvedReviews.length > 1 ? 's' : ''}
                  </span>
                </div>
                <div className="testis">
                  {approvedReviews.slice(0, 3).map((rev) => {
                    const prod = byId.get(rev.productId);
                    const b = getBrandOrFallback(rev.brand, brandMap);
                    const revInitials =
                      rev.authorName
                        .split(/\s+/)
                        .filter(Boolean)
                        .map((part) => part[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase() || 'RK';
                    return (
                      <div key={rev.id} className="testi">
                        <div className="testi-head">
                          <span className="testi-avatar">{revInitials}</span>
                          <div>
                            <RatingStars rating={rev.rating} />
                            <div
                              style={{
                                fontSize: 12,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                marginTop: 2,
                              }}
                              className="muted"
                            >
                              <Check size={12} color="#2F6B5E" /> Achat vérifié · {b.name}
                            </div>
                          </div>
                        </div>
                        <q>{rev.comment}</q>
                        {prod && (
                          <Link href={`/produits/${prod.id}`} className="testi-product">
                            <img src={prod.image || '/images/products/e1.png'} alt={prod.name} />
                            <div>
                              <span>Pièce portée</span>
                              <b>{prod.name}</b>
                            </div>
                          </Link>
                        )}
                        <div className="who">
                          <b>{rev.authorName}</b>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </ScrollReveal>
      )}

      <PrivilegeClubAndFaqSection
        loyaltyFcfaPerPoint={db.storeSettings.loyaltyFcfaPerPoint}
        lookDiscountPct={lookPct}
        publicPage={pageContent}
      />

      {publishedPosts.length > 0 && (
        <ScrollReveal variant="up">
          <section className="home-section-slot">
            <div className="container">
              <div className="home-section-frame">
                <div className="section-head">
                  <div>
                    <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <BookOpen size={12} />{' '}
                      {branding.showName && branding.name
                        ? `Le Journal ${branding.name}`
                        : 'Le Journal'}
                    </div>
                    <h2>
                      Conseils, rituels &amp; <em>savoir-faire</em>
                    </h2>
                  </div>
                  <Link href="/blog" className="link">
                    Lire tout le journal →
                  </Link>
                </div>
                <div className="blog-grid">
                  {publishedPosts.map((post) => {
                    const b = post.brand === 'all' ? null : getBrandOrFallback(post.brand, brandMap);
                    const coverImg =
                      post.brand === 'all'
                        ? '/images/products/e5.png'
                        : b?.cover || '/images/brands/essence.png';
                    return (
                      <Link key={post.id} href="/blog" className="blog-card">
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
                          <h3>{post.title}</h3>
                          <p className="muted">{post.excerpt}</p>
                          <div className="blog-card-foot">
                            <small className="muted">{post.author}</small>
                            <span className="link">Lire →</span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </ScrollReveal>
      )}
      </div>
    </div>
  );
}
