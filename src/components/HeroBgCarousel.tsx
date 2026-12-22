'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, Crown, Pause, Play } from 'lucide-react';
import { useMarketplace } from '@/components/MarketplaceContext';
import { ProductArt } from '@/components/ProductArt';
import { formatFcfa, priceFrom } from '@/lib/pricing';
import { resolvePublicPageContent } from '@/lib/public-page';
import type { Brand, BrandBanner, Product, PublicPageContent } from '@/lib/types';

interface StackEntry {
  brand: Brand;
  product: Product;
}

const SLIDE_IMAGES: Record<string, string> = {
  hair: '/images/brands/hair.png',
  essence: '/images/brands/essence.png',
  sandale: '/images/brands/sandale.png',
  epices: '/images/brands/epices.svg',
};

export function HeroBgCarousel({
  stackItems,
  banners = [],
  publicPage,
}: {
  stackItems: StackEntry[];
  banners?: BrandBanner[];
  publicPage?: PublicPageContent;
}) {
  const { branding, brands, storeSettings } = useMarketplace();
  const pageContent = publicPage ?? resolvePublicPageContent(storeSettings);
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const bgSlides =
    stackItems.length > 0
      ? stackItems.map(({ brand, product }) => ({
          key: `${brand.id}-${product.id}`,
          brand,
        }))
      : brands.map((brand) => ({ key: brand.id, brand }));

  const count = bgSlides.length || 1;

  useEffect(() => {
    if (paused || hovered || count <= 1) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % count);
    }, 5500);
    return () => clearInterval(timer);
  }, [paused, hovered, count]);

  function prevSlide() {
    setActiveIdx((prev) => (prev - 1 + count) % count);
  }

  function nextSlide() {
    setActiveIdx((prev) => (prev + 1) % count);
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 45) {
      if (delta < 0) nextSlide();
      else prevSlide();
    }
  }

  const activeEntry = stackItems[activeIdx] ?? stackItems[0];
  const activeBanner = banners.find((b) => b.brand === activeEntry?.brand.id && b.active);

  return (
    <section
      className="hero hero-carousel"
      aria-roledescription="carousel"
      aria-label="Univers de la Maison Rak Group"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Background Cinematic Carousel */}
      <div className="hero-bg-layer" aria-hidden="true">
        {pageContent.heroBgImage ? (
          <div className="hero-bg-slide active">
            <img
              src={pageContent.heroBgImage}
              alt=""
              className="hero-bg-img"
            />
          </div>
        ) : (
          bgSlides.map(({ key, brand }, idx) => (
            <div
              key={key}
              className={`hero-bg-slide ${idx === activeIdx ? 'active' : ''}`}
            >
              <img
                src={brand.cover || SLIDE_IMAGES[brand.id] || '/images/brands/essence.png'}
                alt=""
                className="hero-bg-img"
              />
            </div>
          ))
        )}
        <div className="hero-bg-scrim" />
      </div>

      {/* Foreground Content */}
      <div className="container hero-foreground">
        <div className="hero-top-split">
          <div>
            <div className="hero-badge hero-badge-glass">
              <Crown size={13} color="#C9A56A" />
              <span>
                {pageContent.heroBadge ||
                  (branding.showName && branding.fullName
                    ? `${branding.fullName} · Quatre univers`
                    : 'Quatre univers d’exception')}
              </span>
            </div>
            <h1>
              {pageContent.heroTitle}
              {pageContent.heroTitleAccent ? (
                <>
                  {' '}
                  <em>{pageContent.heroTitleAccent}</em>
                </>
              ) : null}
            </h1>
            <p className="lead">
              {pageContent.heroLead ||
                (branding.showName && branding.name
                  ? `${branding.name} réunit quatre marques signatures qui accompagnent votre quotidien et vos grandes occasions : se parfumer, se coiffer, se chausser et sublimer votre table en bio.`
                  : 'Quatre marques signatures qui accompagnent votre quotidien et vos grandes occasions : se parfumer, se coiffer, se chausser et sublimer votre table en bio.')}
            </p>
            <div className="hero-actions">
              <Link className="btn btn-gold" href="/look">
                {pageContent.heroPrimaryCta || 'Composer mon look'} <ArrowRight size={17} />
              </Link>
              <a className="btn btn-outline hero-btn-ghost" href="#universes">
                {pageContent.heroSecondaryCta || 'Découvrir les univers'}
              </a>
            </div>
          </div>

          <div className="hero-facts-glass">
            <div>
              <b>1</b>
              <span>Compte unique</span>
            </div>
            <div>
              <b>1</b>
              <span>Seul panier</span>
            </div>
            <div>
              <b>1</b>
              <span>Seul paiement</span>
            </div>
          </div>
        </div>

        {/* 3 Signature Cards on the Hero Header */}
        <div className="hero-trio-grid">
          {stackItems.map(({ brand, product }, idx) => {
            const bg = product.bg ?? brand.bg;
            const isCurrent = idx === activeIdx;
            return (
              <Link
                key={`${brand.id}-${product.id}`}
                href={`/produits/${product.id}`}
                className={`hero-card ${isCurrent ? 'is-current' : ''}`}
                style={{ '--card-brand-color': brand.color } as React.CSSProperties}
                onMouseEnter={() => setActiveIdx(idx)}
                onFocus={() => setActiveIdx(idx)}
              >
                <div
                  className="hero-card-media"
                  style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                >
                  <ProductArt product={product} />
                  <span className="hero-card-num" style={{ background: brand.color }}>
                    {brand.zone}
                  </span>
                  <span
                    className={`hero-card-brand-logo is-${brand.id}`}
                    aria-hidden="true"
                    style={!brand.logo ? { background: brand.color, color: '#fff' } : undefined}
                  >
                    {brand.logo ? (
                      <img src={brand.logo} alt="" />
                    ) : (
                      <b style={{ fontSize: 13 }}>{brand.shortName.slice(0, 2).toUpperCase()}</b>
                    )}
                  </span>
                  <span className="hero-card-price">
                    Dès {formatFcfa(priceFrom(product))}
                  </span>
                </div>

                <div className="hero-card-body">
                  <span className="hero-card-verb">{brand.verb}</span>
                  <h3>{brand.name}</h3>
                  <p>{brand.tagline}</p>

                  <div className="hero-card-foot">
                    <div className="hero-card-tags">
                      {brand.cats.slice(0, 2).map((cat) => (
                        <span key={cat}>{cat}</span>
                      ))}
                    </div>
                    <span className="hero-card-cta">
                      Entrer <ArrowRight size={14} />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Bottom Carousel Controls Bar */}
        {activeEntry && (
          <div className="hero-carousel-bar">
            <div className="hero-carousel-caption">
              <i
                className="ux-dot"
                style={{
                  background: activeEntry.brand.color,
                  boxShadow: '0 0 0 2px rgba(255,255,255,0.45)',
                }}
              />
              <b>{activeEntry.brand.name}</b>
              <span className="hero-carousel-tagline">
                · {activeBanner?.headline || activeEntry.brand.tagline}
              </span>
            </div>

            <div className="hero-carousel-controls">
              <div className="hero-slide-dots" role="tablist" aria-label="Choisir un univers">
                {stackItems.map(({ brand, product }, idx) => (
                  <button
                    key={`${brand.id}-${product.id}`}
                    type="button"
                    role="tab"
                    aria-selected={idx === activeIdx}
                    aria-label={`Afficher ${product.name}`}
                    className={`hero-slide-indicator ${idx === activeIdx ? 'active' : ''}`}
                    onClick={() => setActiveIdx(idx)}
                  />
                ))}
              </div>
              <button
                type="button"
                className="hero-ctrl-btn"
                onClick={prevSlide}
                aria-label="Slide précédent"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                className="hero-ctrl-btn"
                onClick={nextSlide}
                aria-label="Slide suivant"
              >
                <ChevronRight size={15} />
              </button>
              <button
                type="button"
                className="hero-ctrl-btn"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Reprendre le carrousel' : 'Mettre en pause le carrousel'}
                title={paused ? 'Lecture' : 'Pause'}
              >
                {paused ? <Play size={13} /> : <Pause size={13} />}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
