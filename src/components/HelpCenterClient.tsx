'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  Headphones,
  MessageCircle,
  RefreshCw,
  Ruler,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { BRANDS } from '@/data/seed';
import { useMarketplace } from '@/components/MarketplaceContext';
import { formatFcfa } from '@/lib/pricing';

interface FaqItem {
  id: string;
  cat: 'Maison Rak' | "Rak'Essence" | 'Rak Hair' | 'Mo Sandale' | 'Livraison & Paiement';
  q: string;
  a: string;
}

export function HelpCenterClient({
  freeShippingThreshold,
  lookDiscountRate,
}: {
  freeShippingThreshold: number;
  lookDiscountRate: number;
}) {
  const { openSizeGuide, openAdviceModal, notify, brands } = useMarketplace();
  const [faqCat, setFaqCat] = useState<'Toutes' | FaqItem['cat']>('Toutes');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string>('f1');
  const [submitting, setSubmitting] = useState(false);
  const [contact, setContact] = useState({
    orderNo: '',
    brand: 'essence',
    type: 'Question produit / commande',
    reason: 'Demande d’information',
    email: '',
    comment: '',
  });

  const faqs: FaqItem[] = useMemo(
    () => [
      {
        id: 'f1',
        cat: 'Maison Rak',
        q: 'Comment fonctionne le panier unique pour les trois marques ?',
        a: `Vous pouvez ajouter des parfums Rak'Essence, des perruques Rak Hair et des sandales Mo Sandale dans le même panier. Vous passez une seule commande, réglez en une seule transaction et profitez automatiquement de −${Math.round(lookDiscountRate * 100)} % dès qu'un article de chaque marque est présent.`,
      },
      {
        id: 'f2',
        cat: 'Livraison & Paiement',
        q: 'À partir de quel montant la livraison est-elle offerte ?',
        a: `La livraison à domicile et en point relais est offerte dès ${formatFcfa(freeShippingThreshold)} d'achat, toutes marques confondues. Le retrait en boutique Rak Group (prêt en 2 h) est toujours gratuit.`,
      },
      {
        id: 'f3',
        cat: 'Livraison & Paiement',
        q: 'Quels moyens de paiement sont acceptés ?',
        a: 'Paiement à la livraison (espèces, Mobile Money ou TPE à la réception), Mobile Money (Orange Money, Wave, MTN MoMo, Moov Money), Carte bancaire (Visa, Mastercard 3-D Secure), PayPal et paiement en 3× sans frais dès 60 000 FCFA.',
      },
      {
        id: 'f9',
        cat: 'Livraison & Paiement',
        q: 'Comment fonctionne le paiement à la livraison ?',
        a: 'Sélectionnez « Paiement à la livraison » à l’étape 4 du tunnel de commande et indiquez votre numéro de téléphone joignable. Aucun montant n’est débité en ligne : notre livreur vous contacte avant passage et vous réglez directement à la remise du colis (en espèces FCFA, via Mobile Money ou sur terminal TPE).',
      },
      {
        id: 'f4',
        cat: "Rak'Essence",
        q: 'Puis-je retourner un parfum ou une brume ?',
        a: BRANDS.essence.returns + ' Le Pack Découverte vous permet aussi de tester 6 signatures chez vous et d’obtenir un bon d’achat de 10 000 FCFA.',
      },
      {
        id: 'f5',
        cat: 'Rak Hair',
        q: 'Comment choisir la bonne longueur et densité de perruque ?',
        a: 'Chaque fiche Rak Hair convertit les pouces en cm (12" = 30 cm, 20" = 51 cm) et affiche le prix dynamique selon la densité (150 %, 180 %, 250 %). Vous pouvez aussi demander un conseil gratuit par WhatsApp ou visio avec réponse sous 24 h.',
      },
      {
        id: 'f6',
        cat: 'Rak Hair',
        q: 'Quelle est la politique d’hygiène pour les retours Rak Hair ?',
        a: BRANDS.hair.returns,
      },
      {
        id: 'f7',
        cat: 'Mo Sandale',
        q: 'Comment être sûre de ma pointure Mo Sandale ?',
        a: 'Mesurez votre pied en cm et utilisez notre Guide des pointures interactif (équivalences EU / UK / US). En cas d’erreur, l’échange de pointure est gratuit sous 30 jours avec réservation immédiate de la nouvelle taille.',
      },
      {
        id: 'f8',
        cat: 'Mo Sandale',
        q: 'Combien de paires puis-je commander dans une série limitée ?',
        a: 'Les séries limitées numérotées Mo Sandale sont limitées à 2 paires maximum par cliente afin de préserver leur caractère exclusif.',
      },
    ],
    [freeShippingThreshold, lookDiscountRate]
  );

  const visibleFaqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faqs.filter(
      (f) =>
        (faqCat === 'Toutes' || f.cat === faqCat) &&
        (!q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q))
    );
  }, [faqs, faqCat, search]);

  async function submitSupport(e: React.FormEvent) {
    e.preventDefault();
    if (!contact.comment.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/sav', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNo: contact.orderNo.trim() || 'DEMANDE-WEB',
          itemName: `${contact.type} (${contact.email || 'Visiteuse'})`,
          type: contact.type,
          reason: contact.reason,
          comment: contact.comment,
          brand: contact.brand,
          customerEmail: contact.email,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setContact({ ...contact, comment: '' });
        notify(`Demande ${data.ticket.id} transmise à notre service client.`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const cats: Array<'Toutes' | FaqItem['cat']> = [
    'Toutes',
    'Maison Rak',
    'Livraison & Paiement',
    "Rak'Essence",
    'Rak Hair',
    'Mo Sandale',
  ];

  return (
    <div className="container" style={{ paddingBottom: 80 }}>
      <div className="page-title">
        <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Headphones size={12} color="#B08D57" /> Service client &amp; Après-vente
        </div>
        <h1>Centre d&apos;aide Rak Group</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 620 }}>
          Questions fréquentes sur nos trois univers, politique d&apos;hygiène et d&apos;échange de
          pointure, et assistance directe en ligne.
        </p>
      </div>

      {/* Quick Tools */}
      <div className="promises" style={{ marginBottom: 38 }}>
        <button type="button" className="promise" style={{ textAlign: 'left' }} onClick={openSizeGuide}>
          <div className="ic">
            <Ruler size={20} color="#2F6B5E" />
          </div>
          <h4>Guide des pointures</h4>
          <p>Mesure en cm vers EU, UK et US.</p>
        </button>
        <button
          type="button"
          className="promise"
          style={{ textAlign: 'left' }}
          onClick={() => openAdviceModal()}
        >
          <div className="ic">
            <MessageCircle size={20} color="#8A5A2B" />
          </div>
          <h4>Conseil Rak Hair</h4>
          <p>WhatsApp, visio ou e-mail sous 24 h.</p>
        </button>
        <Link href="/compte?tab=returns" className="promise">
          <div className="ic">
            <RefreshCw size={20} color="#7A3E5C" />
          </div>
          <h4>Demander un retour</h4>
          <p>Échange pointure offert sous 30 jours.</p>
        </Link>
        <Link href="/compte" className="promise">
          <div className="ic">
            <Truck size={20} color="#B08D57" />
          </div>
          <h4>Suivre ma commande</h4>
          <p>Timeline en direct et factures.</p>
        </Link>
      </div>

      {/* Hygiene & Return Policy Banner */}
      <div className="policy" style={{ marginBottom: 34 }}>
        {brands.map((brand) => (
          <div key={brand.id} style={{ background: brand.color }}>
            <b>{brand.name}</b>
            {brand.returns}
          </div>
        ))}
      </div>

      {/* FAQ Search & Categories */}
      <div className="faq-layout">
        <div>
          <div className="faq-search">
            <Search size={17} color="#7A6F66" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une question (ex. pointure, scellé, Mobile Money…)"
            />
          </div>

          <div className="showcase-tabs" style={{ marginTop: 14 }}>
            {cats.map((c) => (
              <button
                key={c}
                type="button"
                className={`showcase-tab ${faqCat === c ? 'active' : ''}`}
                onClick={() => setFaqCat(c)}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="faq-list">
            {visibleFaqs.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id} className={`faq-item ${isOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="faq-q"
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? '' : item.id)}
                  >
                    <div>
                      <span className="eyebrow" style={{ display: 'block', marginBottom: 3 }}>
                        {item.cat}
                      </span>
                      <b>{item.q}</b>
                    </div>
                    <ChevronDown size={18} className="faq-chev" />
                  </button>
                  {isOpen && <div className="faq-a">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>

        {/* Contact Form */}
        <aside className="form-card" style={{ height: 'fit-content' }}>
          <h3>
            <span className="num">
              <ShieldCheck size={14} />
            </span>
            Contacter l&apos;équipe
          </h3>
          <p className="muted" style={{ fontSize: 13.5, marginBottom: 14 }}>
            Votre message crée automatiquement un ticket suivi dans notre back-office SAV.
          </p>
          <form onSubmit={submitSupport}>
            <div className="fields">
              <div className="field full">
                <label>Votre e-mail</label>
                <input
                  type="email"
                  required
                  value={contact.email}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  placeholder="vous@email.com"
                />
              </div>
              <div className="field">
                <label>Univers concerné</label>
                <select
                  value={contact.brand}
                  onChange={(e) => setContact({ ...contact, brand: e.target.value })}
                >
                  <option value="essence">Rak&apos;Essence</option>
                  <option value="hair">Rak Hair</option>
                  <option value="sandale">Mo Sandale</option>
                </select>
              </div>
              <div className="field">
                <label>N° commande (optionnel)</label>
                <input
                  value={contact.orderNo}
                  onChange={(e) => setContact({ ...contact, orderNo: e.target.value })}
                  placeholder="RG-2026-..."
                />
              </div>
              <div className="field full">
                <label>Sujet</label>
                <select
                  value={contact.type}
                  onChange={(e) => setContact({ ...contact, type: e.target.value })}
                >
                  <option>Question produit / commande</option>
                  <option>Suivi de livraison</option>
                  <option>Échange de pointure (gratuit)</option>
                  <option>Partenariat / Presse</option>
                </select>
              </div>
              <div className="field full">
                <label>Votre message</label>
                <textarea
                  rows={4}
                  required
                  value={contact.comment}
                  onChange={(e) => setContact({ ...contact, comment: e.target.value })}
                  placeholder="Expliquez-nous comment vous accompagner…"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-dark btn-block"
              style={{ marginTop: 14 }}
            >
              {submitting ? 'Envoi…' : 'Envoyer au service client'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
