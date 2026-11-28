import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Clock, Flame, RefreshCw, Smartphone, Sparkles, Wifi, Zap } from 'lucide-react';
import type { HouseItem, LangCode, SiteSettings, UserProfile } from '../types/marketplace';
import {
  DEFAULT_BRAND_LOGO,
  DEFAULT_TELECOM_CATEGORIES,
  getCampaign11RemainingMs,
  getCategoryLabel,
  getTelecomCategoryLabel,
  isCampaign11Active,
  isFlashActive,
  isWifiCardProduct,
  openExternalUrl,
  resolveCampaign11Title,
  resolveDesktopBrandLogo,
  resolveFooterSubtitle,
  resolveMobileBrandLogo,
  resolveTopSloganText,
  shuffleWithSeed,
  tr,
} from '../utils/i18n';
import { ProductCard } from './ProductCard';

interface HomeViewProps {
  houses: HouseItem[];
  siteSettings: SiteSettings;
  users: UserProfile[];
  lang: LangCode;
  wishlist: string[];
  searchQuery: string;
  onSelectProduct: (h: HouseItem) => void;
  onAddToCart: (h: HouseItem) => void;
  onToggleWishlist: (id: string) => void;
  onSelectCategory: (cat: string) => void;
  onOpenShop: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  houses,
  siteSettings,
  users,
  lang,
  wishlist,
  searchQuery,
  onSelectProduct,
  onAddToCart,
  onToggleWishlist,
  onSelectCategory,
  onOpenShop,
}) => {
  const [telecomOp, setTelecomOp] = useState('ALL');
  const [shuffleTick, setShuffleTick] = useState(0);
  const [showAll11, setShowAll11] = useState(false);
  const [countdownNow, setCountdownNow] = useState(() => Date.now());

  const rotateSeconds = Math.max(5, Number(siteSettings.autoShuffleSeconds) || 15);
  const autoRotateEnabled = siteSettings.autoShuffleActive !== false;

  useEffect(() => {
    if (!autoRotateEnabled) {
      setShuffleTick(0);
      return;
    }
    const timer = setInterval(() => {
      setShuffleTick((t) => t + 1);
    }, rotateSeconds * 1000);
    return () => clearInterval(timer);
  }, [autoRotateEnabled, rotateSeconds]);

  const now = Date.now();
  const approvedHouses = useMemo(
    () => houses.filter((h) => h.data?.status === 'approved'),
    [houses]
  );

  const rotateList = (items: HouseItem[], salt = 1) => {
    if (!autoRotateEnabled || items.length <= 1 || shuffleTick === 0) return items;
    return shuffleWithSeed(items, shuffleTick * 31 + salt);
  };

  const campaign11List = useMemo(
    () => rotateList(approvedHouses.filter((h) => isCampaign11Active(h, siteSettings, now)), 2),
    [approvedHouses, siteSettings, now, shuffleTick, autoRotateEnabled]
  );

  useEffect(() => {
    if (campaign11List.length === 0) return;
    const t = setInterval(() => setCountdownNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [campaign11List.length]);

  const remaining11Ms = getCampaign11RemainingMs(siteSettings, countdownNow);
  const remTotalSec = Math.max(0, Math.floor(remaining11Ms / 1000));
  const remHours = Math.floor(remTotalSec / 3600);
  const remMins = Math.floor((remTotalSec % 3600) / 60);
  const remSecs = remTotalSec % 60;
  const pad2 = (n: number) => String(n).padStart(2, '0');

  const flashList = useMemo(
    () =>
      siteSettings.enableFlashSale === false
        ? []
        : rotateList(approvedHouses.filter((h) => isFlashActive(h, now)), 3).slice(0, 12),
    [approvedHouses, siteSettings.enableFlashSale, now, shuffleTick, autoRotateEnabled]
  );

  const featuredList = useMemo(
    () => rotateList(approvedHouses.filter((h) => h.data.featured), 5).slice(0, 8),
    [approvedHouses, shuffleTick, autoRotateEnabled]
  );

  const wifiCardList = useMemo(() => {
    if (siteSettings.enableWifiCardSection === false) return [];
    const base = approvedHouses.filter(
      (h) => isWifiCardProduct(h) && h.data.wifiCardStatus !== 'inactive'
    );
    return rotateList(base, 6);
  }, [approvedHouses, siteSettings.enableWifiCardSection, shuffleTick, autoRotateEnabled]);

  const telecomList = useMemo(() => {
    if (siteSettings.enableTelecomSection === false) return [];
    const telecomOps =
      siteSettings.telecomCategories && siteSettings.telecomCategories.length > 0
        ? siteSettings.telecomCategories
        : DEFAULT_TELECOM_CATEGORIES;

    const base = approvedHouses.filter(
      (h) =>
        h.data.productType === 'telecom' ||
        h.data.productType === 'vip_sim' ||
        h.data.productType === 'data_package' ||
        (h.data.telecomCompany && h.data.telecomCompany.trim().length > 0) ||
        (h.data.category &&
          (h.data.category.includes('Telecom') ||
            h.data.category.includes('SIM') ||
            h.data.category.includes('সিম') ||
            h.data.category.includes('টেলিকম') ||
            telecomOps.some((tc) => tc.toLowerCase() === h.data.category?.trim().toLowerCase())))
    );
    const filtered =
      telecomOp === 'ALL'
        ? base
        : base.filter((h) => {
            const comp = (h.data.telecomCompany || '').trim().toLowerCase();
            const cat = (h.data.category || '').trim().toLowerCase();
            const title = (h.data.title || '').toLowerCase();
            const op = telecomOp.toLowerCase();
            return (
              comp === op ||
              cat === op ||
              title.includes(op) ||
              (op === 'grameenphone' && (title.includes('gp') || title.includes('গ্রামীণ'))) ||
              (op === 'robi' && title.includes('রবি')) ||
              (op === 'circle' && (title.includes('সার্কেল') || title.includes('skitto'))) ||
              (op === 'banglalink' && (title.includes('বাংলালিংক') || title.includes('bl '))) ||
              (op === 'airtel' && title.includes('এয়ারটেল')) ||
              (op === 'teletalk' && title.includes('টেলিটক'))
            );
          });
    return rotateList(filtered, 7);
  }, [approvedHouses, siteSettings.enableTelecomSection, siteSettings.telecomCategories, telecomOp, shuffleTick, autoRotateEnabled]);

  const feedList = useMemo(() => {
    if (!searchQuery.trim()) return rotateList(approvedHouses, 11);
    const q = searchQuery.toLowerCase();
    return approvedHouses.filter(
      (h) =>
        h.data.title?.toLowerCase().includes(q) ||
        h.data.category?.toLowerCase().includes(q) ||
        h.data.location?.toLowerCase().includes(q)
    );
  }, [approvedHouses, searchQuery, shuffleTick, autoRotateEnabled]);

  const categories = siteSettings.categories || [];

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-8">
      {/* TOP: Website Logo & Ad Banner Showcase (Directly below top header logo, above 11.11 Sale) */}
      {!searchQuery && (
        <HomeBottomBanner
          approvedCount={approvedHouses.length}
          siteSettings={siteSettings}
          lang={lang}
          onOpenShop={onOpenShop}
          compactContainer
        />
      )}

      {/* 11.11 MEGA SALE SHOWCASE */}
      {!searchQuery && campaign11List.length > 0 && (
        <section
          aria-label={resolveCampaign11Title(siteSettings, lang)}
          className="amader-c11-section rounded-2xl p-4 sm:p-6 shadow-lg relative overflow-hidden transition-colors duration-200"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div className="amader-c11-badge px-3.5 py-2 rounded-xl font-display font-black text-xl sm:text-2xl tracking-tight leading-none shadow-md shrink-0 text-center">
                <div>{lang === 'bn' ? '১১.১১' : '11.11'}</div>
                <div className="text-[9px] font-extrabold tracking-widest uppercase mt-0.5">
                  {lang === 'bn' ? 'মেগা সেল' : 'MEGA SALE'}
                </div>
              </div>
              <div className="min-w-0">
                <div className="amader-c11-kicker flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? `স্পেশাল ডিসকাউন্ট অফার · ${campaign11List.length}টি ডিল`
                      : `Special Discount Deals · ${campaign11List.length} Offers`}
                  </span>
                </div>
                <h2 className="amader-c11-title font-display text-xl sm:text-2xl font-extrabold tracking-tight truncate mt-0.5">
                  {resolveCampaign11Title(siteSettings, lang)}
                </h2>
                <p className="amader-c11-subtitle text-xs sm:text-sm mt-0.5">
                  {lang === 'bn'
                    ? 'সীমিত সময়ের মেগা ছাড়ে পছন্দের প্রোডাক্ট এখনই অর্ডার করুন।'
                    : 'Grab limited-time mega markdowns before the countdown ends.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="amader-c11-timer flex items-center gap-1.5 rounded-xl px-3 py-2 font-mono-num">
                <Clock className="amader-c11-timer-num w-4 h-4 shrink-0 mr-0.5" />
                <div className="text-center min-w-[30px]">
                  <div className="amader-c11-timer-num text-sm sm:text-base font-extrabold leading-none">
                    {pad2(remHours)}
                  </div>
                  <div className="amader-c11-timer-unit text-[9px] uppercase mt-0.5">
                    {lang === 'bn' ? 'ঘণ্টা' : 'Hrs'}
                  </div>
                </div>
                <span className="amader-c11-timer-unit font-bold text-sm">:</span>
                <div className="text-center min-w-[26px]">
                  <div className="amader-c11-timer-num text-sm sm:text-base font-extrabold leading-none">
                    {pad2(remMins)}
                  </div>
                  <div className="amader-c11-timer-unit text-[9px] uppercase mt-0.5">
                    {lang === 'bn' ? 'মিঃ' : 'Min'}
                  </div>
                </div>
                <span className="amader-c11-timer-unit font-bold text-sm">:</span>
                <div className="text-center min-w-[26px]">
                  <div className="amader-c11-timer-num text-sm sm:text-base font-extrabold leading-none">
                    {pad2(remSecs)}
                  </div>
                  <div className="amader-c11-timer-unit text-[9px] uppercase mt-0.5">
                    {lang === 'bn' ? 'সেঃ' : 'Sec'}
                  </div>
                </div>
              </div>

              {campaign11List.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAll11((v) => !v)}
                  className="amader-c11-badge min-h-[42px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition-opacity hover:opacity-90 whitespace-nowrap"
                >
                  <span>
                    {showAll11
                      ? lang === 'bn'
                        ? 'সংক্ষেপে দেখুন'
                        : 'Show Less'
                      : lang === 'bn'
                      ? `সব ${campaign11List.length}টি দেখুন`
                      : `View All (${campaign11List.length})`}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div
            className={`grid gap-3 sm:gap-4 text-slate-900 dark:text-slate-100 ${
              campaign11List.length === 1
                ? 'grid-cols-1 max-w-xs'
                : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
            }`}
          >
            {(showAll11 ? campaign11List : campaign11List.slice(0, 8)).map((h) => (
              <ProductCard
                key={h.id}
                house={h}
                siteSettings={siteSettings}
                users={users}
                lang={lang}
                isWishlisted={wishlist.includes(h.id)}
                onSelect={onSelectProduct}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}

      {/* Quick Category Strip */}
      {!searchQuery && categories.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-lg font-bold">
              {lang === 'bn' ? 'ক্যাটাগরি অনুযায়ী দেখুন' : 'Browse Categories'}
            </h2>
            <button
              type="button"
              onClick={onOpenShop}
              className="text-xs font-semibold text-emerald-800 dark:text-amber-400 inline-flex items-center gap-1 hover:underline"
            >
              <span>{lang === 'bn' ? 'সবগুলো' : 'View All'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 hover:border-emerald-700 dark:hover:border-amber-400 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
              >
                {getCategoryLabel(cat, lang)}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Flash Sale Section */}
      {!searchQuery && flashList.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="font-display text-lg sm:text-xl font-bold flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-500" />
              <span>{tr(lang, 'flash_sale')}</span>
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {flashList.slice(0, 4).map((h) => (
              <ProductCard
                key={h.id}
                house={h}
                siteSettings={siteSettings}
                users={users}
                lang={lang}
                isWishlisted={wishlist.includes(h.id)}
                onSelect={onSelectProduct}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}

      {/* Featured Collection */}
      {!searchQuery && featuredList.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="font-display text-lg sm:text-xl font-bold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-700 dark:text-amber-400" />
              <span>{tr(lang, 'featured')}</span>
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {featuredList.map((h) => (
              <ProductCard
                key={h.id}
                house={h}
                siteSettings={siteSettings}
                users={users}
                lang={lang}
                isWishlisted={wishlist.includes(h.id)}
                onSelect={onSelectProduct}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}

      {/* Wi-Fi Bazar Card Zone */}
      {!searchQuery && wifiCardList.length > 0 && (
        <section className="rounded-2xl bg-gradient-to-br from-cyan-50/90 via-white to-emerald-50/70 dark:from-[#081d22] dark:via-[#0b1f1d] dark:to-[#071615] border border-cyan-200/80 dark:border-cyan-900/60 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <Wifi className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-tight">
                  {tr(lang, 'wifi_bazar_zone')}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'পেমেন্ট যাচাইয়ের পর অটোমেটিক Wi-Fi কার্ড কোড পান'
                    : 'Instant automated Wi-Fi voucher delivery upon payment approval'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectCategory('Wi-Fi Bazar Card')}
              className="text-xs font-semibold text-cyan-800 dark:text-cyan-300 inline-flex items-center gap-1 hover:underline"
            >
              <span>{lang === 'bn' ? 'সব কার্ড দেখুন' : 'View All Cards'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {wifiCardList.slice(0, 8).map((h) => (
              <ProductCard
                key={h.id}
                house={h}
                siteSettings={siteSettings}
                users={users}
                lang={lang}
                isWishlisted={wishlist.includes(h.id)}
                onSelect={onSelectProduct}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}

      {/* Telecom & SIM Zone */}
      {!searchQuery && telecomList.length > 0 && (
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
            <h2 className="font-display text-lg sm:text-xl font-bold flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-emerald-700 dark:text-amber-400" />
              <span>{tr(lang, 'telecom_zone')}</span>
            </h2>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {[
                'ALL',
                ...(siteSettings.telecomCategories && siteSettings.telecomCategories.length > 0
                  ? siteSettings.telecomCategories
                  : DEFAULT_TELECOM_CATEGORIES),
              ].map((op) => (
                <button
                  key={op}
                  type="button"
                  onClick={() => setTelecomOp(op)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    telecomOp === op
                      ? 'bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950'
                      : 'bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {op === 'ALL'
                    ? lang === 'bn'
                      ? 'সবগুলো'
                      : 'ALL'
                    : getTelecomCategoryLabel(op, lang)}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {telecomList.slice(0, 8).map((h) => (
              <ProductCard
                key={h.id}
                house={h}
                siteSettings={siteSettings}
                users={users}
                lang={lang}
                isWishlisted={wishlist.includes(h.id)}
                onSelect={onSelectProduct}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}

      {/* Main Product Feed with Live Auto-Rotate */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-lg sm:text-xl font-bold">
            {searchQuery
              ? `${lang === 'bn' ? 'সার্চ রেজাল্ট' : 'Search Results'} (${feedList.length})`
              : tr(lang, 'all_products')}
          </h2>

          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            {autoRotateEnabled && !searchQuery && (
              <button
                type="button"
                onClick={() => setShuffleTick((t) => t + 1)}
                title={lang === 'bn' ? 'এখনই প্রোডাক্ট রোটেশন করুন' : 'Rotate products now'}
                className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-amber-400 font-semibold hover:underline"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn' ? `অটো-চেঞ্জ: ${rotateSeconds}s` : `Auto-Rotate: ${rotateSeconds}s`}
                </span>
              </button>
            )}
            <span>
              {feedList.length} {lang === 'bn' ? 'টি পণ্য' : 'items'}
            </span>
          </div>
        </div>

        {feedList.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 p-10 text-center text-sm text-slate-500">
            {tr(lang, 'no_prod')}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {feedList.map((h) => (
              <ProductCard
                key={h.id}
                house={h}
                siteSettings={siteSettings}
                users={users}
                lang={lang}
                isWishlisted={wishlist.includes(h.id)}
                onSelect={onSelectProduct}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

interface HomeBottomBannerProps {
  approvedCount: number;
  siteSettings: SiteSettings;
  lang: LangCode;
  onOpenShop: () => void;
  compactContainer?: boolean;
}

export const HomeBottomBanner: React.FC<HomeBottomBannerProps> = ({
  approvedCount,
  siteSettings,
  lang,
  onOpenShop,
  compactContainer = false,
}) => {
  const [bannerIndex, setBannerIndex] = useState(0);
  const [pcBannerIndex, setPcBannerIndex] = useState(0);

  const activeAds = useMemo(
    () =>
      (siteSettings.ads || []).filter(
        (a) => a.active !== false && a.image && a.targetDevice !== 'desktop'
      ),
    [siteSettings.ads]
  );

  const activePcAds = useMemo(
    () => (siteSettings.pcAds || []).filter((a) => a.active !== false && a.image),
    [siteSettings.pcAds]
  );

  useEffect(() => {
    if (!siteSettings.autoScrollBanner || activeAds.length <= 1) return;
    const t = setInterval(() => {
      setBannerIndex((i) => (i + 1) % activeAds.length);
    }, 5000);
    return () => clearInterval(t);
  }, [siteSettings.autoScrollBanner, activeAds.length]);

  useEffect(() => {
    if (!siteSettings.autoScrollBanner || activePcAds.length <= 1) return;
    const t = setInterval(() => {
      setPcBannerIndex((i) => (i + 1) % activePcAds.length);
    }, 5000);
    return () => clearInterval(t);
  }, [siteSettings.autoScrollBanner, activePcAds.length]);

  const currentAd = activeAds[bannerIndex % Math.max(1, activeAds.length)];
  const currentPcAd = activePcAds[pcBannerIndex % Math.max(1, activePcAds.length)];
  const showHeroCard = siteSettings.showHeroCard !== false;

  if (!showHeroCard && !currentAd && !currentPcAd) return null;

  const wrapperClass = compactContainer
    ? 'w-full space-y-4'
    : 'max-w-7xl w-full mx-auto px-3.5 sm:px-6 pt-4 pb-6 space-y-4';

  const desktopLogoSrc = resolveDesktopBrandLogo(siteSettings);
  const mobileLogoSrc = resolveMobileBrandLogo(siteSettings);

  return (
    <div
      className={`${wrapperClass} ${
        !showHeroCard && !currentAd && currentPcAd ? 'hidden lg:block' : ''
      }`}
    >
      {/* Dedicated PC / Desktop-Only Wide Banner (NEVER shown on mobile phone <1024px) */}
      {currentPcAd && (
        <div className="hidden lg:block w-full rounded-2xl overflow-hidden bg-slate-200 dark:bg-[#0b1b19] border border-slate-200 dark:border-emerald-950 shadow-sm relative group">
          {currentPcAd.link ? (
            <button
              type="button"
              onClick={() => openExternalUrl(currentPcAd.link || '')}
              className="block w-full text-left cursor-pointer focus:outline-none"
            >
              <img
                src={currentPcAd.image}
                alt={lang === 'bn' ? 'পিসি ভার্সন ব্যানার' : 'Desktop Version Banner'}
                referrerPolicy="no-referrer"
                className="w-full h-[240px] xl:h-[300px] object-cover"
              />
            </button>
          ) : (
            <img
              src={currentPcAd.image}
              alt={lang === 'bn' ? 'পিসি ভার্সন ব্যানার' : 'Desktop Version Banner'}
              referrerPolicy="no-referrer"
              className="w-full h-[240px] xl:h-[300px] object-cover"
            />
          )}

          {activePcAds.length > 1 && (
            <>
              <button
                type="button"
                aria-label={lang === 'bn' ? 'আগের ব্যানার' : 'Previous Banner'}
                onClick={() =>
                  setPcBannerIndex((i) => (i - 1 + activePcAds.length) % activePcAds.length)
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label={lang === 'bn' ? 'পরের ব্যানার' : 'Next Banner'}
                onClick={() => setPcBannerIndex((i) => (i + 1) % activePcAds.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <div className="absolute bottom-3 right-3 flex items-center gap-1.5 bg-black/55 backdrop-blur-sm px-2.5 py-1.5 rounded-lg">
                {activePcAds.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={lang === 'bn' ? `পিসি ব্যানার ${idx + 1}` : `PC Banner ${idx + 1}`}
                    onClick={() => setPcBannerIndex(idx)}
                    className={`w-2.5 h-2.5 rounded-full transition-colors ${
                      idx === pcBannerIndex % activePcAds.length ? 'bg-amber-400' : 'bg-white/50'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {(showHeroCard || currentAd) && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {showHeroCard && (
            <div className="lg:col-span-7 rounded-2xl bg-[#043934] text-white p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-center gap-3">
                <img
                  src={desktopLogoSrc}
                  alt={siteSettings.appName || 'Amader Market'}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (e.currentTarget.src !== DEFAULT_BRAND_LOGO) {
                      e.currentTarget.src = DEFAULT_BRAND_LOGO;
                    }
                  }}
                  className="hidden lg:block w-12 h-12 rounded-xl object-cover border border-amber-400/40 shrink-0"
                />
                <img
                  src={mobileLogoSrc}
                  alt={siteSettings.appName || 'Amader Market'}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (e.currentTarget.src !== DEFAULT_BRAND_LOGO) {
                      e.currentTarget.src = DEFAULT_BRAND_LOGO;
                    }
                  }}
                  className="lg:hidden w-12 h-12 rounded-xl object-cover border border-amber-400/40 shrink-0"
                />
                <div className="text-xs text-amber-200/90 font-medium">
                  {siteSettings.topSloganActive && siteSettings.topSloganText
                    ? resolveTopSloganText(siteSettings, lang)
                    : siteSettings.appName || 'Amader Market'}
                </div>
              </div>

              <div className="mt-5 max-w-xl">
                <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-balance leading-tight">
                  {lang === 'bn'
                    ? 'আমাদের মার্কেট — দ্রুত, সহজ ও অফলাইন রেডি অ্যাপ'
                    : 'Amader Market — Fast, Offline-Ready Storefront'}
                </h1>
                <p className="mt-2.5 text-sm sm:text-base text-teal-100/85 leading-relaxed">
                  {lang === 'bn'
                    ? `${approvedCount}টি সক্রিয় প্রোডাক্ট ও স্টোর এখন আপনার হাতের মুঠোয়। একবার লোড হলেই কোনো অপেক্ষা ছাড়াই ব্রাউজ ও কন্ট্রোল করুন।`
                    : `${approvedCount} live products and stores cached locally for instant browsing and full marketplace control.`}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 transition-colors"
                >
                  <span>{lang === 'bn' ? 'সকল প্রোডাক্ট দেখুন' : 'Explore Marketplace'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div
            className={`${
              showHeroCard ? 'lg:col-span-5' : 'lg:col-span-12'
            } rounded-2xl overflow-hidden bg-slate-200 dark:bg-[#0b1b19] border border-slate-200 dark:border-emerald-950 min-h-[200px] relative flex items-center justify-center`}
          >
            {currentAd ? (
              <>
                {currentAd.link ? (
                  <button
                    type="button"
                    onClick={() => openExternalUrl(currentAd.link || '')}
                    className="block w-full h-full cursor-pointer focus:outline-none"
                  >
                    <img
                      src={currentAd.image}
                      alt={lang === 'bn' ? 'ফিচার্ড ব্যানার' : 'Featured Banner'}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover ${showHeroCard ? 'max-h-[290px]' : 'max-h-[360px]'}`}
                    />
                  </button>
                ) : (
                  <img
                    src={currentAd.image}
                    alt={lang === 'bn' ? 'ফিচার্ড ব্যানার' : 'Featured Banner'}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover ${showHeroCard ? 'max-h-[290px]' : 'max-h-[360px]'}`}
                  />
                )}
                {activeAds.length > 1 && (
                  <div className="absolute bottom-3 right-3 flex items-center gap-1.5 bg-black/55 backdrop-blur-sm px-2.5 py-1.5 rounded-lg">
                    {activeAds.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-label={lang === 'bn' ? `ব্যানার ${idx + 1}` : `Banner ${idx + 1}`}
                        onClick={() => setBannerIndex(idx)}
                        className={`w-2.5 h-2.5 rounded-full transition-colors ${
                          idx === bannerIndex % activeAds.length ? 'bg-amber-400' : 'bg-white/50'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="p-6 text-center flex flex-col items-center justify-center">
                <img
                  src={desktopLogoSrc}
                  alt={siteSettings.appName || 'Amader Market Emblem'}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (e.currentTarget.src !== DEFAULT_BRAND_LOGO) {
                      e.currentTarget.src = DEFAULT_BRAND_LOGO;
                    }
                  }}
                  className="hidden lg:block w-36 h-36 rounded-2xl object-cover shadow-md mb-3"
                />
                <img
                  src={mobileLogoSrc}
                  alt={siteSettings.appName || 'Amader Market Emblem'}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (e.currentTarget.src !== DEFAULT_BRAND_LOGO) {
                      e.currentTarget.src = DEFAULT_BRAND_LOGO;
                    }
                  }}
                  className="lg:hidden w-36 h-36 rounded-2xl object-cover shadow-md mb-3"
                />
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {siteSettings.footerSubtitle
                    ? resolveFooterSubtitle(siteSettings, lang)
                    : lang === 'bn'
                    ? 'বাংলাদেশের বিশ্বস্ত অনলাইন মার্কেটপ্লেস'
                    : 'Trusted Online Marketplace of Bangladesh'}
                </p>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
