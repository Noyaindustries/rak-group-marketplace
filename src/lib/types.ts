export type CoreBrandId = 'essence' | 'hair' | 'sandale' | 'epices';
export type BrandId = string;

export type ProductShape =
  | 'bottle'
  | 'mist'
  | 'oil'
  | 'box'
  | 'minis'
  | 'wig'
  | 'bob'
  | 'weave'
  | 'closure'
  | 'serum'
  | 'sandal'
  | 'mule'
  | 'heel'
  | 'sneaker'
  | 'jar'
  | 'pouch';

export interface Brand {
  id: BrandId;
  name: string;
  shortName: string;
  logo: string;
  cover: string;
  verb: string;
  zone: string;
  color: string;
  dark: string;
  soft: string;
  bg: [string, string];
  tagline: string;
  desc: string;
  cats: string[];
  commits: Array<{ icon: string; title: string; subtitle: string }>;
  returns: string;
  active?: boolean;
  order?: number;
  isCore?: boolean;
}

export interface ProductVariant {
  l: string;
  p: number;
}

export interface ProductSeo {
  title: string;
  description: string;
  slug: string;
}

export interface Product {
  id: string;
  brand: BrandId;
  cat: string;
  name: string;
  sub: string;
  shape: ProductShape;
  c: string;
  image?: string;
  bg?: [string, string];
  badge?: string;
  old?: number;
  rating: number;
  reviews: number;
  stock: number;
  desc: string;
  // Back-office PIM fields
  sku?: string;
  lowStockThreshold?: number;
  preorder?: boolean;
  preorderDate?: string;
  active?: boolean;
  seo?: ProductSeo;
  // Rak'Essence
  family?: string;
  conc?: string;
  tenue?: string;
  sillage?: string;
  notes?: { top: string; heart: string; base: string };
  variants?: ProductVariant[];
  // Rak Hair
  texture?: string;
  hairType?: string;
  lace?: string;
  color?: string;
  lengths?: number[];
  opt2?: { label: string; values: string[] };
  base?: number;
  li?: number;
  di?: number;
  // Mo Sandale
  price?: number;
  sizes?: number[];
  out?: number[];
  material?: string;
  sole?: string;
  heel?: string;
  fit?: string;
  colors?: string;
  limited?: { total: number; left: number; no: string };
  // Vos Épices 100% BIO
  origin?: string;
  bioCert?: string;
  intensity?: string;
  usage?: string;
}

export interface VariantSelection {
  v: number;
  len: number;
  o2: number;
  size: number | null;
}

export interface CartItem {
  key: string;
  id: string;
  label: string;
  price: number;
  qty: number;
  name?: string;
  brand?: BrandId;
}

export type ShippingId = 'domicile' | 'express' | 'relais' | 'boutique';
export type PaymentId = string;
export type CodPaymentMode = 'cash' | 'momo_delivery' | 'tpe_delivery';
export type OrderPaymentStatus = 'paid' | 'cod_pending' | 'cod_collected' | 'refunded';

export type PaymentMethodCategory =
  | 'card'
  | 'momo'
  | 'wallet'
  | 'installment'
  | 'cash'
  | 'bank';

export type PaymentIconKey =
  | 'visa'
  | 'mastercard'
  | 'apple-pay'
  | 'google-pay'
  | 'wave'
  | 'orange-money'
  | 'mtn-momo'
  | 'moov-money'
  | 'djamo'
  | 'free-money'
  | 'paypal'
  | 'x3'
  | 'cash'
  | 'bank'
  | 'cinetpay'
  | 'amex'
  | 'custom';

export interface PaymentMethodConfig {
  id: string;
  name: string;
  description: string;
  category: PaymentMethodCategory;
  icon: PaymentIconKey;
  customIconUrl?: string;
  accentColor?: string;
  highlight?: boolean;
  active: boolean;
}

export interface ShippingOption {
  id: ShippingId;
  t: string;
  d: string;
  price: number;
  free?: boolean;
}

export interface PaymentOption {
  id: PaymentId;
  t: string;
  d: string;
}

export interface TotalsResult {
  sub: number;
  count: number;
  brands: BrandId[];
  look: number;
  promo: number;
  base: number;
  ship: number;
  codFee: number;
  total: number;
}

export interface BrandRevenueLine {
  brand: BrandId;
  gross: number;
  discountShare: number;
  net: number;
}

export type LineFulfillmentStatus = 'pending' | 'packed' | 'shipped' | 'refunded';

export interface OrderItemSnapshot {
  id: string;
  brand: BrandId;
  name: string;
  label: string;
  price: number;
  qty: number;
  fulfillmentStatus?: LineFulfillmentStatus;
}

export type OrderStatus = 1 | 2 | 3 | 4 | 5; // 1: Payée, 2: En préparation, 3: Expédiée, 4: Livrée, 5: Remboursée / Annulée

export interface Order {
  no: string;
  date: string;
  createdAt: string;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  items: OrderItemSnapshot[];
  subTotal: number;
  lookDiscount: number;
  promoDiscount: number;
  shippingCost: number;
  total: number;
  status: OrderStatus;
  ship: string;
  pay: string;
  isCod?: boolean;
  paymentStatus?: OrderPaymentStatus;
  codMode?: CodPaymentMode;
  codFee?: number;
  deliveryNote?: string;
  codCollectedAt?: string;
  giftWrap?: boolean;
  giftMessage?: string;
  breakdown: BrandRevenueLine[];
  carrier?: string;
  trackingNumber?: string;
  internalNote?: string;
  refundedAmount?: number;
  refundReason?: string;
  voucherCode?: string;
  promoCodeUsed?: string;
}

export interface BeautyProfile {
  olfactoryFamilies: string[];
  hairTexture: string[];
  hairLength: string[];
  shoeSize: string[];
  occasions: string[];
}

export interface CustomerAddress {
  id: string;
  label: string;
  fullName: string;
  street: string;
  zip: string;
  city: string;
  country: string;
  phone: string;
  isDefault: boolean;
}

export type SavTicketStatus =
  | 'Ouvert'
  | 'Validé'
  | 'Colis reçu'
  | 'En cours'
  | 'Remboursé'
  | 'Échangé'
  | 'Résolu';

export interface SavMessage {
  id: string;
  author: string;
  role: 'agent' | 'client' | 'system';
  text: string;
  createdAt: string;
}

export interface SavTicket {
  id: string;
  orderNo: string;
  itemName: string;
  type: string;
  reason: string;
  comment: string;
  status: SavTicketStatus;
  createdAt: string;
  brand?: BrandId;
  customerEmail?: string;
  hygieneSealChecked?: boolean;
  returnLabelCode?: string;
  refundAmount?: number;
  voucherCode?: string;
  messages?: SavMessage[];
}

export type AdviceStatus = 'Nouvelle' | 'Contactée' | 'Convertie' | 'Archivée';

export interface AdviceRequest {
  id: string;
  productName: string;
  firstName: string;
  occasion: string;
  texture: string;
  channel: string;
  message: string;
  createdAt: string;
  status?: AdviceStatus;
  assignedTo?: string;
  advisorNote?: string;
  recommendedProductId?: string;
}

export type PromoType = 'percent' | 'fixed' | 'free_shipping' | 'gift_card';

export interface Promotion {
  id: string;
  code: string;
  name: string;
  type: PromoType;
  value: number;
  minOrder: number;
  scope: BrandId | 'all';
  stackableWithLook: boolean;
  maxUses: number | null;
  usedCount: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
  createdAt: string;
}

export interface FlashSale {
  id: string;
  name: string;
  brand: BrandId | 'all';
  discountPercent: number;
  productIds: string[];
  startsAt: string;
  endsAt: string;
  active: boolean;
}

export interface BrandIdentity {
  name: string;
  subtitle: string;
  fullName: string;
  logo: string;
  showName: boolean;
  showLogo: boolean;
}

export interface PublicPromiseCard {
  image: string;
  title: string;
  description: string;
}

export interface PublicBentoCard {
  image: string;
  tag?: string;
  title: string;
  description: string;
  ctaLabel?: string;
}

export interface PublicFaqItem {
  q: string;
  a: string;
}

export interface PublicPageContent {
  heroBgImage: string;
  heroBadge: string;
  heroTitle: string;
  heroTitleAccent: string;
  heroLead: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  promises: [
    PublicPromiseCard,
    PublicPromiseCard,
    PublicPromiseCard,
    PublicPromiseCard,
  ];
  universesEyebrow: string;
  universesTitle: string;
  universesTitleAccent: string;
  universesSubtitle: string;
  lookBannerEyebrow: string;
  lookBannerTitle: string;
  lookBannerTitleAccent: string;
  lookBannerDesc: string;
  lookBannerCta: string;
  lookBannerImages: [string, string, string];
  showcaseTitle: string;
  showcaseTitleAccent: string;
  bentoEyebrow: string;
  bentoTitle: string;
  bentoCards: [
    PublicBentoCard,
    PublicBentoCard,
    PublicBentoCard,
    PublicBentoCard,
  ];
  clubEyebrow: string;
  clubTitle: string;
  clubDesc: string;
  faqEyebrow: string;
  faqTitle: string;
  faqs: PublicFaqItem[];
  footerTagline: string;
}

export interface StoreSettings {
  storeName: string;
  brandName: string;
  brandSubtitle: string;
  brandLogo: string;
  showBrandName: boolean;
  showBrandLogo: boolean;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  supportHours: string;
  lookDiscountRate: number;
  lookDiscountEnabled: boolean;
  lookStackableWithPercentPromo: boolean;
  freeShippingThreshold: number;
  standardShippingFee: number;
  expressShippingFee: number;
  relayShippingFee: number;
  limitedMaxQtyPerCustomer: number;
  loyaltyFcfaPerPoint: number;
  announcementBar: string;
  giftWrapFee: number;
  defaultLowStockThreshold: number;
  allowGuestCheckout: boolean;
  autoApproveReviews: boolean;
  maintenanceMode: boolean;
  codEnabled?: boolean;
  codFee?: number;
  codMaxAmount?: number;
  codSeeded?: boolean;
  testDataPurged?: boolean;
  publicPage?: Partial<PublicPageContent>;
  paymentMethods: PaymentMethodConfig[];
}

export interface CustomerPreferences {
  preferredShipping: 'standard' | 'express' | 'relay' | 'pickup';
  giftWrapByDefault: boolean;
  newsletterFrequency: 'launches' | 'weekly' | 'monthly';
}

export type StockMovementType = 'restock' | 'order' | 'adjustment' | 'return';

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  brand: BrandId;
  type: StockMovementType;
  delta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  actor: string;
  createdAt: string;
}

export interface StockAlert {
  id: string;
  productId: string;
  productName: string;
  brand: BrandId;
  variantLabel: string;
  email: string;
  notified: boolean;
  createdAt: string;
}

export type CustomerSegment =
  | 'VIP Multi-marques'
  | 'Événement'
  | 'Fidèle Mono-marque'
  | 'Nouvelle'
  | 'À réactiver';

export interface CrmCustomer {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  segment: CustomerSegment;
  loyaltyPoints: number;
  beautyProfile: BeautyProfile;
  consents: {
    newsletter: boolean;
    sms: boolean;
    profiling: boolean;
  };
  preferences?: CustomerPreferences;
  notes: string;
  createdAt: string;
}

export interface CuratedLook {
  id: string;
  slug: string;
  name: string;
  occasion: string;
  description: string;
  hairId: string;
  essenceId: string;
  sandaleId: string;
  active: boolean;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  brand: BrandId | 'all';
  category: string;
  excerpt: string;
  content: string;
  author: string;
  status: 'Publié' | 'Brouillon';
  publishedAt: string;
}

export interface BrandBanner {
  brand: BrandId;
  headline: string;
  tagline: string;
  promoText: string;
  ctaLabel: string;
  active: boolean;
}

export interface ProductReview {
  id: string;
  productId: string;
  productName: string;
  brand: BrandId;
  authorName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  status: 'Approuvé' | 'En attente' | 'Masqué';
  reply?: string;
  createdAt: string;
}

export type AdminRole =
  | 'super_admin'
  | 'manager_essence'
  | 'manager_hair'
  | 'manager_sandale'
  | 'manager_epices'
  | 'logistics'
  | 'sav'
  | 'marketing';

export type AdminModuleId =
  | 'overview'
  | 'orders'
  | 'brands'
  | 'catalog'
  | 'inventory'
  | 'promotions'
  | 'customers'
  | 'sav'
  | 'content'
  | 'team'
  | 'settings';

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  twoFactorEnabled: boolean;
  active: boolean;
  lastLoginAt: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  brand: BrandId;
  description: string;
  image: string;
  featured?: boolean;
  active: boolean;
  order: number;
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  role: 'customer' | 'admin';
  passwordHash: string;
  createdAt: string;
}

export type PublicAuthUser = Omit<AuthUser, 'passwordHash'>;

export interface AuditLog {
  id: string;
  actorName: string;
  actorRole: AdminRole;
  module: AdminModuleId;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface StoreDb {
  brands: Brand[];
  products: Product[];
  categories: Category[];
  authUsers: AuthUser[];
  orders: Order[];
  savTickets: SavTicket[];
  adviceRequests: AdviceRequest[];
  beautyProfile: BeautyProfile;
  addresses: CustomerAddress[];
  loyaltyPoints: number;
  promotions: Promotion[];
  flashSales: FlashSale[];
  storeSettings: StoreSettings;
  stockMovements: StockMovement[];
  stockAlerts: StockAlert[];
  customers: CrmCustomer[];
  looks: CuratedLook[];
  blogPosts: BlogPost[];
  brandBanners: BrandBanner[];
  reviews: ProductReview[];
  staffUsers: StaffUser[];
  auditLogs: AuditLog[];
}
