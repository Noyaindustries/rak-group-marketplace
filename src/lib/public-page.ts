import type {
  PublicBentoCard,
  PublicFaqItem,
  PublicPageContent,
  PublicPromiseCard,
  StoreSettings,
} from './types';

export const DEFAULT_PUBLIC_PAGE_CONTENT: PublicPageContent = {
  heroBgImage: '',
  heroBadge: '',
  heroTitle: "L'allure de la tête",
  heroTitleAccent: 'aux pieds.',
  heroLead: '',
  heroPrimaryCta: 'Composer mon look',
  heroSecondaryCta: 'Découvrir les univers',
  promises: [
    {
      image: '/images/brands/essence.png',
      title: 'Un compte unique',
      description: 'Vos commandes, favoris et profil beauté pour nos quatre marques.',
    },
    {
      image: '/images/products/e5.png',
      title: 'Un seul panier',
      description: 'Parfum, coiffure, sandales et épices bio réunis dans la même commande.',
    },
    {
      image: '/images/brands/sandale.png',
      title: 'Un seul paiement',
      description: 'Orange Money, Wave ou Paiement à la livraison en toute sécurité.',
    },
    {
      image: '/images/brands/hair.png',
      title: 'Un service attentif',
      description: 'Conseils personnalisés, suivi et après-vente simplifié.',
    },
  ],
  universesEyebrow: '',
  universesTitle: '',
  universesTitleAccent: 'une même exigence',
  universesSubtitle: '',
  lookBannerEyebrow: 'Composer mon look',
  lookBannerTitle: 'Votre look complet,',
  lookBannerTitleAccent: 'en une commande.',
  lookBannerDesc:
    "Choisissez votre coiffure, votre parfum et vos chaussures. Dès qu'un article de chaque marque est dans votre panier, profitez de notre remise Look automatiquement.",
  lookBannerCta: 'Je compose mon look',
  lookBannerImages: ['', '', ''],
  showcaseTitle: 'Best-sellers &',
  showcaseTitleAccent: 'coups de cœur',
  bentoEyebrow: 'Atelier & Transparence',
  bentoTitle: "Savoir-faire d'exception & accompagnement",
  bentoCards: [
    {
      image: '/images/brands/essence.png',
      tag: "Rak'Essence",
      title: 'Sillages haute concentration',
      description:
        'Notes de tête, de cœur et de fond détaillées sur chaque création pour choisir votre signature olfactive sans hésiter.',
      ctaLabel: 'Explorer les parfums',
    },
    {
      image: '/images/brands/hair.png',
      tag: "Rak'hair · Service Conseil",
      title: 'Longueur & densité certifiées',
      description: '150 %, 180 % ou 250 % — nos expertes vous guident gratuitement sous 24 h.',
      ctaLabel: 'Demander un conseil gratuit',
    },
    {
      image: '/images/brands/sandale.png',
      tag: 'Mô Sandales · Sur-mesure',
      title: 'Pointure juste & échange offert',
      description: 'Mesurez votre pied en cm avec notre calculateur instantané EU / UK / US.',
      ctaLabel: 'Ouvrir le guide pointures',
    },
    {
      image: '/images/products/e5.png',
      tag: 'Conciergerie',
      title: 'Écrin cadeau & carte manuscrite',
      description:
        'Option emballage premium disponible dans votre panier unique, avec suivi en temps réel et points fidélité cumulés.',
      ctaLabel: '',
    },
  ],
  clubEyebrow: 'Club Privilège Unifié',
  clubTitle: 'Simulez vos avantages fidélité',
  clubDesc: "Chaque franc dépensé dans l'un de nos univers crédite votre compte unique.",
  faqEyebrow: 'Questions fréquentes',
  faqTitle: "Tout comprendre en un coup d'œil",
  faqs: [
    {
      q: 'Comment fonctionne la remise −10 % Look complet ?',
      a: "Dès que votre panier réunit au moins un article de chacune des trois maisons (Rak'Essence, Rak'hair et Mô Sandales), la remise de 10 % s'applique automatiquement au total, en une seule transaction.",
    },
    {
      q: 'Quels sont les délais et frais de livraison ?',
      a: 'La livraison à domicile (2 à 3 jours ouvrés) et le point relais sont offerts dès 40 000 FCFA. Une option Express 24 h est disponible pour toute commande validée avant 13 h, ainsi que le retrait en boutique prêt en 2 h.',
    },
    {
      q: 'Puis-je échanger une paire Mô Sandales si la pointure ne convient pas ?',
      a: "Oui. Si la pointure ne convient pas, le premier échange de pointure est simplifié et offert sur présentation de la paire non portée en extérieur.",
    },
    {
      q: "Comment recevoir un avis personnalisé avant de commander une perruque Rak'hair ?",
      a: "Cliquez sur « Conseil Rak'hair » à tout moment depuis le menu ou une fiche produit : nos spécialistes vous conseillent sur la texture, la longueur et la densité sous 24 h ouvrées par WhatsApp, visio ou e-mail.",
    },
    {
      q: 'Quels moyens de paiement acceptez-vous ?',
      a: 'Vous réglez vos commandes en un seul paiement sécurisé via Orange Money, Wave ou par paiement à la livraison (espèces, Orange Money ou Wave à la réception du colis).',
    },
  ],
  footerTagline: '',
};

const DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|avif|gif);base64,[a-zA-Z0-9+/=]+$/i;

export function sanitizePublicImageUrl(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (DATA_IMAGE_RE.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function cleanText(raw: unknown, fallback: string, maxLen = 600): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen);
}

function sanitizePromiseCard(raw: unknown, fallback: PublicPromiseCard): PublicPromiseCard {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    image: sanitizePublicImageUrl(obj.image, fallback.image),
    title: cleanText(obj.title, fallback.title, 120) || fallback.title,
    description: cleanText(obj.description, fallback.description, 320),
  };
}

function sanitizeBentoCard(raw: unknown, fallback: PublicBentoCard): PublicBentoCard {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    image: sanitizePublicImageUrl(obj.image, fallback.image),
    tag: cleanText(obj.tag, fallback.tag ?? '', 80),
    title: cleanText(obj.title, fallback.title, 140) || fallback.title,
    description: cleanText(obj.description, fallback.description, 360),
    ctaLabel: cleanText(obj.ctaLabel, fallback.ctaLabel ?? '', 80),
  };
}

export function sanitizePublicPageContent(raw: unknown): PublicPageContent {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const d = DEFAULT_PUBLIC_PAGE_CONTENT;

  const rawPromises = Array.isArray(obj.promises) ? obj.promises : [];
  const promises: PublicPageContent['promises'] = [
    sanitizePromiseCard(rawPromises[0], d.promises[0]),
    sanitizePromiseCard(rawPromises[1], d.promises[1]),
    sanitizePromiseCard(rawPromises[2], d.promises[2]),
    sanitizePromiseCard(rawPromises[3], d.promises[3]),
  ];

  const rawLookImages = Array.isArray(obj.lookBannerImages) ? obj.lookBannerImages : [];
  const lookBannerImages: [string, string, string] = [
    sanitizePublicImageUrl(rawLookImages[0], ''),
    sanitizePublicImageUrl(rawLookImages[1], ''),
    sanitizePublicImageUrl(rawLookImages[2], ''),
  ];

  const rawBento = Array.isArray(obj.bentoCards) ? obj.bentoCards : [];
  const bentoCards: PublicPageContent['bentoCards'] = [
    sanitizeBentoCard(rawBento[0], d.bentoCards[0]),
    sanitizeBentoCard(rawBento[1], d.bentoCards[1]),
    sanitizeBentoCard(rawBento[2], d.bentoCards[2]),
    sanitizeBentoCard(rawBento[3], d.bentoCards[3]),
  ];

  let faqs: PublicFaqItem[] = d.faqs.map((item) => ({ ...item }));
  if (Array.isArray(obj.faqs)) {
    const cleanedFaqs = obj.faqs
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        q: cleanText(item.q, '', 220),
        a: cleanText(item.a, '', 800),
      }))
      .filter((item) => item.q.length > 0 && item.a.length > 0)
      .slice(0, 12);
    faqs = cleanedFaqs;
  }

  return {
    heroBgImage: sanitizePublicImageUrl(obj.heroBgImage, ''),
    heroBadge: cleanText(obj.heroBadge, d.heroBadge, 140),
    heroTitle: cleanText(obj.heroTitle, d.heroTitle, 140) || d.heroTitle,
    heroTitleAccent: cleanText(obj.heroTitleAccent, d.heroTitleAccent, 120),
    heroLead: cleanText(obj.heroLead, d.heroLead, 450),
    heroPrimaryCta: cleanText(obj.heroPrimaryCta, d.heroPrimaryCta, 80) || d.heroPrimaryCta,
    heroSecondaryCta: cleanText(obj.heroSecondaryCta, d.heroSecondaryCta, 80) || d.heroSecondaryCta,
    promises,
    universesEyebrow: cleanText(obj.universesEyebrow, d.universesEyebrow, 100),
    universesTitle: cleanText(obj.universesTitle, d.universesTitle, 140),
    universesTitleAccent: cleanText(obj.universesTitleAccent, d.universesTitleAccent, 120),
    universesSubtitle: cleanText(obj.universesSubtitle, d.universesSubtitle, 400),
    lookBannerEyebrow: cleanText(obj.lookBannerEyebrow, d.lookBannerEyebrow, 100) || d.lookBannerEyebrow,
    lookBannerTitle: cleanText(obj.lookBannerTitle, d.lookBannerTitle, 140) || d.lookBannerTitle,
    lookBannerTitleAccent: cleanText(obj.lookBannerTitleAccent, d.lookBannerTitleAccent, 120),
    lookBannerDesc: cleanText(obj.lookBannerDesc, d.lookBannerDesc, 450) || d.lookBannerDesc,
    lookBannerCta: cleanText(obj.lookBannerCta, d.lookBannerCta, 80) || d.lookBannerCta,
    lookBannerImages,
    showcaseTitle: cleanText(obj.showcaseTitle, d.showcaseTitle, 120) || d.showcaseTitle,
    showcaseTitleAccent: cleanText(obj.showcaseTitleAccent, d.showcaseTitleAccent, 120),
    bentoEyebrow: cleanText(obj.bentoEyebrow, d.bentoEyebrow, 100) || d.bentoEyebrow,
    bentoTitle: cleanText(obj.bentoTitle, d.bentoTitle, 160) || d.bentoTitle,
    bentoCards,
    clubEyebrow: cleanText(obj.clubEyebrow, d.clubEyebrow, 100) || d.clubEyebrow,
    clubTitle: cleanText(obj.clubTitle, d.clubTitle, 160) || d.clubTitle,
    clubDesc: cleanText(obj.clubDesc, d.clubDesc, 360) || d.clubDesc,
    faqEyebrow: cleanText(obj.faqEyebrow, d.faqEyebrow, 100) || d.faqEyebrow,
    faqTitle: cleanText(obj.faqTitle, d.faqTitle, 160) || d.faqTitle,
    faqs,
    footerTagline: cleanText(obj.footerTagline, d.footerTagline, 360),
  };
}

export function resolvePublicPageContent(settings?: Partial<StoreSettings>): PublicPageContent {
  return sanitizePublicPageContent(settings?.publicPage);
}
