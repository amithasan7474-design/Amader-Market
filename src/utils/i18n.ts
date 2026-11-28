import defaultBrandLogo from '../assets/brand-logo.png';
import type { HouseItem, LangCode, ProductReview, ProductVariation, SiteSettings, ThemeMode, UserProfile, UserRole } from '../types/marketplace';

export const DEFAULT_BRAND_LOGO = defaultBrandLogo;

const LEGACY_LOCAL_LOGO_PATHS = new Set([
  '/app-logo.png',
  'app-logo.png',
  '/pwa-192x192.png',
  'pwa-192x192.png',
  '/pwa-512x512.png',
  'pwa-512x512.png',
  '/apple-touch-icon.png',
  'apple-touch-icon.png',
]);

export function resolveBrandLogo(rawLogo?: string | null): string {
  const trimmed = (rawLogo || '').trim();
  if (!trimmed || LEGACY_LOCAL_LOGO_PATHS.has(trimmed)) {
    return DEFAULT_BRAND_LOGO;
  }
  return trimmed;
}

export function resolveDesktopBrandLogo(
  siteSettings?: Pick<SiteSettings, 'logo'> | null
): string {
  return resolveBrandLogo(siteSettings?.logo);
}

export function resolveMobileBrandLogo(
  siteSettings?: Pick<SiteSettings, 'logo' | 'mobileLogo'> | null
): string {
  const mobileRaw = (siteSettings?.mobileLogo || '').trim();
  if (mobileRaw && !LEGACY_LOCAL_LOGO_PATHS.has(mobileRaw)) {
    return mobileRaw;
  }
  return resolveBrandLogo(siteSettings?.logo);
}

export const MAIN_SUPER_ADMIN_EMAIL = 'amithasanai7474@gmail.com';
export const SUPER_ADMIN_EMAIL = MAIN_SUPER_ADMIN_EMAIL;
export const CURRENT_APP_URL =
  'https://ais-pre-l3hl2xkkt3d7aaaqxavlta-185636082306.asia-southeast1.run.app';
export const TARGET_WEBSITE_URL = CURRENT_APP_URL;

export function getCurrentAppBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location) {
    const { protocol, hostname, origin } = window.location;
    if (
      /^https?:$/i.test(protocol) &&
      hostname &&
      hostname !== 'localhost' &&
      hostname !== '127.0.0.1' &&
      !hostname.endsWith('.local')
    ) {
      return origin.replace(/\/$/, '');
    }
  }
  return CURRENT_APP_URL;
}

export function getCurrentDisplayHost(): string {
  try {
    return new URL(getCurrentAppBaseUrl()).hostname;
  } catch {
    return 'amader-market';
  }
}

export function buildShortSlug(rawText?: string | null, maxLen = 24): string {
  const cleaned = (rawText || '')
    .trim()
    .replace(/[^\p{L}\p{N}\s-]+/gu, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (!cleaned) return 'item';
  return cleaned.slice(0, maxLen).replace(/-$/g, '') || 'item';
}

export function getShortEntityCode(fullId: string): string {
  const clean = (fullId || '').trim();
  if (clean.length <= 6) return clean;
  return clean.slice(-5);
}

export function getProductShortParam(houseId: string, title?: string): string {
  const slug = buildShortSlug(title, 22);
  const code = getShortEntityCode(houseId);
  return `${slug}~${code}`;
}

export function getProductShareUrl(houseId: string, title?: string): string {
  return `${getCurrentAppBaseUrl()}/?p=${getProductShortParam(houseId, title)}`;
}

export function getStoreShortParam(sellerId: string, storeName?: string): string {
  const slug = buildShortSlug(storeName, 18);
  const code = getShortEntityCode(sellerId);
  return `${slug}~${code}`;
}

export function getStoreShareUrl(sellerId: string, storeName?: string): string {
  return `${getCurrentAppBaseUrl()}/?s=${getStoreShortParam(sellerId, storeName)}`;
}

export function buildProductShareText(
  house: HouseItem,
  siteSettings: SiteSettings,
  _users: UserProfile[],
  lang: LangCode = 'bn'
): { url: string; bodyText: string; fullCopyText: string } {
  const d = house.data || {};
  const url = getProductShareUrl(house.id, d.title);
  const title = (d.title || 'Amader Market Product').trim();

  const now = Date.now();
  const flash = isFlashActive(house, now);
  const c11 = isCampaign11Active(house, siteSettings, now);

  const lines: string[] = [];
  lines.push(`🛍️ *${title}*`);

  if (c11 && flash) {
    lines.push('');
    lines.push(
      lang === 'bn'
        ? '🔥 ১১.১১ ও ফ্ল্যাশ সেলে বিশেষ ডিসকাউন্ট চলছে'
        : '🔥 11.11 & Flash Sale Special Discount Active'
    );
  } else if (c11) {
    lines.push('');
    lines.push(
      lang === 'bn'
        ? '🔥 ১১.১১ সেলে বিশেষ ডিসকাউন্ট চলছে'
        : '🔥 11.11 Sale Special Discount Active'
    );
  } else if (flash) {
    lines.push('');
    lines.push(
      lang === 'bn'
        ? '⚡ ফ্ল্যাশ সেলে বিশেষ ডিসকাউন্ট চলছে'
        : '⚡ Flash Sale Special Discount Active'
    );
  }

  lines.push('');
  lines.push(
    lang === 'bn'
      ? '👉 দেখতে ও অর্ডার করতে ক্লিক করুন'
      : '👉 Tap to view & order'
  );
  lines.push('');
  lines.push('👇');

  const bodyText = lines.join('\n');
  const fullCopyText = `${bodyText}\n${url}`;
  return { url, bodyText, fullCopyText };
}

export async function shareMarketplaceUrl(opts: {
  url: string;
  title: string;
  text?: string;
  copyText?: string;
  onCopied?: () => void;
}): Promise<void> {
  const { url, title, text, copyText, onCopied } = opts;
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text: text || title, url });
      return;
    } catch (err) {
      const name = (err as { name?: string })?.name;
      if (name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(copyText || (text ? `${text}\n${url}` : url));
    onCopied?.();
  } catch {
    // ignore clipboard restrictions
  }
}
export const ROLE_HIERARCHY: UserRole[] = [
  'user',
  'merchant',
  'seller',
  'moderator',
  'manager',
  'partner',
  'admin',
  'super_admin',
];

export function isMainSuperAdminAccount(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === MAIN_SUPER_ADMIN_EMAIL;
}

export function isAssistantSuperAdmin(email?: string | null, role?: string | null): boolean {
  return !isMainSuperAdminAccount(email) && role === 'super_admin';
}

export function isSuperAdminAccount(email?: string | null, role?: string | null): boolean {
  return isMainSuperAdminAccount(email) || role === 'super_admin';
}

export function isModeratorOrAbove(email?: string | null, role?: string | null): boolean {
  return (
    isSuperAdminAccount(email, role) ||
    ['admin', 'partner', 'manager', 'moderator'].includes((role || '').toLowerCase())
  );
}

export function getRoleLabel(
  role?: string | null,
  email?: string | null,
  lang: LangCode = 'bn'
): string {
  if (isMainSuperAdminAccount(email)) {
    return lang === 'bn' ? 'মেইন সুপার এডমিন' : 'Main Super Admin';
  }
  const r = (role || 'user').toLowerCase();
  const labels: Record<string, { bn: string; en: string }> = {
    super_admin: { bn: 'সহকারী সুপার এডমিন', en: 'Assistant Super Admin' },
    admin: { bn: 'এডমিন', en: 'Admin' },
    partner: { bn: 'পার্টনার', en: 'Partner' },
    manager: { bn: 'ম্যানেজার', en: 'Manager' },
    moderator: { bn: 'মডারেটর', en: 'Moderator' },
    merchant: { bn: 'মার্চেন্ট', en: 'Merchant' },
    seller: { bn: 'সেলার', en: 'Seller' },
    user: { bn: 'কাস্টমার', en: 'Customer' },
    guest: { bn: 'অতিথি', en: 'Guest' },
  };
  const found = labels[r] || labels.user;
  return found[lang];
}

export function openExternalUrl(rawUrl: string): void {
  const url = (rawUrl || '').trim();
  if (!url) return;
  const full = /^(https?:|mailto:|tel:)/i.test(url) ? url : `https://${url}`;
  const androidBridge = (
    window as unknown as { AmaderAndroid?: { openExternal?: (u: string) => void } }
  ).AmaderAndroid;
  if (androidBridge?.openExternal) {
    androidBridge.openExternal(full);
    return;
  }
  const anchor = document.createElement('a');
  anchor.href = full;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  defaultTheme: 'dark',
  enableCampaign11: true,
  campaign11V2Enabled: true,
  campaign11Title: '১১.১১ মেগা ক্যাম্পেইন (11.11 Sale)',
  campaign11DurationHours: 48,
  campaign11EndTime: 0,
  enableFlashSale: true,
  telecomAutoScroll: true,
  telecomScrollSpeed: 'normal',
  autoShuffleActive: true,
  autoShuffleSeconds: 15,
  enableDedicatedStore: true,
  storeActivationFee: '',
  enableOrderPreview: true,
  appName: 'Amader Market',
  loadingText: 'Amader Market',
  logo: DEFAULT_BRAND_LOGO,
  mobileLogo: '',
  footerLogo: DEFAULT_BRAND_LOGO,
  footerTitle: 'Amader Market',
  footerSubtitle: 'At Technology Ltd',
  footerDesc: '⏳ সীমিত সংখ্যক সেলার এডমিন নেওয়া হবে — দেরি না করে এখনই আবেদন করুন!',
  facebook: '',
  youtube: '',
  contactEmail: '',
  contactPhone: '',
  adminName: 'At Technology Ltd',
  adminWaNumber: '',
  copyrightYear: '2026',
  footerCopyright: '© 07-03-2026 Amader Market. All Rights Reserved.',
  footerCredit: 'Built with ❤️ by Amader Market By Amit Hasan',
  showFooter: true,
  showFloatingWhatsapp: true,
  topSloganText: 'WORLD BEST SELL',
  topSloganActive: true,
  digitalLoginWarning: 'ডিজিটাল প্রোডাক্ট কিনতে অনুগ্রহ করে লগইন করুন।',
  noticeText: '',
  noticeActive: false,
  noticeSpeed: 'normal',
  enableCOD: true,
  enableAdvance: true,
  enableTelecomSection: true,
  enableDataPackageSelling: true,
  enableWifiCardSection: true,
  maintenance: false,
  registration: true,
  showClock: true,
  showSearch: true,
  advanceBkash: '',
  advanceBkashType: 'Personal',
  advanceNagad: '',
  advanceNagadType: 'Personal',
  advanceRocket: '',
  advanceRocketType: 'Personal',
  enableSslcommerz: false,
  sslcommerzStoreLabel: '',
  sellerCommissionPercent: 0,
  storeBkash: '',
  storeBkashType: 'Personal',
  storeNagad: '',
  storeNagadType: 'Personal',
  enableLoyaltyReward: false,
  enableProductPromo: false,
  partnerStrictMode: true,
  managerBonusAmount: 50,
  managerMinOrderValue: 1000,
  enableLoadingAnim: true,
  enableOfflineOverlay: true,
  categories: ['বাসা', 'দোকান', 'গাড়ি', 'ইলেকট্রনিক্স', 'জমি', 'ফার্নিচার', 'টেলিকম ও সিম', 'অন্যান্য'],
  telecomCategories: ['Robi', 'Circle', 'Grameenphone', 'Banglalink', 'Airtel', 'Teletalk'],
  ads: [],
  pcAds: [],
  coupons: [],
  globalFontSize: 16,
  enableWallet: true,
  autoScrollBanner: true,
  enableStaffSuperAdminChat: true,
  showHeroCard: true,
  showControlExternalLink: true,
  controlExternalUrl: '',
  mainSuperAdminSupportPhone: '',
  assistantSuperAdminSupportPhone: '',
};

const DICT: Record<LangCode, Record<string, string>> = {
  bn: {
    home: 'হোম',
    shop: 'শপ',
    orders: 'অর্ডার',
    control: 'কন্ট্রোল',
    account: 'একাউন্ট',
    wishlist: 'উইশলিস্ট',
    menu: 'মেনু',
    search_ph: 'যেকোনো প্রোডাক্ট, ক্যাটাগরি বা এলাকা খুঁজুন...',
    featured: 'ফিচার্ড কালেকশন',
    all_products: 'সকল প্রোডাক্ট',
    flash_sale: 'ফ্ল্যাশ সেল',
    telecom_zone: 'টেলিকম ও সিম জোন',
    wifi_bazar_zone: 'Wi-Fi Bazar Card জোন',
    no_prod: 'কোনো প্রোডাক্ট পাওয়া যায়নি।',
    load_more: 'আরও প্রোডাক্ট দেখুন',
    login: 'লগইন',
    logout: 'লগআউট',
    register: 'রেজিস্টার',
    cart: 'কার্ট',
    cart_empty: 'আপনার শপিং কার্ট খালি।',
    checkout: 'অর্ডার কনফার্ম করুন',
    order_now: 'এখনি অর্ডার করুন',
    add_cart: 'কার্টে যোগ করুন',
    chat_seller: 'সেলারের সাথে চ্যাট',
    chat_admin: 'এডমিনের সাথে চ্যাট',
    offline_banner: 'অফলাইন মোড — সংরক্ষিত ক্যাশ থেকে দেখানো হচ্ছে',
    sync_now: 'লাইভ সিঙ্ক করুন',
    synced_ok: 'লাইভ সিঙ্ক সম্পন্ন',
    open_website: 'মূল ওয়েবসাইট দেখুন',
    install_app: 'অ্যাপ ইনস্টল করুন',
    control_center: 'ওয়েবসাইট কন্ট্রোল সেন্টার',
    my_purchases: 'আমার কেনাকাটা',
    price: 'মূল্য',
    delivery: 'ডেলিভারি চার্জ',
    inside_dhaka: 'ঢাকার ভেতরে',
    outside_dhaka: 'ঢাকার বাহিরে',
    free_delivery: 'ফ্রি ডেলিভারি প্রযোজ্য',
    cod: 'ক্যাশ অন ডেলিভারি',
    advance: 'অগ্রিম পেমেন্ট (bKash / Nagad)',
    confirm_order: 'অর্ডার সম্পন্ন করুন',
    back: 'পেছনে',
    save: 'সেভ করুন',
    cancel: 'বাতিল',
    delete: 'ডিলিট',
    edit: 'এডিট',
    approve: 'অ্যাপ্রুভ',
    reject: 'রিজেক্ট',
  },
  en: {
    home: 'Home',
    shop: 'Shop',
    orders: 'Orders',
    control: 'Control',
    account: 'Account',
    wishlist: 'Wishlist',
    menu: 'Menu',
    search_ph: 'Search products, categories, or locations...',
    featured: 'Featured Collection',
    all_products: 'All Products',
    flash_sale: 'Flash Sale',
    telecom_zone: 'Telecom & SIM Zone',
    wifi_bazar_zone: 'Wi-Fi Bazar Card Zone',
    no_prod: 'No products matched your search.',
    load_more: 'Load More Products',
    login: 'Login',
    logout: 'Logout',
    register: 'Register',
    cart: 'Cart',
    cart_empty: 'Your shopping cart is empty.',
    checkout: 'Proceed to Checkout',
    order_now: 'Order Now',
    add_cart: 'Add to Cart',
    chat_seller: 'Chat with Seller',
    chat_admin: 'Chat with Admin',
    offline_banner: 'Offline Mode — Viewing locally cached marketplace data',
    sync_now: 'Sync Live',
    synced_ok: 'Live Synced',
    open_website: 'Open Live Website',
    install_app: 'Install App',
    control_center: 'Website Control Center',
    my_purchases: 'My Orders',
    price: 'Price',
    delivery: 'Delivery Charge',
    inside_dhaka: 'Inside Dhaka',
    outside_dhaka: 'Outside Dhaka',
    free_delivery: 'Free Delivery Eligible',
    cod: 'Cash On Delivery',
    advance: 'Advance Payment (bKash / Nagad)',
    confirm_order: 'Confirm Order',
    back: 'Back',
    save: 'Save Changes',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    approve: 'Approve',
    reject: 'Reject',
  },
};

export function tr(lang: LangCode, key: string): string {
  return DICT[lang]?.[key] ?? DICT.bn[key] ?? key;
}

export function formatBDT(amount: number | string | undefined): string {
  const num = Number(amount) || 0;
  return `৳${num.toLocaleString('en-IN')}`;
}

export function getSafeImage(h?: HouseItem | null): string {
  const imgs = h?.data?.imageLinks;
  if (imgs && imgs.length > 0 && imgs[0] && !imgs[0].includes('via.placeholder.com')) {
    return imgs[0];
  }
  const varImg = (h?.data?.variations || []).find(
    (v) => v?.image && !v.image.includes('via.placeholder.com')
  )?.image;
  return varImg || '';
}

export function getAllImages(h?: HouseItem | null): string[] {
  const imgs = (h?.data?.imageLinks || []).filter(
    (u) => Boolean(u) && !u.includes('via.placeholder.com')
  );
  const varImgs = (h?.data?.variations || [])
    .map((v) => v?.image || '')
    .filter((u) => Boolean(u) && !u.includes('via.placeholder.com'));
  return Array.from(new Set([...imgs, ...varImgs]));
}

export function isFlashActive(h: HouseItem, now = Date.now()): boolean {
  if (!h?.data) return false;
  return (
    h.data.saleType === 'flash' &&
    Number(h.data.flashPrice) > 0 &&
    (!h.data.flashEndTime || Number(h.data.flashEndTime) > now)
  );
}

export function isCampaign11Active(
  h: HouseItem,
  settings: SiteSettings,
  _now = Date.now()
): boolean {
  const enabled = settings.campaign11V2Enabled === true ? settings.enableCampaign11 !== false : true;
  if (!enabled) return false;
  const c11 = h?.data?.campaign11;
  return Boolean(c11 && c11.active && Number(c11.discount) > 0);
}

export function getCampaign11RemainingMs(settings: SiteSettings, now = Date.now()): number {
  const end = Number(settings.campaign11EndTime) || 0;
  if (end > now) {
    return end - now;
  }
  const cycleHours = Math.max(1, Number(settings.campaign11DurationHours) || 48);
  const cycleMs = cycleHours * 3600000;
  return cycleMs - (now % cycleMs);
}

export function getCampaign11BadgeLabel(h: HouseItem): string {
  const c11 = h?.data?.campaign11;
  if (!c11 || !c11.active || Number(c11.discount) <= 0) return '11.11';
  const disc = Number(c11.discount) || 0;
  return c11.type === 'percent' ? `11.11 · -${disc}%` : `11.11 · -৳${disc}`;
}

export function getOriginalPrice(h: HouseItem, variationIdx = 0): number {
  const vars = h.data.variations;
  if (vars && vars.length > 0) {
    const v = vars[variationIdx] ?? vars[0];
    return Number(v?.price) || Number(h.data.rent) || 0;
  }
  return Number(h.data.rent) || 0;
}

export function applyItemDiscounts(
  h: HouseItem,
  basePrice: number,
  settings: SiteSettings,
  now = Date.now()
): number {
  let base = Number(basePrice) || 0;
  if (isFlashActive(h, now) && (!h.data.variations || h.data.variations.length === 0)) {
    base = Number(h.data.flashPrice) || base;
  }
  if (isCampaign11Active(h, settings, now)) {
    const c11 = h.data.campaign11!;
    const disc = Number(c11.discount) || 0;
    if (c11.type === 'percent') {
      return Math.max(0, Math.round(base - (base * disc) / 100));
    }
    return Math.max(0, base - disc);
  }
  return base;
}

export function getEffectivePrice(
  h: HouseItem,
  settings: SiteSettings,
  variationIdx = 0,
  now = Date.now()
): number {
  return applyItemDiscounts(h, getOriginalPrice(h, variationIdx), settings, now);
}

export function getVariationEffectivePrice(
  h: HouseItem,
  settings: SiteSettings,
  variation?: ProductVariation | null,
  now = Date.now()
): number {
  if (variation) {
    const base = Number(variation.price) || Number(h.data.rent) || 0;
    return applyItemDiscounts(h, base, settings, now);
  }
  return getEffectivePrice(h, settings, 0, now);
}

export function getStockProgressPercent(h: HouseItem): number {
  const total = Number(h.data.campaign11?.stockTotal) || 100;
  const sold = Number(h.data.campaign11?.stockSold) || 0;
  return Math.min(100, Math.max(8, Math.round((sold / total) * 100)));
}

export function getDisplayOwnerName(h: HouseItem, users: UserProfile[]): string {
  const owner = users.find((u) => u.uid === (h.ownerId || h.data?.ownerId));
  if (owner?.storeName && owner.isStoreActive !== false) return owner.storeName;
  if (h.data?.storeName) return h.data.storeName;
  if (owner?.name) return owner.name;
  return h.data?.ownerName || 'Amader Market';
}

export function getStoreLogoUrl(h: HouseItem, users: UserProfile[]): string {
  const owner = users.find((u) => u.uid === (h.ownerId || h.data?.ownerId));
  if (owner?.storeLogo) return owner.storeLogo;
  if (owner?.profilePic) return owner.profilePic;
  if (h.data?.storeLogo) return h.data.storeLogo;
  return '';
}

export function getParsedReviews(h?: HouseItem | null): ProductReview[] {
  if (!h?.data?.reviews) return [];
  const raw = h.data.reviews;
  if (Array.isArray(raw)) {
    const items: ProductReview[] = [];
    raw.forEach((r, idx) => {
      if (r) items.push({ ...r, reviewId: idx });
    });
    return items.sort((a, b) => (b.date || 0) - (a.date || 0));
  }
  return Object.keys(raw)
    .map((key) => ({ ...raw[key], reviewId: key }))
    .sort((a, b) => (b.date || 0) - (a.date || 0));
}

export function getYouTubeEmbed(url: string): string {
  if (!url) return '';
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^&?#\s]+)/);
  if (match && match[1]) {
    return `https://www.youtube.com/embed/${match[1]}`;
  }
  return '';
}

export function formatDateShort(ts?: number, lang: LangCode = 'bn'): string {
  if (!ts) return '—';
  const d = new Date(Number(ts));
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTimeAgo(ts?: number, lang: LangCode = 'bn'): string {
  if (!ts) return lang === 'bn' ? 'অফলাইন' : 'Offline';
  const diffSec = Math.floor((Date.now() - Number(ts)) / 1000);
  if (diffSec < 60) return lang === 'bn' ? 'এইমাত্র অনলাইন' : 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return lang === 'bn' ? `${diffMin} মিনিট আগে` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return lang === 'bn' ? `${diffHr} ঘণ্টা আগে` : `${diffHr}h ago`;
  return formatDateShort(ts, lang);
}

export function isUserOnline(u: UserProfile): boolean {
  if (!u.isOnline) return false;
  const last = u.lastActive || u.lastLogin || 0;
  return Date.now() - last < 180000;
}

export function getWaLink(phone?: string): string {
  if (!phone) return '#';
  let p = phone.replace(/\D/g, '');
  if (!p.startsWith('88')) p = '88' + p;
  return 'https://wa.me/' + p;
}

export function sortHousesNewestFirst(list: HouseItem[]): HouseItem[] {
  return list
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const ca = Number(a.item.createdAt) || 0;
      const cb = Number(b.item.createdAt) || 0;
      if (ca > 0 && cb > 0 && ca !== cb) return cb - ca;
      if (a.item.id && b.item.id && a.item.id.startsWith('-') && b.item.id.startsWith('-') && a.item.id !== b.item.id) {
        return b.item.id.localeCompare(a.item.id);
      }
      return b.idx - a.idx;
    })
    .map((x) => x.item);
}

export function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  if (items.length <= 1 || seed <= 0) return items;
  const arr = [...items];
  let s = (seed * 2654435761) >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export const DEFAULT_TELECOM_CATEGORIES: string[] = [
  'Robi',
  'Circle',
  'Grameenphone',
  'Banglalink',
  'Airtel',
  'Teletalk',
];

export function getTelecomCategoryLabel(cat: string, lang: LangCode = 'bn'): string {
  const key = (cat || '').trim().toLowerCase();
  const map: Record<string, { bn: string; en: string }> = {
    robi: { bn: 'রবি (Robi)', en: 'Robi' },
    circle: { bn: 'সার্কেল (Circle)', en: 'Circle' },
    grameenphone: { bn: 'গ্রামীণফোন (GP)', en: 'Grameenphone' },
    banglalink: { bn: 'বাংলালিংক (BL)', en: 'Banglalink' },
    airtel: { bn: 'এয়ারটেল (Airtel)', en: 'Airtel' },
    teletalk: { bn: 'টেলিটক (Teletalk)', en: 'Teletalk' },
  };
  return map[key] ? map[key][lang] : cat;
}

export interface ThemePresetMeta {
  id: ThemeMode;
  labelBn: string;
  labelEn: string;
  descBn: string;
  descEn: string;
  isDark: boolean;
  swatchBg: string;
  swatchCard: string;
  swatchAccent: string;
  isAdminExtra?: boolean;
}

export const THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: 'dark',
    labelBn: 'এমারেল্ড ডার্ক (ডিফল্ট)',
    labelEn: 'Emerald Dark',
    descBn: 'ডার্ক বেস',
    descEn: 'Dark Base',
    isDark: true,
    swatchBg: '#071312',
    swatchCard: '#0d1f1d',
    swatchAccent: '#f59e0b',
  },
  {
    id: 'light',
    labelBn: 'ক্লাসিক পার্ল (লাইট)',
    labelEn: 'Classic Pearl Light',
    descBn: 'লাইট বেস',
    descEn: 'Light Base',
    isDark: false,
    swatchBg: '#f6f8f7',
    swatchCard: '#ffffff',
    swatchAccent: '#065f46',
  },
  {
    id: 'cyber_violet',
    labelBn: 'রয়্যাল ভায়োলেট প্রো',
    labelEn: 'Royal Violet Pro',
    descBn: 'ডিপ পার্পল + নিওন ভায়োলেট',
    descEn: 'Deep Purple + Violet Neon',
    isDark: true,
    swatchBg: '#0d0718',
    swatchCard: '#171029',
    swatchAccent: '#a855f7',
    isAdminExtra: true,
  },
  {
    id: 'carbon_amber',
    labelBn: 'ব্ল্যাক গোল্ড লাক্সারি',
    labelEn: 'Carbon Gold Luxury',
    descBn: 'অনিক্স ব্ল্যাক + মেটালিক গোল্ড',
    descEn: 'Onyx Black + Metallic Gold',
    isDark: true,
    swatchBg: '#09090b',
    swatchCard: '#141418',
    swatchAccent: '#eab308',
    isAdminExtra: true,
  },
  {
    id: 'nordic_slate',
    labelBn: 'নর্ডিক কোবাল্ট নাইট',
    labelEn: 'Nordic Cobalt Night',
    descBn: 'মিডনাইট নেভি + ইলেকট্রিক সায়ান',
    descEn: 'Midnight Navy + Electric Cyan',
    isDark: true,
    swatchBg: '#091122',
    swatchCard: '#121d33',
    swatchAccent: '#06b6d4',
    isAdminExtra: true,
  },
  {
    id: 'sunset_coral',
    labelBn: 'কোরাল পিচ লাইট',
    labelEn: 'Sunset Coral Light',
    descBn: 'ওয়ার্ম পোর্সেলিন + কোরাল অরেঞ্জ',
    descEn: 'Warm Porcelain + Coral Accent',
    isDark: false,
    swatchBg: '#fff6f3',
    swatchCard: '#ffffff',
    swatchAccent: '#ea580c',
    isAdminExtra: true,
  },
  {
    id: 'royal_indigo',
    labelBn: 'মডার্ন ইন্ডিগো লাইট',
    labelEn: 'Modern Indigo Light',
    descBn: 'ক্রিস্প স্টুডিও + রয়্যাল ইন্ডিগো',
    descEn: 'Crisp Ice + Royal Indigo',
    isDark: false,
    swatchBg: '#eff4ff',
    swatchCard: '#ffffff',
    swatchAccent: '#4338ca',
    isAdminExtra: true,
  },
  {
    id: 'forest_jade',
    labelBn: 'বোটানিক্যাল জেড লাইট',
    labelEn: 'Botanical Jade Luxe',
    descBn: 'সফট সেজ আইভরি + জেড গ্রিন',
    descEn: 'Sage Ivory + Botanical Jade',
    isDark: false,
    swatchBg: '#edf6f0',
    swatchCard: '#ffffff',
    swatchAccent: '#0f766e',
    isAdminExtra: true,
  },
];

export function isDarkThemePreset(theme?: string | null): boolean {
  const found = THEME_PRESETS.find((t) => t.id === theme);
  if (found) return found.isDark;
  return !['light', 'sunset_coral', 'royal_indigo', 'forest_jade', 'mint_cream', 'warm_sand'].includes(
    (theme || '').toLowerCase()
  );
}

export function isDrivePackageCategory(cat?: string | null): boolean {
  return /(ড্রাইভ\s*প্যাকেজ|drive\s*pack)/i.test((cat || '').trim());
}

export function isClothingCategory(cat?: string | null): boolean {
  return /(পোশাক|কাপড়|কাপড়|বস্ত্র|জামা|টি-শার্ট|টিশার্ট|হুডি|পাঞ্জাবি|শাড়ি|শাড়ি|থ্রি-পিস|ফ্যাশন|লুঙ্গি|গেঞ্জি|প্যান্ট|cloth|fashion|apparel|shirt|hoodie|pant|dress|garment|panjabi|saree|lungi|jacket)/i.test(
    (cat || '').trim()
  );
}

export function isLiquidWeightCategory(cat?: string | null): boolean {
  return /(লিকুইড|তরল|তেল|ঘি|মধু|চাউল|চাল|ডাল|মাছ|মাংস|দুধ|পানি|ওজন|কেজি|গ্রাম|লিটার|মিলি|মশলা|liquid|oil|ghee|honey|grocery|weight|rice|milk|kg|gram|liter|ml)/i.test(
    (cat || '').trim()
  );
}

export function isVipSimProduct(h?: HouseItem | null): boolean {
  return h?.data?.productType === 'vip_sim';
}

export function isWifiCardProduct(h?: HouseItem | null): boolean {
  return h?.data?.productType === 'wifi_bazar_card';
}

export function isTelecomDriveProduct(h?: HouseItem | null): boolean {
  if (!h?.data) return false;
  const pType = h.data.productType;
  if (pType === 'vip_sim' || pType === 'wifi_bazar_card') return false;
  if (pType === 'telecom' || pType === 'data_package') {
    return true;
  }
  const cat = (h.data.category || '').trim();
  if (isDrivePackageCategory(cat)) {
    return true;
  }
  if (pType && ['physical', 'digital', 'liquid_weight', 'clothing_size'].includes(pType)) {
    return false;
  }
  const title = (h.data.title || '').trim();
  if (/(টেলিকম|ড্রাইভ|ডাটা|telecom|drive|data pack)/i.test(cat)) {
    return true;
  }
  return /(ড্রাইভ\s*অফার|ড্রাইভ\s*প্যাক|মিনিট\s*অফার|বান্ডেল\s*অফার|ইন্টারনেট\s*অফার|রিচার্জ\s*অফার|drive\s*offer|drive\s*pack)/i.test(
    title
  );
}

export function normalizeFooterSettings(s: SiteSettings): SiteSettings {
  const isLegacySubtitle =
    !s.footerSubtitle ||
    (!s.footerCustomized && s.footerSubtitle.trim() === 'বাংলাদেশের সেরা মার্কেটপ্লেস');
  const isLegacyDesc =
    !s.footerDesc || (!s.footerCustomized && s.footerDesc.trim() === 'নিরাপদ কেনাকাটা');
  const isLegacyLogo =
    !s.footerLogo ||
    (!s.footerCustomized && LEGACY_LOCAL_LOGO_PATHS.has(s.footerLogo.trim()));

  const resolvedMainLogo = resolveBrandLogo(s.logo);
  return {
    ...s,
    logo: resolvedMainLogo,
    footerLogo: isLegacyLogo ? resolvedMainLogo : resolveBrandLogo(s.footerLogo),
    footerTitle: s.footerTitle || s.appName || 'Amader Market',
    footerSubtitle: isLegacySubtitle ? 'At Technology Ltd' : s.footerSubtitle,
    footerDesc: isLegacyDesc
      ? '⏳ সীমিত সংখ্যক সেলার এডমিন নেওয়া হবে — দেরি না করে এখনই আবেদন করুন!'
      : s.footerDesc,
    footerCopyright:
      s.footerCopyright || '© 07-03-2026 Amader Market. All Rights Reserved.',
    footerCredit: s.footerCredit || 'Built with ❤️ by Amader Market By Amit Hasan',
    showFooter: s.showFooter !== false,
    showFloatingWhatsapp: s.showFloatingWhatsapp !== false,
  };
}

export function getWhatsAppUrl(rawPhone?: string | null, text?: string): string {
  const digits = (rawPhone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  let normalized = digits;
  if (normalized.startsWith('01') && normalized.length === 11) {
    normalized = `88${normalized}`;
  } else if (normalized.startsWith('1') && normalized.length === 10) {
    normalized = `880${normalized}`;
  }
  const msg = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${normalized}${msg}`;
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toEnglishDigits(input: string): string {
  return (input || '').replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

export function toBengaliDigits(input: string): string {
  return (input || '').replace(/(?<!01|\+880)\b\d+\b/g, (num) => {
    if (/^01\d{9}$/.test(num) || /^8801\d{9}$/.test(num)) return num;
    return num.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
  });
}

function normalizeBengaliScript(s: string): string {
  return (s || '')
    .replace(/ড়/g, 'ড়')
    .replace(/ঢ়/g, 'ঢ়')
    .replace(/য়/g, 'য়');
}

const EXACT_TRANSLATIONS: Array<{ bn: string; en: string }> = [
  {
    bn: '⏳ সীমিত সংখ্যক সেলার এডমিন নেওয়া হবে — দেরি না করে এখনই আবেদন করুন!',
    en: '⏳ Limited seller admin slots available — apply now before spots fill up!',
  },
  {
    bn: 'ডিজিটাল প্রোডাক্ট কিনতে অনুগ্রহ করে লগইন করুন।',
    en: 'Please login to buy digital products.',
  },
  {
    bn: '১১.১১ মেগা ক্যাম্পেইন (11.11 Sale)',
    en: '11.11 Mega Campaign',
  },
  {
    bn: '১১.১১ মেগা ক্যাম্পেইন',
    en: '11.11 Mega Campaign',
  },
  {
    bn: 'বিশ্বসেরা সেল কালেকশন',
    en: 'WORLD BEST SELL',
  },
  {
    bn: 'বাংলাদেশের বিশ্বস্ত অনলাইন মার্কেটপ্লেস',
    en: 'Trusted Online Marketplace of Bangladesh',
  },
  {
    bn: 'বাংলাদেশের সেরা মার্কেটপ্লেস',
    en: 'Best Marketplace in Bangladesh',
  },
  {
    bn: 'নিরাপদ কেনাকাটা',
    en: 'Safe & Trusted Shopping',
  },
];

const BN_TO_EN_PHRASES: Array<[string, string]> = [
  ['আসসালামু আলাইকুম', 'Assalamu Alaikum'],
  ['আমাদের মার্কেটে স্বাগতম', 'Welcome to Amader Market'],
  ['সবাইকে স্বাগতম', 'Welcome everyone'],
  ['সম্মানিত গ্রাহক', 'Dear Customers'],
  ['সম্মানিত ক্রেতা', 'Dear Buyers'],
  ['প্রিয় গ্রাহক', 'Dear Customers'],
  ['গুরুত্বপূর্ণ নোটিশ', 'Important Notice'],
  ['বিশেষ বিজ্ঞপ্তি', 'Special Notice'],
  ['জরুরি নোটিশ', 'Urgent Notice'],
  ['জরুরী নোটিশ', 'Urgent Notice'],
  ['ফ্রি হোম ডেলিভারি', 'Free Home Delivery'],
  ['ক্যাশ অন ডেলিভারি', 'Cash on Delivery'],
  ['পণ্য হাতে পেয়ে টাকা', 'Cash on delivery'],
  ['অগ্রিম পেমেন্ট', 'Advance Payment'],
  ['ফ্রি ডেলিভারি', 'Free Delivery'],
  ['হোম ডেলিভারি', 'Home Delivery'],
  ['ডেলিভারি চার্জ', 'Delivery Charge'],
  ['সারা বাংলাদেশে', 'Across Bangladesh'],
  ['সারা বাংলাদেশ', 'All Bangladesh'],
  ['ঢাকার ভেতরে', 'Inside Dhaka'],
  ['ঢাকার ভিতরে', 'Inside Dhaka'],
  ['ঢাকার বাহিরে', 'Outside Dhaka'],
  ['ঢাকার বাইরে', 'Outside Dhaka'],
  ['সীমিত সময়ের জন্য', 'For a limited time'],
  ['সীমিত সময়ের জন্য', 'For a limited time'],
  ['সীমিত সংখ্যক', 'Limited number of'],
  ['সীমিত স্টক', 'Limited stock'],
  ['স্টক সীমিত', 'Limited stock'],
  ['স্টকে আছে', 'In stock'],
  ['স্টক শেষ', 'Out of stock'],
  ['এখনই অর্ডার করুন', 'Order Now'],
  ['এখনি অর্ডার করুন', 'Order Now'],
  ['এখনই আবেদন করুন', 'Apply Now'],
  ['এখনই কিনুন', 'Buy Now'],
  ['দেরি না করে', 'Without delay'],
  ['যোগাযোগ করুন', 'Contact Us'],
  ['ইনবক্স করুন', 'Inbox Us'],
  ['মেসেজ দিন', 'Message Us'],
  ['মেসেজ করুন', 'Message Us'],
  ['অর্ডার করুন', 'Order Now'],
  ['আবেদন করুন', 'Apply'],
  ['লগইন করুন', 'Please Login'],
  ['রেজিস্টার করুন', 'Register Now'],
  ['অপেক্ষা করুন', 'Please Wait'],
  ['চেষ্টা করুন', 'Try Again'],
  ['ভিজিট করুন', 'Visit'],
  ['ক্লিক করুন', 'Click'],
  ['কল করুন', 'Call'],
  ['বিস্তারিত জানতে', 'For details'],
  ['পাওয়া যাচ্ছে', 'Available'],
  ['পাওয়া যাচ্ছে', 'Available'],
  ['পাওয়া যায়', 'Available'],
  ['পাওয়া যায়', 'Available'],
  ['সকল প্রোডাক্টে', 'On all products'],
  ['সব প্রোডাক্টে', 'On all products'],
  ['সকল পণ্যে', 'On all products'],
  ['সব পণ্যে', 'On all products'],
  ['নতুন প্রোডাক্ট', 'New Products'],
  ['নতুন পণ্য', 'New Products'],
  ['কম দামে', 'at best price'],
  ['সেরা দামে', 'at best price'],
  ['মেইন সুপার এডমিন', 'Main Super Admin'],
  ['সহকারী সুপার এডমিন', 'Assistant Super Admin'],
  ['সুপার এডমিন', 'Super Admin'],
  ['সেলার এডমিন', 'Seller Admin'],
  ['বিশেষ ডিসকাউন্ট', 'Special Discount'],
  ['বিশেষ অফার', 'Special Offer'],
  ['বিশেষ ছাড়', 'Special Discount'],
  ['ধামাকা অফার', 'Dhamaka Offer'],
  ['ধামাকা সেল', 'Dhamaka Sale'],
  ['মেগা ক্যাম্পেইন', 'Mega Campaign'],
  ['মেগা অফার', 'Mega Offer'],
  ['মেগা সেল', 'Mega Sale'],
  ['ফ্ল্যাশ ডিল', 'Flash Deal'],
  ['ফ্ল্যাশ সেল', 'Flash Sale'],
  ['প্রোমো কোড', 'Promo Code'],
  ['অনলাইন মার্কেটপ্লেস', 'Online Marketplace'],
  ['সবার জন্য', 'For everyone'],
  ['নেওয়া হবে', 'will be recruited'],
  ['নেওয়া হবে', 'will be recruited'],
  ['বন্ধ আছে', 'is Closed'],
  ['চালু আছে', 'is Open'],
  ['চলছে', 'is Ongoing'],
  ['শুরু হয়েছে', 'has Started'],
  ['শুরু হয়েছে', 'has Started'],
  ['এসেছে', 'has arrived'],
  ['স্বাগতম', 'Welcome'],
  ['সতর্কবার্তা', 'Alert Notice'],
  ['নোটিশ', 'Notice'],
  ['ঘোষণা', 'Announcement'],
  ['আপডেট', 'Update'],
  ['সতর্কতা', 'Alert'],
  ['ডিসকাউন্ট', 'Discount'],
  ['ছাড়', 'OFF'],
  ['অফারে', 'on Offer'],
  ['অফার', 'Offer'],
  ['ক্যাম্পেইনে', 'in Campaign'],
  ['ক্যাম্পেইন', 'Campaign'],
  ['কুপন', 'Coupon'],
  ['বোনাস', 'Bonus'],
  ['ডেলিভারি', 'Delivery'],
  ['পেমেন্ট', 'Payment'],
  ['বাংলাদেশে', 'in Bangladesh'],
  ['বাংলাদেশ', 'Bangladesh'],
  ['মার্কেটপ্লেস', 'Marketplace'],
  ['মার্কেটে', 'at Market'],
  ['মার্কেট', 'Market'],
  ['প্রোডাক্টে', 'on products'],
  ['প্রোডাক্ট', 'Product'],
  ['কালেকশন', 'Collection'],
  ['হেল্পলাইন', 'Helpline'],
  ['সাপোর্ট', 'Support'],
  ['হোয়াটসঅ্যাপে', 'on WhatsApp'],
  ['হোয়াটসঅ্যাপে', 'on WhatsApp'],
  ['হোয়াটসঅ্যাপ', 'WhatsApp'],
  ['হোয়াটসঅ্যাপ', 'WhatsApp'],
  ['কাস্টমার', 'Customer'],
  ['গ্রাহক', 'Customer'],
  ['মার্চেন্ট', 'Merchant'],
  ['মডারেটর', 'Moderator'],
  ['ম্যানেজার', 'Manager'],
  ['পার্টনার', 'Partner'],
  ['বিক্রেতা', 'Seller'],
  ['সেলার', 'Seller'],
  ['এডমিন', 'Admin'],
  ['স্টোর', 'Store'],
  ['দোকান', 'Shop'],
  ['পণ্য', 'Product'],
  ['অর্ডারে', 'on order'],
  ['অর্ডার', 'Order'],
  ['নাম্বারে', 'at number'],
  ['নাম্বার', 'Number'],
  ['নম্বরে', 'at number'],
  ['নম্বর', 'Number'],
  ['লিংকে', 'at link'],
  ['লিংক', 'Link'],
  ['রিভিউ', 'Review'],
  ['বিকাশে', 'via bKash'],
  ['বিকাশ', 'bKash'],
  ['নগদে', 'via Nagad'],
  ['নগদ', 'Nagad'],
  ['রকেটে', 'via Rocket'],
  ['রকেট', 'Rocket'],
  ['সার্ভিস', 'Service'],
  ['টাকা', 'Tk'],
  ['ফ্রিতে', 'for Free'],
  ['ফ্রি', 'Free'],
  ['নতুন', 'New'],
  ['বিশ্বস্ত', 'Trusted'],
  ['নিরাপদ', 'Safe'],
  ['দ্রুত', 'Fast'],
  ['সহজ', 'Easy'],
  ['সেরা', 'Best'],
  ['সবচেয়ে', 'Most'],
  ['সকল', 'All'],
  ['সব', 'All'],
  ['ভালো', 'Good'],
  ['মূল্যে', 'at price'],
  ['মূল্য', 'Price'],
  ['দামে', 'at price'],
  ['দাম', 'Price'],
  ['বিস্তারিত', 'Details'],
  ['আজকের', "Today's"],
  ['আজ', 'Today'],
  ['শুধুমাত্র', 'Only'],
  ['কেবল', 'Only'],
  ['ধন্যবাদ', 'Thank you'],
  ['প্রতিদিন', 'Daily'],
  ['আমাদের', 'Our'],
  ['আপনার', 'Your'],
  ['এখানে', 'Here'],
  ['পাচ্ছেন', 'Get'],
  ['পাবেন', 'Will get'],
  ['ঘণ্টা', 'Hours'],
  ['দিন', 'Days'],
  ['মাস', 'Months'],
  ['বছর', 'Years'],
  ['সেল', 'Sale'],
  ['কিনুন', 'Buy'],
  ['দেখুন', 'View'],
  ['বন্ধ', 'Closed'],
  ['চালু', 'Open'],
  ['এবং', 'and'],
  ['অথবা', 'or'],
  ['থেকে', 'from'],
  ['পর্যন্ত', 'to'],
  ['জন্য', 'for'],
  ['সাথে', 'with'],
  ['আছে', 'available'],
  ['নেই', 'unavailable'],
  ['হবে', 'will be'],
  ['হচ্ছে', 'is ongoing'],
  ['ও', '&'],
];

const EN_TO_BN_PHRASES: Array<[string, string]> = [
  ['for a limited time', 'সীমিত সময়ের জন্য'],
  ['limited time offer', 'সীমিত সময়ের অফার'],
  ['limited number of', 'সীমিত সংখ্যক'],
  ['limited stock', 'সীমিত স্টক'],
  ['out of stock', 'স্টক শেষ'],
  ['in stock', 'স্টকে আছে'],
  ['free home delivery', 'ফ্রি হোম ডেলিভারি'],
  ['cash on delivery', 'ক্যাশ অন ডেলিভারি'],
  ['advance payment', 'অগ্রিম পেমেন্ট'],
  ['free delivery', 'ফ্রি ডেলিভারি'],
  ['home delivery', 'হোম ডেলিভারি'],
  ['delivery charge', 'ডেলিভারি চার্জ'],
  ['across bangladesh', 'সারা বাংলাদেশে'],
  ['all bangladesh', 'সারা বাংলাদেশ'],
  ['inside dhaka', 'ঢাকার ভেতরে'],
  ['outside dhaka', 'ঢাকার বাহিরে'],
  ['main super admin', 'মেইন সুপার এডমিন'],
  ['assistant super admin', 'সহকারী সুপার এডমিন'],
  ['super admin', 'সুপার এডমিন'],
  ['seller admin', 'সেলার এডমিন'],
  ['special discount', 'বিশেষ ডিসকাউন্ট'],
  ['special offer', 'বিশেষ অফার'],
  ['urgent notice', 'জরুরি নোটিশ'],
  ['important notice', 'গুরুত্বপূর্ণ নোটিশ'],
  ['mega campaign', 'মেগা ক্যাম্পেইন'],
  ['mega sale', 'মেগা সেল'],
  ['mega offer', 'মেগা অফার'],
  ['flash sale', 'ফ্ল্যাশ সেল'],
  ['flash deal', 'ফ্ল্যাশ ডিল'],
  ['promo code', 'প্রোমো কোড'],
  ['online marketplace', 'অনলাইন মার্কেটপ্লেস'],
  ['on all products', 'সকল প্রোডাক্টে'],
  ['new arrivals', 'নতুন কালেকশন'],
  ['new products', 'নতুন প্রোডাক্ট'],
  ['order now', 'এখনই অর্ডার করুন'],
  ['apply now', 'এখনই আবেদন করুন'],
  ['buy now', 'এখনই কিনুন'],
  ['contact us', 'যোগাযোগ করুন'],
  ['inbox us', 'ইনবক্স করুন'],
  ['message us', 'মেসেজ করুন'],
  ['thank you', 'ধন্যবাদ'],
  ['please wait', 'অপেক্ষা করুন'],
  ['please login', 'লগইন করুন'],
  ['world best sell', 'বিশ্বসেরা সেল কালেকশন'],
  ['welcome to', 'স্বাগতম'],
  ['welcome', 'স্বাগতম'],
  ['announcement', 'ঘোষণা'],
  ['notice', 'নোটিশ'],
  ['update', 'আপডেট'],
  ['discount', 'ডিসকাউন্ট'],
  ['offer', 'অফার'],
  ['campaign', 'ক্যাম্পেইন'],
  ['coupon', 'কুপন'],
  ['delivery', 'ডেলিভারি'],
  ['payment', 'পেমেন্ট'],
  ['bangladesh', 'বাংলাদেশ'],
  ['marketplace', 'মার্কেটপ্লেস'],
  ['products', 'প্রোডাক্টসমূহ'],
  ['product', 'প্রোডাক্ট'],
  ['collection', 'কালেকশন'],
  ['helpline', 'হেল্পলাইন'],
  ['support', 'সাপোর্ট'],
  ['whatsapp', 'হোয়াটসঅ্যাপ'],
  ['customer', 'কাস্টমার'],
  ['merchant', 'মার্চেন্ট'],
  ['moderator', 'মডারেটর'],
  ['manager', 'ম্যানেজার'],
  ['partner', 'পার্টনার'],
  ['seller', 'সেলার'],
  ['admin', 'এডমিন'],
  ['store', 'স্টোর'],
  ['order', 'অর্ডার'],
  ['today only', 'শুধুমাত্র আজকের জন্য'],
  ['today', 'আজ'],
  ['only', 'শুধুমাত্র'],
  ['available', 'পাওয়া যাচ্ছে'],
  ['closed', 'বন্ধ'],
  ['open', 'চালু'],
  ['free', 'ফ্রি'],
  ['sale', 'সেল'],
  ['shop now', 'কিনুন'],
  ['shop', 'শপ'],
  ['off', 'ছাড়'],
];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function translateDynamicMarketplaceText(
  rawText: string | undefined | null,
  lang: LangCode
): string {
  const original = (rawText || '').trim();
  if (!original) return '';

  const normalizedOriginal = normalizeBengaliScript(original);
  const exactMatch = EXACT_TRANSLATIONS.find(
    (entry) =>
      normalizeBengaliScript(entry.bn) === normalizedOriginal ||
      entry.en.toLowerCase() === original.toLowerCase()
  );
  if (exactMatch) {
    return exactMatch[lang];
  }

  const hasBn = /[\u0980-\u09FF]/.test(normalizedOriginal);
  const hasLatin = /[A-Za-z]/.test(normalizedOriginal);

  if (lang === 'en') {
    if (!hasBn) return toEnglishDigits(original);
    let out = normalizedOriginal;
    for (const [src, dst] of BN_TO_EN_PHRASES) {
      const nSrc = normalizeBengaliScript(src);
      const pattern = new RegExp(`(^|[\\s\\p{P}])${escapeRegExp(nSrc)}(?=$|[\\s\\p{P}])`, 'gu');
      out = out.replace(pattern, (_m, lead: string) => `${lead}${dst}`);
    }
    return toEnglishDigits(out).replace(/\s{2,}/g, ' ').trim();
  }

  // lang === 'bn'
  if (hasBn || !hasLatin) return original;
  // Do not alter standalone URLs, emails, or pure company brand name
  if (/^(https?:\/\/|mailto:|tel:)/i.test(original) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(original)) {
    return original;
  }
  if (/^(amader market|at technology ltd)$/i.test(original)) {
    return original;
  }

  let out = original;
  for (const [src, dst] of EN_TO_BN_PHRASES) {
    const pattern = new RegExp(`\\b${escapeRegExp(src)}\\b`, 'gi');
    out = out.replace(pattern, dst);
  }
  return toBengaliDigits(out).replace(/\s{2,}/g, ' ').trim();
}

export function resolveNoticeText(settings: SiteSettings, lang: LangCode): string {
  if (lang === 'en') {
    if (settings.noticeTextEn?.trim()) return settings.noticeTextEn.trim();
    return translateDynamicMarketplaceText(settings.noticeText || '', 'en');
  }
  const bnText = (settings.noticeText || '').trim();
  if (!bnText) return '';
  return translateDynamicMarketplaceText(bnText, 'bn');
}

export function resolveTopSloganText(settings: SiteSettings, lang: LangCode): string {
  if (lang === 'en') {
    if (settings.topSloganTextEn?.trim()) return settings.topSloganTextEn.trim();
    return translateDynamicMarketplaceText(settings.topSloganText || 'WORLD BEST SELL', 'en');
  }
  const raw = (settings.topSloganText || 'WORLD BEST SELL').trim();
  return translateDynamicMarketplaceText(raw, 'bn');
}

export function resolveCampaign11Title(settings: SiteSettings, lang: LangCode): string {
  if (lang === 'en') {
    if (settings.campaign11TitleEn?.trim()) return settings.campaign11TitleEn.trim();
    const raw = (settings.campaign11Title || '').trim();
    if (!raw || raw.includes('১১.১১')) return '11.11 Mega Campaign';
    return translateDynamicMarketplaceText(raw, 'en');
  }
  const raw = (settings.campaign11Title || '').trim();
  if (!raw || raw === '১১.১১ মেগা ক্যাম্পেইন (11.11 Sale)') return '১১.১১ মেগা ক্যাম্পেইন';
  return translateDynamicMarketplaceText(raw, 'bn');
}

export function resolveFooterSubtitle(settings: SiteSettings, lang: LangCode): string {
  if (lang === 'en') {
    if (settings.footerSubtitleEn?.trim()) return settings.footerSubtitleEn.trim();
    const raw = (settings.footerSubtitle || 'At Technology Ltd').trim();
    return translateDynamicMarketplaceText(raw, 'en');
  }
  const raw = (settings.footerSubtitle || 'বাংলাদেশের বিশ্বস্ত অনলাইন মার্কেটপ্লেস').trim();
  return translateDynamicMarketplaceText(raw, 'bn');
}

export function resolveFooterDesc(settings: SiteSettings, lang: LangCode): string {
  if (lang === 'en') {
    if (settings.footerDescEn?.trim()) return settings.footerDescEn.trim();
    return translateDynamicMarketplaceText(settings.footerDesc || '', 'en');
  }
  return translateDynamicMarketplaceText(settings.footerDesc || '', 'bn');
}

export function resolveDigitalLoginWarning(settings: SiteSettings, lang: LangCode): string {
  if (lang === 'en') {
    if (settings.digitalLoginWarningEn?.trim()) return settings.digitalLoginWarningEn.trim();
    return translateDynamicMarketplaceText(
      settings.digitalLoginWarning || 'ডিজিটাল প্রোডাক্ট কিনতে অনুগ্রহ করে লগইন করুন।',
      'en'
    );
  }
  return translateDynamicMarketplaceText(
    settings.digitalLoginWarning || 'ডিজিটাল প্রোডাক্ট কিনতে অনুগ্রহ করে লগইন করুন।',
    'bn'
  );
}

const CATEGORY_MAP: Array<{ keys: string[]; bn: string; en: string }> = [
  { keys: ['বাসা', 'home', 'house'], bn: 'বাসা', en: 'Home & Living' },
  { keys: ['দোকান', 'shop', 'store'], bn: 'দোকান', en: 'Shop' },
  { keys: ['গাড়ি', 'গাড়ি', 'car', 'vehicle', 'vehicles'], bn: 'গাড়ি', en: 'Vehicles' },
  { keys: ['ইলেকট্রনিক্স', 'electronics', 'electronic'], bn: 'ইলেকট্রনিক্স', en: 'Electronics' },
  { keys: ['জমি', 'land', 'property'], bn: 'জমি', en: 'Land & Property' },
  { keys: ['ফার্নিচার', 'furniture'], bn: 'ফার্নিচার', en: 'Furniture' },
  { keys: ['টেলিকম ও সিম', 'টেলিকম', 'telecom', 'telecom & sim'], bn: 'টেলিকম ও সিম', en: 'Telecom & SIM' },
  { keys: ['অন্যান্য', 'others', 'other'], bn: 'অন্যান্য', en: 'Others' },
  { keys: ['বস্ত্র বিতান', 'পোশাক', 'ফ্যাশন', 'clothing', 'fashion', 'apparel'], bn: 'বস্ত্র বিতান', en: 'Clothing & Apparel' },
  { keys: ['ডিজিটাল', 'digital'], bn: 'ডিজিটাল', en: 'Digital' },
  { keys: ['খাবার', 'ফুড', 'food', 'grocery'], bn: 'খাবার ও গ্রোসারি', en: 'Food & Grocery' },
  { keys: ['কসমেটিকস', 'সৌন্দর্য', 'beauty', 'cosmetics'], bn: 'কসমেটিকস ও বিউটি', en: 'Beauty & Cosmetics' },
  { keys: ['বই', 'books', 'book'], bn: 'বই ও স্টেশনারি', en: 'Books & Stationery' },
  { keys: ['খেলাধুলা', 'sports'], bn: 'খেলাধুলা', en: 'Sports' },
  { keys: ['ওয়াইফাই বাজার কার্ড', 'ওয়াইফাই বাজার কার্ড', 'wi-fi bazar card', 'wifi bazar card', 'wifi card'], bn: 'Wi-Fi Bazar Card', en: 'Wi-Fi Bazar Card' },
];

export function getCategoryLabel(cat?: string | null, lang: LangCode = 'bn'): string {
  const raw = (cat || '').trim();
  if (!raw) return '';
  const norm = normalizeBengaliScript(raw).toLowerCase();
  const matched = CATEGORY_MAP.find((item) =>
    item.keys.some((k) => normalizeBengaliScript(k).toLowerCase() === norm)
  );
  if (matched) return matched[lang];
  const telecom = getTelecomCategoryLabel(raw, lang);
  if (telecom !== raw) return telecom;
  return translateDynamicMarketplaceText(raw, lang);
}

const LOCATION_MAP: Array<{ keys: string[]; bn: string; en: string }> = [
  { keys: ['সারা বাংলাদেশ', 'all bangladesh', 'nationwide'], bn: 'সারা বাংলাদেশ', en: 'All Bangladesh' },
  { keys: ['ঢাকা', 'dhaka'], bn: 'ঢাকা', en: 'Dhaka' },
  { keys: ['চট্টগ্রাম', 'chattogram', 'chittagong'], bn: 'চট্টগ্রাম', en: 'Chattogram' },
  { keys: ['সিলেট', 'sylhet'], bn: 'সিলেট', en: 'Sylhet' },
  { keys: ['রাজশাহী', 'rajshahi'], bn: 'রাজশাহী', en: 'Rajshahi' },
  { keys: ['খুলনা', 'khulna'], bn: 'খুলনা', en: 'Khulna' },
  { keys: ['বরিশাল', 'barishal', 'barisal'], bn: 'বরিশাল', en: 'Barishal' },
  { keys: ['রংপুর', 'rangpur'], bn: 'রংপুর', en: 'Rangpur' },
  { keys: ['ময়মনসিংহ', 'ময়মনসিংহ', 'mymensingh'], bn: 'ময়মনসিংহ', en: 'Mymensingh' },
  { keys: ['গাজীপুর', 'gazipur'], bn: 'গাজীপুর', en: 'Gazipur' },
  { keys: ['নারায়ণগঞ্জ', 'নারায়ণগঞ্জ', 'narayanganj'], bn: 'নারায়ণগঞ্জ', en: 'Narayanganj' },
  { keys: ['কুমিল্লা', 'cumilla', 'comilla'], bn: 'কুমিল্লা', en: 'Cumilla' },
];

export function getLocationLabel(loc?: string | null, lang: LangCode = 'bn'): string {
  const raw = (loc || '').trim();
  if (!raw) return lang === 'bn' ? 'সারা বাংলাদেশ' : 'All Bangladesh';
  const norm = normalizeBengaliScript(raw).toLowerCase();
  const matched = LOCATION_MAP.find((item) =>
    item.keys.some((k) => normalizeBengaliScript(k).toLowerCase() === norm)
  );
  if (matched) return matched[lang];
  return translateDynamicMarketplaceText(raw, lang);
}

export function getOrderStatusLabel(status?: string | null, lang: LangCode = 'bn'): string {
  const s = (status || 'Pending').trim().toLowerCase();
  const map: Record<string, { bn: string; en: string }> = {
    all: { bn: 'সকল', en: 'All' },
    pending: { bn: 'পেন্ডিং', en: 'Pending' },
    confirmed: { bn: 'কনফার্মড', en: 'Confirmed' },
    shipped: { bn: 'শিপড', en: 'Shipped' },
    delivered: { bn: 'ডেলিভারি সম্পন্ন', en: 'Delivered' },
    cancelled: { bn: 'বাতিল', en: 'Cancelled' },
    approved: { bn: 'অ্যাপ্রুভড', en: 'Approved' },
    rejected: { bn: 'বাতিল / রিজেক্ট', en: 'Rejected' },
  };
  return map[s] ? map[s][lang] : status || '';
}

export function getPostStatusLabel(status?: string | null, lang: LangCode = 'bn'): string {
  const s = (status || 'pending').trim().toLowerCase();
  const map: Record<string, { bn: string; en: string }> = {
    approved: { bn: 'পাবলিশড', en: 'Approved' },
    pending: { bn: 'পেন্ডিং', en: 'Pending' },
    rejected: { bn: 'রিজেক্টেড', en: 'Rejected' },
  };
  return map[s] ? map[s][lang] : status || '';
}

export function getWithdrawalStatusLabel(status?: string | null, lang: LangCode = 'bn'): string {
  const s = (status || 'Pending').trim().toLowerCase();
  const map: Record<string, { bn: string; en: string }> = {
    pending: { bn: 'পেন্ডিং', en: 'Pending' },
    sent: { bn: 'টাকা পাঠানো হয়েছে', en: 'Sent' },
    paid: { bn: 'পরিশোধিত', en: 'Paid' },
    rejected: { bn: 'বাতিল', en: 'Rejected' },
    disputed: { bn: 'অভিযোগকৃত', en: 'Disputed' },
  };
  return map[s] ? map[s][lang] : status || '';
}

export function getPaymentMethodLabel(method?: string | null, lang: LangCode = 'bn'): string {
  const m = (method || 'COD').trim().toLowerCase();
  if (m === 'cod') return lang === 'bn' ? 'ক্যাশ অন ডেলিভারি' : 'COD';
  if (m === 'advance') return lang === 'bn' ? 'অগ্রিম পেমেন্ট' : 'Advance';
  return method || '';
}

export function getPaymentProviderLabel(provider?: string | null, lang: LangCode = 'bn'): string {
  const p = (provider || '').trim().toLowerCase();
  if (p === 'bkash') return lang === 'bn' ? 'বিকাশ' : 'bKash';
  if (p === 'nagad') return lang === 'bn' ? 'নগদ' : 'Nagad';
  if (p === 'rocket') return lang === 'bn' ? 'রকেট' : 'Rocket';
  return provider || '';
}

export function getPaymentAccountTypeLabel(accType?: string | null, lang: LangCode = 'bn'): string {
  const t = (accType || 'Personal').trim().toLowerCase();
  if (t === 'personal') return lang === 'bn' ? 'পার্সোনাল' : 'Personal';
  if (t === 'agent') return lang === 'bn' ? 'এজেন্ট' : 'Agent';
  if (t === 'merchant') return lang === 'bn' ? 'মার্চেন্ট' : 'Merchant';
  return accType || '';
}

export function getProductTypeLabel(pType?: string | null, lang: LangCode = 'bn'): string {
  const t = (pType || 'physical').trim().toLowerCase();
  const map: Record<string, { bn: string; en: string }> = {
    physical: { bn: 'ফিজিক্যাল পণ্য (স্ট্যান্ডার্ড)', en: 'Physical Product (Standard)' },
    clothing_size: { bn: 'পোশাক ও ফ্যাশন (সাইজ: S, M, L, XL...)', en: 'Clothing & Fashion (Sizes: S, M, L, XL...)' },
    liquid_weight: { bn: 'তরল ও ওজনভিত্তিক (গ্রাম, কেজি, লিটার)', en: 'Liquid & Weight (Gram, KG, Liter)' },
    digital: { bn: 'ডিজিটাল পণ্য (অটো ডেলিভারি / সাবস্ক্রিপশন)', en: 'Digital Product (Instant / Subscription)' },
    vip_sim: { bn: 'ভিআইপি সিম / গোল্ডেন নাম্বার', en: 'VIP SIM / Golden Number' },
    telecom: { bn: 'টেলিকম / ড্রাইভ প্যাক (অপারেটর ও মেয়াদ)', en: 'Telecom / Drive Pack (Operator & Validity)' },
    data_package: { bn: 'টেলিকম ডাটা প্যাকেজ', en: 'Telecom Data Package' },
    wifi_bazar_card: { bn: 'Wi-Fi Bazar Card (অটো কার্ড কোড)', en: 'Wi-Fi Bazar Card (Auto Card Code)' },
  };
  return map[t] ? map[t][lang] : pType || '';
}

export function getAdminActionTypeLabel(actionType?: string | null, lang: LangCode = 'bn'): string {
  const t = (actionType || '').trim().toLowerCase();
  const map: Record<string, { bn: string; en: string }> = {
    delete_product: { bn: 'পণ্য ডিলিট', en: 'Delete Product' },
    edit_product: { bn: 'পণ্য এডিট', en: 'Edit Product' },
    delete_order: { bn: 'অর্ডার ডিলিট', en: 'Delete Order' },
    delete_review: { bn: 'রিভিউ ডিলিট', en: 'Delete Review' },
    delete_user: { bn: 'ইউজার ডিলিট', en: 'Delete User' },
  };
  return map[t] ? map[t][lang] : actionType || '';
}

export function getVariationDisplayLabel(label?: string | null, lang: LangCode = 'bn'): string {
  const raw = (label || '').trim();
  if (!raw) return '';
  const n = normalizeBengaliScript(raw);
  if (lang === 'en') {
    let out = n
      .replace(/ফ্রি\s*সাইজ/gi, 'Free Size')
      .replace(/অপশন/gi, 'Option')
      .replace(/কেজি/gi, 'KG')
      .replace(/গ্রাম/gi, 'g')
      .replace(/লিটার/gi, 'Liter')
      .replace(/মিলি/gi, 'ml')
      .replace(/পিস/gi, 'Pcs')
      .replace(/বোতল/gi, 'Bottle')
      .replace(/দিন/gi, 'Days')
      .replace(/মাস/gi, 'Months');
    return toEnglishDigits(out).replace(/\s{2,}/g, ' ').trim();
  }
  // lang === 'bn'
  if (/[\u0980-\u09FF]/.test(n)) return raw;
  // Standard sizes (S, M, L, XL, XXL, 3XL, numeric shoe/waist sizes) stay crisp in English/digits
  if (/^(XS|S|M|L|XL|XXL|2XL|3XL|4XL|\d{2})$/i.test(raw)) return raw;
  let out = raw
    .replace(/\bFree Size\b/gi, 'ফ্রি সাইজ')
    .replace(/\bOption\b/gi, 'অপশন')
    .replace(/\bKG\b/gi, 'কেজি')
    .replace(/\bGram\b|\bgm\b|(?<=\d|\s)g\b/gi, 'গ্রাম')
    .replace(/\bLiters?\b/gi, 'লিটার')
    .replace(/\bML\b/gi, 'মিলি')
    .replace(/\bPcs\b/gi, 'পিস')
    .replace(/\bBottles?\b/gi, 'বোতল')
    .replace(/\bDays?\b/gi, 'দিন')
    .replace(/\bMonths?\b/gi, 'মাস');
  return toBengaliDigits(out).replace(/\s{2,}/g, ' ').trim();
}



