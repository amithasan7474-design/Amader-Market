export type LangCode = 'bn' | 'en';
export type ThemeMode =
  | 'light'
  | 'dark'
  | 'cyber_violet'
  | 'carbon_amber'
  | 'nordic_slate'
  | 'sunset_coral'
  | 'royal_indigo'
  | 'forest_jade';

export type AppView =
  | 'home'
  | 'shop'
  | 'details'
  | 'store'
  | 'orders'
  | 'wishlist'
  | 'account'
  | 'control'
  | 'auth';

export type ControlTab =
  | 'overview'
  | 'products'
  | 'editor'
  | 'approvals'
  | 'orders'
  | 'inbox'
  | 'wallet'
  | 'users'
  | 'reviews'
  | 'site_settings';

export type UserRole =
  | 'guest'
  | 'user'
  | 'merchant'
  | 'seller'
  | 'moderator'
  | 'manager'
  | 'partner'
  | 'admin'
  | 'super_admin';

export interface AdBanner {
  image: string;
  link?: string;
  active?: boolean;
  targetDevice?: 'all' | 'desktop' | 'mobile';
}

export interface Coupon {
  code: string;
  discount: number;
  type: 'percent' | 'fixed';
  minAmount: number;
}

export interface SiteSettings {
  defaultTheme?: ThemeMode;
  enableCampaign11?: boolean;
  campaign11V2Enabled?: boolean;
  campaign11Title?: string;
  campaign11TitleEn?: string;
  campaign11DurationHours?: number;
  campaign11EndTime?: number;
  enableFlashSale?: boolean;
  telecomAutoScroll?: boolean;
  telecomScrollSpeed?: 'slow' | 'normal' | 'fast' | 'super_fast';
  autoShuffleActive?: boolean;
  autoShuffleSeconds?: number;
  enableDedicatedStore?: boolean;
  storeActivationFee?: string | number;
  enableOrderPreview?: boolean;
  appName: string;
  loadingText?: string;
  logo?: string;
  mobileLogo?: string;
  footerLogo?: string;
  footerTitle?: string;
  footerSubtitle?: string;
  footerSubtitleEn?: string;
  footerDesc?: string;
  footerDescEn?: string;
  facebook?: string;
  youtube?: string;
  contactEmail?: string;
  contactPhone?: string;
  adminName?: string;
  adminWaNumber?: string;
  copyrightYear?: string;
  footerCopyright?: string;
  footerCredit?: string;
  showFooter?: boolean;
  showFloatingWhatsapp?: boolean;
  footerCustomized?: boolean;
  topSloganText?: string;
  topSloganTextEn?: string;
  topSloganActive?: boolean;
  digitalLoginWarning?: string;
  digitalLoginWarningEn?: string;
  androidAppLink?: string;
  androidBtnText?: string;
  iosAppLink?: string;
  iosBtnText?: string;
  desktopAppLink?: string;
  desktopBtnText?: string;
  totalDeliveredOrders?: number;
  totalSalesAmount?: number;
  totalProfitAmount?: number;
  noticeText?: string;
  noticeTextEn?: string;
  noticeActive?: boolean;
  noticeSpeed?: 'super_slow' | 'slow' | 'normal' | 'fast';
  enableCOD?: boolean;
  enableAdvance?: boolean;
  enableTelecomSection?: boolean;
  enableDataPackageSelling?: boolean;
  enableWifiCardSection?: boolean;
  maintenance?: boolean;
  registration?: boolean;
  showClock?: boolean;
  showSearch?: boolean;
  advanceBkash?: string;
  advanceBkashType?: string;
  advanceNagad?: string;
  advanceNagadType?: string;
  advanceRocket?: string;
  advanceRocketType?: string;
  enableSslcommerz?: boolean;
  sslcommerzStoreLabel?: string;
  sellerCommissionPercent?: number;
  storeBkash?: string;
  storeBkashType?: string;
  storeNagad?: string;
  storeNagadType?: string;
  enableLoyaltyReward?: boolean;
  enableProductPromo?: boolean;
  partnerStrictMode?: boolean;
  managerBonusAmount?: number;
  managerMinOrderValue?: number;
  enableLoadingAnim?: boolean;
  enableOfflineOverlay?: boolean;
  categories?: string[];
  telecomCategories?: string[];
  ads?: AdBanner[];
  pcAds?: AdBanner[];
  coupons?: Coupon[];
  globalFontSize?: number;
  enableWallet?: boolean;
  autoScrollBanner?: boolean;
  imgbbApiKey?: string;
  enableStaffSuperAdminChat?: boolean;
  showHeroCard?: boolean;
  showControlExternalLink?: boolean;
  controlExternalUrl?: string;
  mainSuperAdminSupportPhone?: string;
  assistantSuperAdminSupportPhone?: string;
}

export interface ProductVariation {
  label: string;
  price: number;
  image?: string;
  unitAmount?: string;
  unitType?: string;
  vipNumbers?: string[];
}

export interface DigitalLink {
  label?: string;
  title?: string;
  url: string;
}

export interface DigitalTextItem {
  title?: string;
  text: string;
}

export interface VideoLink {
  title?: string;
  url: string;
}

export interface ProductReview {
  reviewId?: string | number;
  userId?: string;
  userName?: string;
  rating: number;
  comment: string;
  date: number;
}

export interface HouseData {
  title: string;
  category: string;
  location?: string;
  description?: string;
  rent: number;
  oldPrice?: number;
  stock?: number;
  status: 'approved' | 'pending' | 'rejected' | string;
  featured?: boolean;
  productType?:
    | 'physical'
    | 'digital'
    | 'liquid_weight'
    | 'clothing_size'
    | 'telecom'
    | 'vip_sim'
    | 'data_package'
    | 'wifi_bazar_card';
  telecomCompany?: string;
  offerValidity?: string;
  wifiCardDataDetails?: string;
  wifiCardStatus?: 'active' | 'inactive';
  wifiCardMeta?: {
    availableCount: number;
    soldCount: number;
    totalCount: number;
  };
  saleType?: 'regular' | 'flash';
  flashPrice?: number;
  flashDuration?: number;
  flashEndTime?: number;
  campaign11?: {
    active: boolean;
    discount: number;
    type: 'percent' | 'fixed' | 'flat';
    stock?: number;
    stockTotal?: number;
    stockSold?: number;
  };
  promoCode?: {
    code: string;
    discount: number;
    type: 'percent' | 'fixed';
  };
  moq?: number;
  deliveryChargeDhaka?: number;
  deliveryChargeOutside?: number;
  freeDeliveryMinQty?: number;
  freeDeliveryMinAmount?: number;
  variations?: ProductVariation[];
  imageLinks?: string[];
  videoLinks?: VideoLink[];
  digitalLinks?: DigitalLink[];
  digitalTexts?: DigitalTextItem[];
  digitalExpiryHours?: number | string;
  secretInfo?: string;
  ownerName?: string;
  ownerId?: string;
  ownerPhone?: string;
  storeName?: string;
  storeLogo?: string;
  views?: number;
  paymentSettings?: {
    method: 'both' | 'cod' | 'advance';
    bkash?: string;
    bkashType?: string;
    nagad?: string;
    nagadType?: string;
  };
  reviews?: Record<string, ProductReview> | ProductReview[];
}

export interface HouseAdminHiddenData {
  wholesalePrice?: number | string;
  notes?: string;
  ownerPhone?: string;
  digitalSecret?: string;
  digitalLinks?: DigitalLink[];
  digitalTexts?: DigitalTextItem[];
}

export interface HouseItem {
  id: string;
  ownerId?: string;
  createdAt?: number;
  data: HouseData;
  adminHiddenData?: HouseAdminHiddenData;
}

export interface CartItem {
  id: string;
  title: string;
  image: string;
  price: number;
  quantity: number;
  variation?: ProductVariation | null;
  sellerId?: string;
}

export interface OrderItem {
  orderId: string;
  userId: string;
  userEmail?: string;
  name: string;
  phone: string;
  message?: string;
  reference?: string;
  paymentMethod: 'COD' | 'Advance' | string;
  paymentProvider?: string;
  trxId?: string;
  senderNumber?: string;
  status: 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled' | string;
  createdAt: number;
  isCart?: boolean;
  cartItems?: CartItem[];
  houseId?: string;
  productTitle?: string;
  productImage?: string;
  productCategory?: string;
  productType?: string;
  sellerId?: string;
  quantity?: number;
  deliveryArea?: 'dhaka' | 'outside' | string;
  deliveryFee?: number;
  selectedVariation?: ProductVariation | null;
  totalPrice: number;
  productTotal?: number;
  profit?: number;
  offerTargetNumber?: string;
  isTelecomOffer?: boolean;
  appliedPromoCode?: string;
  promoDiscount?: number;
  hiddenFromAdmin?: boolean;
  adminDeletedAt?: number;
  hiddenFromBuyer?: boolean;
  buyerDeletedAt?: number;
  updatedAt?: number;
  paymentVerified?: boolean;
  paymentVerifiedAt?: number;
  paymentVerifiedBy?: string;
  cardDeliveryStatus?: 'pending' | 'delivered' | 'out_of_stock' | 'failed' | 'rejected';
  assignedCardCodes?: string[];
  assignedCardCode?: string;
  cardValidity?: string;
  cardValidityDays?: number;
  cardExpiresAt?: number;
  wifiCardDataDetails?: string;
  cardDeliveredAt?: number;
  cardDeliveringLock?: boolean;
  cardDeliveringLockAt?: number;
  commissionAmount?: number;
  cardItems?: Array<{
    houseId: string;
    title: string;
    codes: string[];
    validity?: string;
    dataDetails?: string;
    expiresAt?: number;
  }>;
}

export interface UserProfile {
  uid: string;
  email?: string;
  name?: string;
  phone?: string;
  role?: UserRole;
  profilePic?: string;
  storeName?: string;
  storeLogo?: string;
  isStoreActive?: boolean;
  walletBalance?: number;
  createdAt?: number;
  lastLogin?: number;
  lastActive?: number;
  isOnline?: boolean;
  wishlist?: string[];
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderEmail?: string;
  senderRole?: string;
  isBot?: boolean;
  text: string;
  timestamp: number;
}

export interface ChatThread {
  chatId: string;
  otherUid: string;
  otherName: string;
  otherPic?: string;
  lastMessage?: string;
  lastSender?: string;
  lastTimestamp?: number;
  unread?: number;
  isSupport?: boolean;
}

export interface WithdrawalItem {
  id: string;
  uid: string;
  userName?: string;
  amount: number;
  method: string;
  type?: string;
  account: string;
  status: 'Pending' | 'Paid' | 'Sent' | 'Rejected' | 'Disputed' | string;
  timestamp: number;
}

export interface StoreRequest {
  id: string;
  uid: string;
  userName?: string;
  storeName: string;
  storeLogo?: string;
  phone?: string;
  method?: string;
  trxId?: string;
  senderNumber?: string;
  amount?: number;
  status: 'Pending' | 'Approved' | 'Rejected' | string;
  timestamp: number;
}

export interface PartnerRequest {
  id: string;
  uid?: string;
  name?: string;
  email?: string;
  phone?: string;
  status: 'Pending' | 'Approved' | 'Rejected' | string;
  timestamp: number;
}

export interface AdminActionRequest {
  id: string;
  actionType:
    | 'delete_product'
    | 'edit_product'
    | 'delete_order'
    | 'delete_review'
    | 'delete_user';
  targetId: string;
  targetTitle: string;
  reviewId?: string | number;
  productData?: HouseData;
  wholesalePrice?: number;
  adminHiddenData?: HouseAdminHiddenData;
  requestedByUid: string;
  requestedByName: string;
  requestedByEmail?: string;
  requestedByRole: string;
  status: 'Pending' | 'Approved' | 'Rejected' | string;
  timestamp: number;
}

export interface WifiCardCodeItem {
  id: string;
  code: string;
  normalizedCode: string;
  status: 'available' | 'sold';
  orderId?: string;
  buyerUid?: string;
  buyerName?: string;
  buyerEmail?: string;
  addedAt: number;
  addedBy?: string;
  soldAt?: number;
  deliveredBy?: string;
}

export interface AppNotification {
  id: string;
  uid: string;
  type:
    | 'card_approved'
    | 'card_rejected'
    | 'card_pending'
    | 'card_delivered'
    | 'card_out_of_stock'
    | 'new_card_order';
  titleBn: string;
  titleEn: string;
  messageBn: string;
  messageEn: string;
  orderId?: string;
  houseId?: string;
  read?: boolean;
  createdAt: number;
}

export interface ActivityLogItem {
  id: string;
  action: string;
  actorUid?: string;
  actorName?: string;
  actorEmail?: string;
  targetId?: string;
  targetTitle?: string;
  details?: string;
  createdAt: number;
}
