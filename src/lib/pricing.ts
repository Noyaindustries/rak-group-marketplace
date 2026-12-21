import type {
  BrandId,
  BrandRevenueLine,
  CartItem,
  OrderItemSnapshot,
  PaymentId,
  Product,
  Promotion,
  ShippingId,
  StoreSettings,
  TotalsResult,
  VariantSelection,
} from './types';

export const LOOK_DISCOUNT_RATE = 0.1; // -10% when all 3 brands are in cart
export const FREE_SHIPPING_THRESHOLD = 40000; // 40 000 FCFA
export const PROMO_BIENVENUE_DISCOUNT = 3000; // 3 000 FCFA

export const SHIPPING_OPTIONS = [
  {
    id: 'domicile' as const,
    t: 'Livraison à domicile',
    d: '2 à 3 jours ouvrés · offerte dès 40 000 FCFA',
    price: 3000,
    free: true,
  },
  {
    id: 'express' as const,
    t: 'Express 24 h',
    d: 'Pour toute commande passée avant 13 h',
    price: 6500,
    free: false,
  },
  {
    id: 'relais' as const,
    t: 'Point relais',
    d: '3 à 4 jours ouvrés · offert dès 40 000 FCFA',
    price: 2500,
    free: true,
  },
  {
    id: 'boutique' as const,
    t: "Retrait en boutique Rak'ne",
    d: 'Prêt en 2 h',
    price: 0,
    free: true,
  },
];

export const PAYMENT_OPTIONS = [
  { id: 'momo' as const, t: 'Mobile Money', d: 'Orange Money, Wave, MTN MoMo' },
  {
    id: 'cod' as const,
    t: 'Paiement à la livraison',
    d: 'Espèces, Mobile Money ou TPE à la réception du colis',
  },
  { id: 'card' as const, t: 'Carte bancaire', d: 'Visa, Mastercard · 3-D Secure' },
  { id: 'paypal' as const, t: 'PayPal', d: 'Redirection sécurisée' },
  { id: 'x3' as const, t: 'Paiement en 3× sans frais', d: 'À partir de 60 000 FCFA' },
];

export const COD_PAYMENT_MODES = [
  {
    id: 'cash' as const,
    label: 'Espèces (FCFA)',
    shortLabel: 'Espèces',
    desc: 'Réglez en espèces directement au livreur à la remise du colis',
  },
  {
    id: 'momo_delivery' as const,
    label: 'Mobile Money à la réception',
    shortLabel: 'Mobile Money à la remise',
    desc: 'Wave, Orange Money ou MTN MoMo devant le livreur',
  },
  {
    id: 'tpe_delivery' as const,
    label: 'Carte bancaire (TPE mobile)',
    shortLabel: 'Carte / TPE livreur',
    desc: 'Terminal bancaire mobile sans contact présenté à la livraison',
  },
];

export const SIZE_TABLE = [
  { eu: 35, cm: 22.5, uk: 2.5, us: 5 },
  { eu: 36, cm: 23.2, uk: 3.5, us: 6 },
  { eu: 37, cm: 23.8, uk: 4, us: 6.5 },
  { eu: 38, cm: 24.5, uk: 5, us: 7.5 },
  { eu: 39, cm: 25.1, uk: 6, us: 8.5 },
  { eu: 40, cm: 25.8, uk: 6.5, us: 9 },
  { eu: 41, cm: 26.4, uk: 7.5, us: 10 },
  { eu: 42, cm: 27.1, uk: 8, us: 10.5 },
  { eu: 43, cm: 27.7, uk: 9, us: 11.5 },
];

export function formatFcfa(amount: number): string {
  return Math.round(amount).toLocaleString('fr-FR') + ' FCFA';
}

export function priceFrom(product: Product): number {
  if (product.variants?.length) {
    return Math.min(...product.variants.map((v) => v.p));
  }
  if (product.lengths?.length && typeof product.base === 'number') {
    return product.base;
  }
  return product.price ?? 0;
}

export function hasPriceRange(product: Product): boolean {
  return Boolean((product.variants && product.variants.length > 1) || product.lengths?.length);
}

export function unitPrice(product: Product, sel: VariantSelection): number {
  if (product.variants?.length) {
    const idx = Math.min(sel.v, product.variants.length - 1);
    return product.variants[idx].p;
  }
  if (product.lengths?.length && typeof product.base === 'number') {
    const li = product.li ?? 0;
    const di = product.di ?? 0;
    return product.base + sel.len * li + sel.o2 * di;
  }
  return product.price ?? 0;
}

export function variantLabel(product: Product, sel: VariantSelection): string {
  if (product.variants?.length) {
    const idx = Math.min(sel.v, product.variants.length - 1);
    return product.variants[idx].l;
  }
  if (product.lengths?.length && product.opt2) {
    const inches = product.lengths[Math.min(sel.len, product.lengths.length - 1)];
    const cm = Math.round(inches * 2.54);
    const o2 = product.opt2.values[Math.min(sel.o2, product.opt2.values.length - 1)];
    return `${inches}" (${cm} cm) · ${o2}`;
  }
  if (product.sizes?.length) {
    return `Pointure ${sel.size ?? product.sizes[0]}`;
  }
  return product.sub || product.cat || 'Standard';
}

export function defaultSelection(product: Product, preferredSize = 38): VariantSelection {
  const firstAvailableSize =
    product.sizes?.find((z) => z === preferredSize && !product.out?.includes(z)) ??
    product.sizes?.find((z) => !product.out?.includes(z)) ??
    preferredSize;
  return { v: 0, len: 0, o2: 0, size: firstAvailableSize };
}

export interface PromoEvalResult {
  valid: boolean;
  discount: number;
  freeShipping: boolean;
  promo?: Promotion;
  error?: string;
}

export function evaluatePromoCode(
  rawCode: string | null | undefined,
  subTotal: number,
  items: CartItem[],
  productsById: Map<string, Product>,
  promotions: Promotion[],
  hasLookDiscount: boolean,
  settings?: Partial<StoreSettings>
): PromoEvalResult {
  const code = (rawCode ?? '').trim().toUpperCase();
  if (!code || subTotal <= 0) {
    return { valid: false, discount: 0, freeShipping: false };
  }

  const promo = promotions.find((p) => p.code.toUpperCase() === code);
  if (!promo) {
    return { valid: false, discount: 0, freeShipping: false, error: 'Code promo introuvable.' };
  }
  if (!promo.active) {
    return { valid: false, discount: 0, freeShipping: false, error: 'Ce code promo est désactivé.' };
  }

  const today = new Date().toISOString().slice(0, 10);
  if (promo.startsAt && today < promo.startsAt.slice(0, 10)) {
    return { valid: false, discount: 0, freeShipping: false, error: 'Ce code promo n’est pas encore actif.' };
  }
  if (promo.endsAt && today > promo.endsAt.slice(0, 10)) {
    return { valid: false, discount: 0, freeShipping: false, error: 'Ce code promo est expiré.' };
  }
  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
    return { valid: false, discount: 0, freeShipping: false, error: 'Limite d’utilisation atteinte.' };
  }
  if (subTotal < promo.minOrder) {
    return {
      valid: false,
      discount: 0,
      freeShipping: false,
      error: `Minimum d'achat requis : ${formatFcfa(promo.minOrder)}.`,
    };
  }

  const canStackPercent = settings?.lookStackableWithPercentPromo ?? false;
  if (hasLookDiscount && !promo.stackableWithLook && !(promo.type === 'percent' && canStackPercent)) {
    return {
      valid: false,
      discount: 0,
      freeShipping: false,
      error: 'Non cumulable avec la remise Look complet.',
    };
  }

  let eligibleSub = subTotal;
  if (promo.scope !== 'all') {
    eligibleSub = items.reduce((sum, item) => {
      const product = productsById.get(item.id);
      return product?.brand === promo.scope ? sum + item.price * item.qty : sum;
    }, 0);
    if (eligibleSub <= 0) {
      return {
        valid: false,
        discount: 0,
        freeShipping: false,
        error: 'Aucun article éligible pour cette marque dans le panier.',
      };
    }
  }

  if (promo.type === 'free_shipping') {
    return { valid: true, discount: 0, freeShipping: true, promo };
  }
  if (promo.type === 'percent') {
    const discount = Math.round(eligibleSub * (promo.value / 100));
    return { valid: true, discount: Math.min(eligibleSub, discount), freeShipping: false, promo };
  }
  // fixed or gift_card
  const discount = Math.min(eligibleSub, Math.round(promo.value));
  return { valid: true, discount, freeShipping: false, promo };
}

export function calculateTotals(
  items: CartItem[],
  productsById: Map<string, Product>,
  options: {
    shipId?: ShippingId;
    payId?: PaymentId;
    promoCode?: string | null;
    promotions?: Promotion[];
    settings?: Partial<StoreSettings>;
  } = {}
): TotalsResult {
  const shipId = options.shipId ?? 'domicile';
  const promoCode = (options.promoCode ?? '').trim().toUpperCase();
  const settings = options.settings;

  const sub = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const brandSet = new Set<BrandId>();
  for (const item of items) {
    const product = productsById.get(item.id);
    if (product) brandSet.add(product.brand);
  }
  const brands = Array.from(brandSet);

  const lookEnabled = settings?.lookDiscountEnabled ?? true;
  const lookRate = settings?.lookDiscountRate ?? LOOK_DISCOUNT_RATE;
  const look = lookEnabled && brands.length >= 3 ? Math.round(sub * lookRate) : 0;

  let promo = 0;
  let forceFreeShip = false;

  if (options.promotions && options.promotions.length > 0) {
    const evalRes = evaluatePromoCode(
      promoCode,
      sub,
      items,
      productsById,
      options.promotions,
      look > 0,
      settings
    );
    if (evalRes.valid) {
      promo = evalRes.discount;
      forceFreeShip = evalRes.freeShipping;
    }
  } else if (promoCode === 'BIENVENUE' && sub > 0) {
    promo = PROMO_BIENVENUE_DISCOUNT;
  }

  const base = Math.max(0, Math.round(sub - look - promo));
  const freeThreshold = settings?.freeShippingThreshold ?? FREE_SHIPPING_THRESHOLD;

  const shipOpt = SHIPPING_OPTIONS.find((s) => s.id === shipId) ?? SHIPPING_OPTIONS[0];
  const ship =
    items.length === 0 || forceFreeShip
      ? 0
      : shipOpt.free && base >= freeThreshold
        ? 0
        : shipOpt.price;

  const isCod = options.payId === 'cod' || options.payId === 'cash-delivery';
  const rawCodFee = settings?.codFee ?? 0;
  const codFee =
    items.length === 0 || !isCod || shipId === 'boutique'
      ? 0
      : Math.max(0, Math.round(rawCodFee));

  return {
    sub: Math.round(sub),
    count,
    brands,
    look,
    promo,
    base,
    ship,
    codFee,
    total: Math.round(base + ship + codFee),
  };
}

export function computeBrandBreakdown(
  items: OrderItemSnapshot[],
  totalDiscount: number
): BrandRevenueLine[] {
  const grossByBrand = new Map<BrandId, number>();
  let totalGross = 0;

  for (const item of items) {
    const lineTotal = item.price * item.qty;
    totalGross += lineTotal;
    grossByBrand.set(item.brand, (grossByBrand.get(item.brand) ?? 0) + lineTotal);
  }

  const lines: BrandRevenueLine[] = [];
  for (const [brand, gross] of grossByBrand.entries()) {
    const ratio = totalGross > 0 ? gross / totalGross : 0;
    const discountShare = Math.round(totalDiscount * ratio);
    lines.push({
      brand,
      gross: Math.round(gross),
      discountShare,
      net: Math.round(gross - discountShare),
    });
  }
  return lines;
}

export function recommendShoeSize(cm: number) {
  if (!Number.isFinite(cm) || cm <= 0) return null;
  return SIZE_TABLE.find((row) => row.cm >= cm) ?? null;
}
