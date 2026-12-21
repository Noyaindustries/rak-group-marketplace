import Link from 'next/link';
import { ArrowRight, Clock, Crown, MapPin, ShieldCheck, Sparkles, Store } from 'lucide-react';
import { resolveBrandIdentity } from '@/lib/branding';
import { getActiveBrands } from '@/lib/brands';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

const BOUTIQUES = [
  {
    city: 'Abidjan · Flagship Plateau',
    image: '/images/brands/essence.png',
    address: 'Avenue Chardy, Immeuble Le Sillage',
    hours: 'Lun–Sam · 9 h 30 – 19 h 30',
    services: 'Click & Collect 2 h · Essai pointures · Conseil capillaire privé',
  },
  {
    city: 'Dakar · Salon Almadies',
    image: '/images/brands/hair.png',
    address: 'Route des Almadies, Résidence Horizon',
    hours: 'Lun–Sam · 10 h – 20 h',
    services: 'Bar à parfums · Prise de mesures lace & perruques',
  },
  {
    city: 'Paris · Showroom Marais',
    image: '/images/brands/sandale.png',
    address: '48 Rue de Charonne, 75011 Paris',
    hours: 'Mar–Dim · 11 h – 19 h',
    services: 'Retrait gratuit · Échanges Mo Sandale · Coffrets sur mesure',
  },
];

export default async function MaisonPage() {
  const db = await readDb();
  const branding = resolveBrandIdentity(db.storeSettings);
  const activeBrands = getActiveBrands(db.brands);
  const lookPct = Math.round(db.storeSettings.lookDiscountRate * 100);

  return (
    <div className="container" style={{ paddingBottom: 80 }}>
      <div className="page-title">
        <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Crown size={12} color="#B08D57" /> Une seule maison, quatre univers
        </div>
        <h1>
          {branding.showName && branding.fullName
            ? `La Maison ${branding.fullName}`
            : 'La Maison'}
        </h1>
        <p className="muted" style={{ marginTop: 10, maxWidth: 660 }}>
          Née pour simplifier et sublimer le quotidien comme les grandes cérémonies,{' '}
          {branding.showName && branding.name ? branding.name : 'notre maison'} réunit
          quatre maisons complémentaires — se parfumer, se coiffer, se chausser et cuisiner 100 % bio —
          dans une expérience unifiée : un compte unique, un seul panier et un seul paiement.
        </p>
      </div>

      {/* Manifesto */}
      <section className="maison-manifesto">
        <div>
          <span className="eyebrow" style={{ color: 'var(--gold2)' }}>
            Notre promesse
          </span>
          <h2 style={{ fontSize: 'clamp(30px, 4vw, 46px)', margin: '10px 0 14px' }}>
            L&apos;allure de la tête <em>aux pieds</em>
          </h2>
          <p style={{ opacity: 0.85, fontSize: 15, lineHeight: 1.7 }}>
            Fini les commandes dispersées et les fiches produits floues. Chaque création est
            documentée avec précision (pyramide olfactive, longueur en pouces et en cm, densité,
            chaussant en cm) et bénéficie de <b>−{lookPct} % automatiques</b> lorsque vous composez un
            look réunissant les trois univers.
          </p>
          <div className="hero-actions" style={{ marginTop: 22 }}>
            <Link href="/look" className="btn btn-gold">
              Composer mon look <ArrowRight size={16} />
            </Link>
            <Link href="/offres" className="btn btn-outline" style={{ borderColor: 'rgba(255,255,255,0.4)', color: '#fff' }}>
              Voir les offres
            </Link>
          </div>
        </div>
        <div className="maison-pillars">
          <div>
            <Sparkles size={18} color="#C9A56A" />
            <b>Exigence produit</b>
            <span>Cheveux 100 % humains Remy, cuirs sélectionnés, extraits longue tenue.</span>
          </div>
          <div>
            <ShieldCheck size={18} color="#C9A56A" />
            <b>Service attentif</b>
            <span>Conseil capillaire gratuit sous 24 h et échange de pointure offert 30 j.</span>
          </div>
          <div>
            <Store size={18} color="#C9A56A" />
            <b>Logistique unifiée</b>
            <span>Un seul colis groupé, suivi en temps réel et Click &amp; Collect en 2 h.</span>
          </div>
        </div>
      </section>

      {/* Houses */}
      <section style={{ marginTop: 54 }}>
        <div className="section-head" style={{ marginBottom: 22 }}>
          <div>
            <div className="eyebrow">Nos {activeBrands.length} signatures</div>
            <h2>
              {activeBrands.length} savoir-faire, <em>une maison</em>
            </h2>
          </div>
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
                <img src={brand.cover || '/images/brands/essence.png'} alt={brand.name} className="ucard-img" />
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
                <p>{brand.desc}</p>
                <span className="go">
                  Découvrir l&apos;univers <ArrowRight size={16} />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Physical Boutiques */}
      <section style={{ marginTop: 58 }}>
        <div className="section-head" style={{ marginBottom: 22 }}>
          <div>
            <div className="eyebrow">Click &amp; Collect 2 h</div>
            <h2>
              Nos boutiques &amp; <em>showrooms</em>
            </h2>
          </div>
          <Link href="/aide" className="link">
            Besoin d&apos;aide ? Centre d&apos;aide →
          </Link>
        </div>
        <div className="maison-boutiques">
          {BOUTIQUES.map((shop) => (
            <div key={shop.city} className="maison-boutique-card">
              <div className="maison-boutique-media">
                <img src={shop.image} alt={shop.city} />
                <span className="pill">Boutique officielle</span>
              </div>
              <div className="maison-boutique-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gold)', fontSize: 12, fontWeight: 600 }}>
                  <MapPin size={14} /> Click &amp; Collect 2 h
                </div>
                <h3 style={{ fontSize: 24, margin: '6px 0' }}>{shop.city}</h3>
                <p style={{ fontSize: 14, color: 'var(--ink2)' }}>{shop.address}</p>
                <div className="muted" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
                  <Clock size={13} /> {shop.hours}
                </div>
                <p className="muted" style={{ fontSize: 12.5, marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--line)' }}>
                  {shop.services}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
