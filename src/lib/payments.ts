import type {
  PaymentIconKey,
  PaymentMethodCategory,
  PaymentMethodConfig,
  StoreSettings,
} from './types';

export const DEFAULT_PAYMENT_METHODS: PaymentMethodConfig[] = [
  {
    id: 'visa',
    name: 'Visa',
    description: 'Carte Visa · 3-D Secure',
    category: 'card',
    icon: 'visa',
    accentColor: '#1A1F71',
    active: true,
  },
  {
    id: 'mastercard',
    name: 'Mastercard',
    description: 'Mastercard · 3-D Secure',
    category: 'card',
    icon: 'mastercard',
    accentColor: '#EB001B',
    active: true,
  },
  {
    id: 'apple-pay',
    name: 'Apple Pay',
    description: 'Paiement express Apple Pay',
    category: 'wallet',
    icon: 'apple-pay',
    accentColor: '#111111',
    active: true,
  },
  {
    id: 'wave',
    name: 'Wave',
    description: 'Wave Mobile Money instantané',
    category: 'momo',
    icon: 'wave',
    accentColor: '#1DC4FF',
    active: true,
  },
  {
    id: 'orange-money',
    name: 'Orange Money',
    description: 'Orange Money Côte d’Ivoire & Afrique de l’Ouest',
    category: 'momo',
    icon: 'orange-money',
    accentColor: '#FF6600',
    active: true,
  },
  {
    id: 'mtn-momo',
    name: 'MTN MoMo',
    description: 'MTN Mobile Money',
    category: 'momo',
    icon: 'mtn-momo',
    accentColor: '#FFCC00',
    active: true,
  },
  {
    id: 'paypal',
    name: 'PayPal',
    description: 'Compte PayPal sécurisé',
    category: 'wallet',
    icon: 'paypal',
    accentColor: '#003087',
    active: true,
  },
  {
    id: 'x3',
    name: '3× sans frais',
    description: 'Paiement en 3 fois sans frais dès 60 000 FCFA',
    category: 'installment',
    icon: 'x3',
    accentColor: '#C9A56A',
    highlight: true,
    active: true,
  },
  {
    id: 'cash-delivery',
    name: 'Paiement à la livraison',
    description: 'Espèces, Mobile Money ou TPE à la réception du colis',
    category: 'cash',
    icon: 'cash',
    accentColor: '#2F6B5E',
    active: true,
  },
];

export const PAYMENT_METHOD_PRESETS: Array<Omit<PaymentMethodConfig, 'active'>> = [
  {
    id: 'moov-money',
    name: 'Moov Money',
    description: 'Moov Money / Flooz instantané',
    category: 'momo',
    icon: 'moov-money',
    accentColor: '#0066B3',
  },
  {
    id: 'djamo',
    name: 'Djamo',
    description: 'Carte & compte Djamo',
    category: 'card',
    icon: 'djamo',
    accentColor: '#14264C',
  },
  {
    id: 'google-pay',
    name: 'Google Pay',
    description: 'Paiement rapide Google Pay',
    category: 'wallet',
    icon: 'google-pay',
    accentColor: '#4285F4',
  },
  {
    id: 'free-money',
    name: 'Free Money',
    description: 'Free Money Sénégal & UEMOA',
    category: 'momo',
    icon: 'free-money',
    accentColor: '#E11D48',
  },
  {
    id: 'cinetpay',
    name: 'CinetPay',
    description: 'Passerelle CinetPay multi-opérateurs',
    category: 'wallet',
    icon: 'cinetpay',
    accentColor: '#0EA5E9',
  },
  {
    id: 'amex',
    name: 'Amex',
    description: 'American Express',
    category: 'card',
    icon: 'amex',
    accentColor: '#006FCF',
  },
  {
    id: 'bank-transfer',
    name: 'Virement bancaire',
    description: 'Virement IBAN / UEMOA sous 24–48 h',
    category: 'bank',
    icon: 'bank',
    accentColor: '#5B4B3A',
  },
];

const VALID_CATEGORIES = new Set<PaymentMethodCategory>([
  'card',
  'momo',
  'wallet',
  'installment',
  'cash',
  'bank',
]);

const VALID_ICONS = new Set<PaymentIconKey>([
  'visa',
  'mastercard',
  'apple-pay',
  'google-pay',
  'wave',
  'orange-money',
  'mtn-momo',
  'moov-money',
  'djamo',
  'free-money',
  'paypal',
  'x3',
  'cash',
  'bank',
  'cinetpay',
  'amex',
  'custom',
]);

export function slugifyPaymentId(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

export function sanitizePaymentIconUrl(raw?: string): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  return undefined;
}

export function sanitizePaymentMethods(raw: unknown): PaymentMethodConfig[] {
  if (!Array.isArray(raw)) return DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m }));
  const seen = new Set<string>();
  const list: PaymentMethodConfig[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<PaymentMethodConfig>;
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    if (!name) continue;
    const baseId = slugifyPaymentId(
      typeof obj.id === 'string' && obj.id.trim() ? obj.id : name
    );
    if (!baseId) continue;
    let uniqueId = baseId;
    let suffix = 2;
    while (seen.has(uniqueId)) {
      uniqueId = `${baseId}-${suffix}`;
      suffix += 1;
    }
    seen.add(uniqueId);

    const category: PaymentMethodCategory = VALID_CATEGORIES.has(
      obj.category as PaymentMethodCategory
    )
      ? (obj.category as PaymentMethodCategory)
      : 'wallet';

    const icon: PaymentIconKey = VALID_ICONS.has(obj.icon as PaymentIconKey)
      ? (obj.icon as PaymentIconKey)
      : 'custom';

    const customIconUrl = sanitizePaymentIconUrl(obj.customIconUrl);
    const accentColor =
      typeof obj.accentColor === 'string' && /^#[0-9a-fA-F]{3,6}$/.test(obj.accentColor.trim())
        ? obj.accentColor.trim()
        : '#1B1613';

    list.push({
      id: uniqueId,
      name,
      description:
        typeof obj.description === 'string' && obj.description.trim()
          ? obj.description.trim()
          : name,
      category,
      icon: customIconUrl ? 'custom' : icon,
      customIconUrl,
      accentColor,
      highlight: Boolean(obj.highlight),
      active: obj.active !== false,
    });
  }

  return list;
}

export function resolvePaymentMethods(
  settings?: Partial<StoreSettings> | null
): PaymentMethodConfig[] {
  if (Array.isArray(settings?.paymentMethods)) {
    return settings.paymentMethods;
  }
  return DEFAULT_PAYMENT_METHODS;
}
