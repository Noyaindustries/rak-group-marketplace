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
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const db = await readDb();
  const activeProducts = db.products.filter((p) => p.active !== false);
  const branding = resolveBrandIdentity(db.storeSettings);
  const activeBrands = getActiveBrands(db.brands);
  const brandMap = buildBrandMap(db.brands);
  const byId = new Map(db.products.map((p) => [p.id, p]));
  const lookPct = Math.round(db.storeSettings.lookDiscountRate * 100);
  const activeLooks = db.looks.filter((l) => l.active);
  const activeFlash = db.flashSales.find((f) => f.active);
  const publishedPosts = db.blogPosts.filter((p) => p.status === 'Publié').slice(0, 3);
  const publicPromos = db.promotions
    .filter((p) => p.active && !p.code.startsWith('AVOIR-') && !p.code.startsWith('SAV-'))
    .slice(0, 3);

  const stackItems = activeBrands
    .map((brand) => {
      const preferredId =
        brand.id === 'hair'
          ? 'h1'
          : brand.id === 'essence'
            ? 'e1'
            : brand.id === 'sandale'
              ? 's1'
              : brand.id === 'epices'
                ? 'p1'
                : undefined;
      const product =
        (preferredId ? byId.get(preferredId) : undefined) ??
        db.products.find((p) => p.brand === brand.id && p.active !== false);
      return product ? { brand, product } : null;
    })
    .filter((entry): entry is { brand: (typeof activeBrands)[number]; product: (typeof db.products)[number] } =>
      Boolean(entry)
    );

  const marqueeItems = [
    ...activeBrands.map((b) => `${b.name} · ${b.zone}`),
    `−${lookPct} % dès 3 marques réunies`,
    'Livraison offerte dès 40 000 FCFA',
    'Un compte · Un panier · Un paiement',
  ];

  return (
    <div>
      <HeroBgCarousel stackItems={stackItems} banners={db.brandBanners} />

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
                <div className="promise">
                  <div className="promise-media">
                    <img src="/images/brands/essence.png" alt="Un compte unique Rak Group" />
                    <div className="ic">
                      <UserCheck size={20} />
                    </div>
                  </div>
                  <div className="promise-body">
                    <h4>Un compte unique</h4>
                    <p>Vos commandes, favoris et profil beauté pour nos quatre marques.</p>
                  </div>
                </div>
                <div className="promise">
                  <div className="promise-media">
                    <img src="/images/products/e5.png" alt="Un seul panier multi-univers" />
                    <div className="ic">
                      <ShoppingBag size={20} />
                    </div>
                  </div>
                  <div className="promise-body">
                    <h4>Un seul panier</h4>
                    <p>Parfum, coiffure, sandales et épices bio réunis dans la même commande.</p>
                  </div>
                </div>
                <div className="promise">
                  <div className="promise-media">
                    <img src="/images/brands/sandale.png" alt="Un seul paiement sécurisé" />
                    <div className="ic">
                      <CreditCard size={20} />
                    </div>
                  </div>
                  <div className="promise-body">
                    <h4>Un seul paiement</h4>
                    <p>Mobile Money, Paiement à la livraison, Carte, PayPal ou 3× sans frais.</p>
                  </div>
                </div>
                <div className="promise">
                  <div className="promise-media">
                    <img src="/images/brands/hair.png" alt="Service conseil attentif" />
                    <div className="ic">
                      <MessageCircle size={20} />
                    </div>
                  </div>
                  <div className="promise-body">
                    <h4>Un service attentif</h4>
                    <p>Conseils personnalisés, suivi et après-vente simplifié.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </ScrollReveal>

      <MaisonStatsBand
        productCount={activeProducts.length}
        lookDiscountPct={lookPct}
        reviewsCount={2140 + db.reviews.length}
      />

      <ScrollReveal variant="up">
        <section className="home-section-slot" id="universes">
          <div className="container">
            <div className="home-section-frame">
              <div className="section-head">
                <div>
                  <div className="eyebrow">Nos {activeBrands.length} marques</div>
                  <h2>
                    {activeBrands.length} univers, <em>une même exigence</em>
                  </h2>
                </div>
                <p className="muted" style={{ maxWidth: 420 }}>
                  Chaque marque a son identité et son savoir-faire. Toutes partagent{' '}
                  {branding.showName && branding.fullName
                    ? `l'exigence ${branding.fullName}`
                    : 'la même exigence'}{' '}
                  et un panier unique.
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
                    <Sparkles size={12} /> Composer mon look
                  </div>
                  <h2>
                    Votre look complet, <em>en une commande.</em>
                  </h2>
                  <p>
                    Choisissez votre coiffure, votre parfum et vos chaussures. Dès qu&apos;un article de
                    chaque marque est dans votre panier, profitez de{' '}
                    <b style={{ color: '#fff' }}>−{lookPct} % automatiquement</b>.
                  </p>
                  <Link className="btn btn-gold" href="/look">
                    Je compose mon look <ArrowRight size={17} />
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
                  {[
                    { p: byId.get('h1')!, z: 'La tête' },
                    { p: byId.get('e2')!, z: 'Le sillage' },
                    { p: byId.get('s5')!, z: 'Les pieds' },
                  ].map(({ p, z }) => {
                    if (!p) return null;
                    const bg = p.bg ?? getBrandOrFallback(p.brand, brandMap).bg;
                    return (
                      <div
                        key={p.id}
                        className="lv"
                        style={{ background: `linear-gradient(180deg, ${bg[0]}, ${bg[1]})` }}
                      >
                        <ProductArt product={p} />
                        <span className="lv-caption">{z}</span>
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
        <HomeInteractiveShowcase products={activeProducts} />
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

      <SavoirFaireBentoSection />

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
                {[
                  { id: 'e5', title: 'Coffrets à offrir', sub: "Rak'Essence" },
                  { id: 'p4', title: 'Coffrets 100 % BIO', sub: 'Vos Épices 100% BIO' },
                  { id: 's5', title: 'Séries limitées', sub: 'Mô Sandales · numérotées' },
                  { id: 'h5', title: 'Soins capillaires', sub: "Rak'hair · au quotidien" },
                ].map((tile) => {
                  const p = byId.get(tile.id);
                  if (!p) return null;
                  const bg = p.bg ?? getBrandOrFallback(p.brand, brandMap).bg;
                  return (
                    <Link key={tile.id} href={`/produits/${tile.id}`} className="tile">
                      <div
                        className="ta"
                        style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                      >
                        <ProductArt product={p} />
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
                  <RatingStars rating={5} /> 4,8/5 · 2 140 avis
                </span>
              </div>
              <div className="testis">
                <div className="testi">
                  <div className="testi-head">
                    <span className="testi-avatar">MK</span>
                    <div>
                      <RatingStars rating={5} />
                      <div style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }} className="muted">
                        <Check size={12} color="#2F6B5E" /> Achat vérifié · Look Mariage
                      </div>
                    </div>
                  </div>
                  <q>
                    Perruque, parfum et sandales pour mon mariage, tout en une commande et livré à temps.
                    Un vrai soulagement.
                  </q>
                  <Link href="/produits/h1" className="testi-product">
                    <img src="/images/products/h1.png" alt="Lace Front Body Wave" />
                    <div>
                      <span>Pièce portée</span>
                      <b>Lace Front Body Wave</b>
                    </div>
                  </Link>
                  <div className="who">
                    <b>Mireille K.</b> · Abidjan
                  </div>
                </div>
                <div className="testi">
                  <div className="testi-head">
                    <span className="testi-avatar">GA</span>
                    <div>
                      <RatingStars rating={5} />
                      <div style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }} className="muted">
                        <Check size={12} color="#2F6B5E" /> Achat vérifié · Rak Hair
                      </div>
                    </div>
                  </div>
                  <q>
                    Les fiches sont très claires : longueur, densité, texture… J’ai reçu exactement ce
                    que j’imaginais.
                  </q>
                  <Link href="/produits/h2" className="testi-product">
                    <img src="/images/products/h2.png" alt="Carré Plongeant Soyeux" />
                    <div>
                      <span>Pièce portée</span>
                      <b>Carré Plongeant Soyeux</b>
                    </div>
                  </Link>
                  <div className="who">
                    <b>Grâce A.</b> · Dakar
                  </div>
                </div>
                <div className="testi">
                  <div className="testi-head">
                    <span className="testi-avatar">NL</span>
                    <div>
                      <RatingStars rating={5} />
                      <div style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }} className="muted">
                        <Check size={12} color="#2F6B5E" /> Achat vérifié · Rak&apos;Essence
                      </div>
                    </div>
                  </div>
                  <q>
                    Le pack découverte puis le coffret pour ma mère : emballage magnifique, message
                    personnalisé inclus.
                  </q>
                  <Link href="/produits/e5" className="testi-product">
                    <img src="/images/products/e5.png" alt="Coffret Signature" />
                    <div>
                      <span>Pièce offerte</span>
                      <b>Coffret Signature</b>
                    </div>
                  </Link>
                  <div className="who">
                    <b>Nadia L.</b> · Paris
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </ScrollReveal>

      <PrivilegeClubAndFaqSection
        loyaltyFcfaPerPoint={db.storeSettings.loyaltyFcfaPerPoint}
        lookDiscountPct={lookPct}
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
