import React, { useEffect, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  ExternalLink,
  FileCode2,
  Heart,
  Home,
  Languages,
  LayoutGrid,
  Loader2,
  LogIn,
  Menu,
  MessageCircle,
  Monitor,
  Moon,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Store,
  Sun,
  Upload,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import { db, ref, update } from '../services/firebase';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { uploadImageFile } from '../utils/imageUpload';
import { downloadSingleIndexHtml } from '../utils/singleFileDownload';
import type { AppView, LangCode, SiteSettings, ThemeMode, UserProfile, UserRole } from '../types/marketplace';
import {
  DEFAULT_BRAND_LOGO,
  getCategoryLabel,
  getCurrentAppBaseUrl,
  getCurrentDisplayHost,
  getRoleLabel,
  isMainSuperAdminAccount,
  openExternalUrl,
  resolveDesktopBrandLogo,
  resolveFooterSubtitle,
  resolveMobileBrandLogo,
  resolveNoticeText,
  shareMarketplaceUrl,
  tr,
} from '../utils/i18n';
import { RoleAvatar, RoleBadge } from './RoleBadge';
import { FloatingWhatsappButton, SiteFooter } from './SiteFooter';

interface NavigationShellProps {
  children: React.ReactNode;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  lang: LangCode;
  onToggleLang: () => void;
  theme: ThemeMode;
  onToggleTheme: (next?: 'light' | 'dark') => void;
  siteSettings: SiteSettings;
  userEmail?: string | null;
  userProfile?: UserProfile | null;
  role: UserRole;
  cartCount: number;
  wishlistCount: number;
  onOpenCart: () => void;
  onOpenAdminChat: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  isOnline: boolean;
  lastSyncAt?: number;
  cachedCount: number;
  isSyncing: boolean;
  onForceSync: () => void;
  ordersBadgeCount?: number;
  controlBadgeCount?: number;
  accountBadgeCount?: number;
  isMainSuperAdmin?: boolean;
  onOpenFooterSettings?: () => void;
}

export const NavigationShell: React.FC<NavigationShellProps> = ({
  children,
  activeView,
  onNavigate,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  siteSettings,
  userEmail,
  userProfile,
  role,
  cartCount,
  wishlistCount,
  onOpenCart,
  onOpenAdminChat,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  isOnline,
  lastSyncAt,
  cachedCount,
  isSyncing,
  onForceSync,
  ordersBadgeCount = 0,
  controlBadgeCount = 0,
  accountBadgeCount = 0,
  isMainSuperAdmin = false,
  onOpenFooterSettings,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [downloadingHtml, setDownloadingHtml] = useState(false);
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const [logoTarget, setLogoTarget] = useState<'desktop' | 'mobile'>('mobile');
  const [draftLogoUrl, setDraftLogoUrl] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingLogo, setSavingLogo] = useState(false);
  const [logoStatus, setLogoStatus] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const canDownloadSingleHtml = isMainSuperAdmin && isMainSuperAdminAccount(userEmail);
  const desktopLogoSrc = resolveDesktopBrandLogo(siteSettings);
  const mobileLogoSrc = resolveMobileBrandLogo(siteSettings);

  const getRawLogoByTarget = (target: 'desktop' | 'mobile') => {
    const raw = (target === 'mobile' ? siteSettings.mobileLogo || '' : siteSettings.logo || '').trim();
    return raw === DEFAULT_BRAND_LOGO ? '' : raw;
  };

  const openLogoModal = (preferredTarget: 'desktop' | 'mobile' = 'desktop') => {
    if (!canDownloadSingleHtml) return;
    setLogoTarget(preferredTarget);
    setDraftLogoUrl(getRawLogoByTarget(preferredTarget));
    setLogoStatus(null);
    setLogoModalOpen(true);
  };

  const switchLogoModalTarget = (nextTarget: 'desktop' | 'mobile') => {
    setLogoTarget(nextTarget);
    setDraftLogoUrl(getRawLogoByTarget(nextTarget));
    setLogoStatus(null);
  };

  const handleSaveLogoUrl = async (nextLogoValue: string) => {
    if (!canDownloadSingleHtml) return;
    setSavingLogo(true);
    setLogoStatus(null);
    try {
      const cleaned = nextLogoValue.trim();
      const payload = logoTarget === 'mobile' ? { mobileLogo: cleaned } : { logo: cleaned };
      await update(ref(db, 'settings'), payload);
      setLogoStatus({
        text:
          logoTarget === 'mobile'
            ? lang === 'bn'
              ? 'ফোন ভার্সনের লোগো সফলভাবে আপডেট হয়েছে! (শুধু ফোনে দেখাবে)'
              : 'Mobile phone logo updated! (Shown on phones only)'
            : lang === 'bn'
            ? 'পিসি / মেইন লোগো সফলভাবে আপডেট হয়েছে!'
            : 'Desktop / main logo updated successfully!',
        type: 'success',
      });
    } catch {
      setLogoStatus({
        text:
          lang === 'bn'
            ? 'লোগো সেভ করা যায়নি। আবার চেষ্টা করুন।'
            : 'Failed to save logo. Please try again.',
        type: 'error',
      });
    } finally {
      setSavingLogo(false);
    }
  };

  const handleLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canDownloadSingleHtml) return;
    setUploadingLogo(true);
    setLogoStatus(null);
    try {
      const { url } = await uploadImageFile(file, siteSettings.imgbbApiKey);
      setDraftLogoUrl(url);
      const payload = logoTarget === 'mobile' ? { mobileLogo: url } : { logo: url };
      await update(ref(db, 'settings'), payload);
      setLogoStatus({
        text:
          logoTarget === 'mobile'
            ? lang === 'bn'
              ? 'ফোন ভার্সনের লোগো আপলোড ও সেভ সম্পন্ন! (পিসিতে দেখাবে না)'
              : 'Mobile logo uploaded & saved! (Hidden on desktop)'
            : lang === 'bn'
            ? 'নতুন লোগো আপলোড ও সেভ সম্পন্ন হয়েছে!'
            : 'New logo uploaded & saved!',
        type: 'success',
      });
    } catch {
      setLogoStatus({
        text:
          lang === 'bn'
            ? 'লোগো আপলোড ব্যর্থ হয়েছে।'
            : 'Logo upload failed.',
        type: 'error',
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleDownloadSingleHtml = async () => {
    if (!canDownloadSingleHtml || downloadingHtml) return;
    setDownloadingHtml(true);
    try {
      await downloadSingleIndexHtml(lang, undefined, userEmail);
    } finally {
      setDownloadingHtml(false);
    }
  };

  useEffect(() => {
    const isTextField = (el: EventTarget | null): el is HTMLElement => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.isContentEditable) return true;
      if (el.tagName === 'TEXTAREA') return true;
      if (el.tagName === 'INPUT') {
        const t = (el as HTMLInputElement).type.toLowerCase();
        return !['checkbox', 'radio', 'file', 'range', 'color', 'button', 'submit', 'reset'].includes(t);
      }
      return false;
    };

    const onFocusIn = (e: FocusEvent) => {
      if (isTextField(e.target)) {
        setIsKeyboardOpen(true);
        const target = e.target;
        setTimeout(() => {
          try {
            target.scrollIntoView({ block: 'center', behavior: 'smooth' });
          } catch {
            // ignore
          }
        }, 200);
      }
    };

    const onFocusOut = () => {
      setTimeout(() => {
        if (!isTextField(document.activeElement)) {
          setIsKeyboardOpen(false);
        }
      }, 120);
    };

    const baselineHeight = window.innerHeight;
    const onViewportResize = () => {
      const vv = window.visualViewport;
      if (!vv) return;
      if (vv.height < baselineHeight * 0.78) {
        setIsKeyboardOpen(true);
      } else if (!isTextField(document.activeElement)) {
        setIsKeyboardOpen(false);
      }
    };

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    window.visualViewport?.addEventListener('resize', onViewportResize);

    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      window.visualViewport?.removeEventListener('resize', onViewportResize);
    };
  }, []);

  useEffect(() => {
    const w = window as unknown as { __amaderCloseShellOverlay?: () => boolean };
    w.__amaderCloseShellOverlay = () => {
      if (logoModalOpen) {
        setLogoModalOpen(false);
        return true;
      }
      if (showIOSGuide) {
        setShowIOSGuide(false);
        return true;
      }
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (mobileSearchOpen) {
        setMobileSearchOpen(false);
        return true;
      }
      return false;
    };
    return () => {
      delete w.__amaderCloseShellOverlay;
    };
  }, [drawerOpen, logoModalOpen, mobileSearchOpen, showIOSGuide]);

  const categories = siteSettings.categories || [];
  const displayNotice = resolveNoticeText(siteSettings, lang);

  const navItems: { id: AppView; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: tr(lang, 'home'), icon: <Home className="w-5 h-5" /> },
    { id: 'shop', label: tr(lang, 'shop'), icon: <Store className="w-5 h-5" /> },
    { id: 'orders', label: tr(lang, 'orders'), icon: <ShoppingBag className="w-5 h-5" />, badge: ordersBadgeCount },
    { id: 'control', label: tr(lang, 'control'), icon: <SlidersHorizontal className="w-5 h-5" />, badge: controlBadgeCount },
    {
      id: userEmail ? 'account' : 'auth',
      label: userEmail ? tr(lang, 'account') : tr(lang, 'login'),
      icon: <User className="w-5 h-5" />,
      badge: 0,
    },
  ];

  const handleCategoryPick = (cat: string) => {
    onSelectCategory(cat);
    onNavigate('shop');
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f6f8f7] dark:bg-[#071312] text-slate-900 dark:text-slate-100">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-[#0b1b19] border-r border-slate-200 dark:border-emerald-950 z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200/80 dark:border-emerald-950">
          <div className="relative shrink-0">
            <img
              src={desktopLogoSrc}
              alt={siteSettings.appName || 'Amader Market'}
              referrerPolicy="no-referrer"
              onError={(e) => {
                if (e.currentTarget.src !== DEFAULT_BRAND_LOGO) {
                  e.currentTarget.src = DEFAULT_BRAND_LOGO;
                }
              }}
              className="w-10 h-10 rounded-xl object-cover border border-amber-500/30"
            />
            {canDownloadSingleHtml && (
              <button
                type="button"
                onClick={() => openLogoModal('desktop')}
                aria-label={lang === 'bn' ? 'অ্যাপ লোগো পরিবর্তন করুন' : 'Change App Logo'}
                title={lang === 'bn' ? 'লোগো আপলোড / পরিবর্তন (মেইন সুপার এডমিন)' : 'Upload / Change Logo (Main Super Admin)'}
                className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow-md ring-2 ring-white dark:ring-[#0b1b19]"
              >
                <Camera className="w-3 h-3" />
              </button>
            )}
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-base tracking-tight text-emerald-950 dark:text-amber-300 truncate">
              {siteSettings.appName || 'Amader Market'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {getCurrentDisplayHost()}
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = activeView === item.id;
            const badge = item.badge || 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full min-h-[44px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-800 text-white dark:bg-amber-500 dark:text-slate-950 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/60'
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {badge > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white font-mono-num text-[11px] font-bold flex items-center justify-center">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onNavigate('wishlist')}
            className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              activeView === 'wishlist'
                ? 'bg-emerald-800 text-white dark:bg-amber-500 dark:text-slate-950 font-semibold'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/60'
            }`}
          >
            <span className="flex items-center gap-3">
              <Heart className="w-5 h-5" />
              <span>{tr(lang, 'wishlist')}</span>
            </span>
            {wishlistCount > 0 && (
              <span className="font-mono-num text-xs opacity-80">{wishlistCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAdminChat}
            className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/60 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-5 h-5" />
            <span>{tr(lang, 'chat_admin')}</span>
          </button>

          <div className="pt-4 mt-4 border-t border-slate-200/80 dark:border-emerald-950">
            <div className="px-3.5 pb-2 text-xs font-semibold text-slate-400 dark:text-slate-500">
              {lang === 'bn' ? 'ক্যাটাগরি' : 'Categories'}
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => handleCategoryPick('')}
                className={`w-full text-left px-3.5 py-2 rounded-lg text-xs font-medium transition-colors truncate ${
                  selectedCategory === '' && activeView === 'shop'
                    ? 'text-emerald-800 dark:text-amber-300 bg-emerald-50 dark:bg-emerald-950/70'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-emerald-950/40'
                }`}
              >
                {tr(lang, 'all_products')}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryPick(cat)}
                  className={`w-full text-left px-3.5 py-2 rounded-lg text-xs font-medium transition-colors truncate ${
                    selectedCategory === cat
                      ? 'text-emerald-800 dark:text-amber-300 bg-emerald-50 dark:bg-emerald-950/70'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-emerald-950/40'
                  }`}
                >
                  {getCategoryLabel(cat, lang)}
                </button>
              ))}
            </div>
          </div>
        </nav>

        <div className="p-3.5 border-t border-slate-200/80 dark:border-emerald-950 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
            <span>
              {isOnline ? (lang === 'bn' ? 'ক্যাশ সক্রিয়' : 'Cached') : tr(lang, 'offline_banner')} ·{' '}
              <span className="font-mono-num">{cachedCount}</span>
            </span>
            <button
              type="button"
              onClick={onForceSync}
              disabled={isSyncing || !isOnline}
              className="inline-flex items-center gap-1 text-emerald-700 dark:text-amber-400 font-semibold hover:underline disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{lang === 'bn' ? 'সিঙ্ক' : 'Sync'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 grid grid-cols-2 p-0.5 rounded-xl border border-slate-200 dark:border-emerald-900 bg-slate-50 dark:bg-[#071312]">
              <button
                type="button"
                onClick={() => onToggleTheme('light')}
                className={`min-h-[36px] flex items-center justify-center gap-1 rounded-lg text-[11px] font-bold transition-colors ${
                  theme === 'light'
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'লাইট' : 'Light'}</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleTheme('dark')}
                className={`min-h-[36px] flex items-center justify-center gap-1 rounded-lg text-[11px] font-bold transition-colors ${
                  theme !== 'light'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'ডার্ক' : 'Dark'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onToggleLang}
              className="px-3 min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-emerald-900 hover:bg-slate-100 dark:hover:bg-emerald-950/60 font-semibold shrink-0"
            >
              {lang === 'bn' ? 'English' : 'বাংলা'}
            </button>
          </div>

          {!isInstalled && (isInstallable || isIOS) && (
            <button
              type="button"
              onClick={() => (isInstallable ? install() : setShowIOSGuide(true))}
              className="w-full min-h-[42px] flex items-center justify-center gap-2 rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 font-semibold"
            >
              <Download className="w-4 h-4" />
              <span>{tr(lang, 'install_app')}</span>
            </button>
          )}

          {canDownloadSingleHtml && (
            <button
              type="button"
              disabled={downloadingHtml}
              onClick={handleDownloadSingleHtml}
              className="w-full min-h-[40px] px-3 flex items-center justify-center gap-2 rounded-xl border border-emerald-700/40 dark:border-amber-400/40 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-amber-300 font-semibold text-xs hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50 transition-colors disabled:opacity-60"
            >
              {downloadingHtml ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <FileCode2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {downloadingHtml
                  ? lang === 'bn'
                    ? 'তৈরি হচ্ছে...'
                    : 'Preparing...'
                  : lang === 'bn'
                  ? 'ডাউনলোড index.html'
                  : 'Download index.html'}
              </span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top App Bar (3-zone contract on desktop, compact 54px on mobile + safe-area top) */}
        <header className="sticky top-0 z-30 pt-safe bg-white/95 dark:bg-[#0b1b19]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-emerald-950">
          <div className="h-[54px] lg:h-16 px-3 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              aria-label={lang === 'bn' ? 'মেনু খুলুন' : 'Open Menu'}
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden min-w-[40px] min-h-[40px] -ml-1 flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-emerald-950"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative lg:hidden shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                aria-label={siteSettings.appName || 'Amader Market'}
                className="block rounded-lg focus:outline-none"
              >
                <img
                  src={mobileLogoSrc}
                  alt={siteSettings.appName || 'Amader Market'}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (e.currentTarget.src !== DEFAULT_BRAND_LOGO) {
                      e.currentTarget.src = DEFAULT_BRAND_LOGO;
                    }
                  }}
                  className="w-8 h-8 rounded-lg object-cover border border-amber-500/30"
                />
              </button>
              {canDownloadSingleHtml && (
                <button
                  type="button"
                  onClick={() => openLogoModal('mobile')}
                  aria-label={lang === 'bn' ? 'ফোন / অ্যাপ লোগো আপলোড বা পরিবর্তন করুন' : 'Upload or Change Phone / App Logo'}
                  title={lang === 'bn' ? 'ফোন / পিসি লোগো আপলোড (মেইন সুপার এডমিন)' : 'Upload Phone / Desktop Logo (Main Super Admin)'}
                  className="absolute -bottom-1.5 -right-1.5 w-5 h-5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow-md ring-2 ring-white dark:ring-[#0b1b19]"
                >
                  <Camera className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex items-center text-left whitespace-nowrap shrink-0"
            >
              <span className="font-display font-bold text-base sm:text-lg tracking-tight text-emerald-950 dark:text-amber-300 whitespace-nowrap">
                {siteSettings.appName || 'Amader Market'}
              </span>
            </button>
          </div>

          {/* Zone 2: Desktop Search Input */}
          <div className="hidden md:flex flex-1 max-w-xl">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeView !== 'shop' && activeView !== 'home') {
                    onNavigate('shop');
                  }
                }}
                placeholder={tr(lang, 'search_ph')}
                className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-100 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 dark:focus:border-amber-400"
              />
            </div>
          </div>

          {/* Zone 3: Single Primary Action Cluster (1-Click Lang + Search on mobile + Cart + Control/Login) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              aria-label={lang === 'bn' ? 'ভাষা পরিবর্তন' : 'Switch Language'}
              title={lang === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
              className="min-h-[38px] px-2.5 flex items-center justify-center gap-1 rounded-xl bg-slate-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-amber-300 hover:bg-slate-200 dark:hover:bg-emerald-900 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'bn' ? 'EN' : 'বাংলা'}</span>
            </button>

            <button
              type="button"
              aria-label={lang === 'bn' ? 'খুঁজুন' : 'Search'}
              onClick={() => setMobileSearchOpen((v) => !v)}
              className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-emerald-950"
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={lang === 'bn' ? 'কার্ট খুলুন' : 'Open Cart'}
              className="relative min-w-[40px] min-h-[40px] px-2.5 flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 dark:bg-emerald-950/70 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-emerald-900 transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="font-mono-num text-xs font-bold">{cartCount}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate(userEmail ? 'control' : 'auth')}
              className="hidden sm:inline-flex min-h-[40px] px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              {userEmail ? (
                <>
                  <Settings className="w-3.5 h-3.5" />
                  <span>{role !== 'user' && role !== 'guest' ? getRoleLabel(role, userEmail, lang) : tr(lang, 'control')}</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{tr(lang, 'login')}</span>
                </>
              )}
            </button>
          </div>
          </div>
        </header>

        {/* Expandable Mobile Search Bar */}
        {mobileSearchOpen && (
          <div className="md:hidden bg-white dark:bg-[#0b1b19] border-b border-slate-200 dark:border-emerald-950 px-3 py-2.5">
            <div className="relative flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeView !== 'shop' && activeView !== 'home') {
                    onNavigate('shop');
                  }
                }}
                placeholder={tr(lang, 'search_ph')}
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-100 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm focus:outline-none focus:border-emerald-700"
              />
              <button
                type="button"
                onClick={() => setMobileSearchOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Honest Offline Status Banner */}
        {!isOnline && (
          <div className="bg-amber-600 text-white px-4 py-2 text-xs font-medium flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span className="truncate">{tr(lang, 'offline_banner')}</span>
            </div>
            {lastSyncAt && (
              <span className="font-mono-num text-[11px] opacity-90 shrink-0">
                {new Date(lastSyncAt).toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>
        )}

        {/* Notice Ticker from Website Settings (auto BN <-> EN) */}
        {siteSettings.noticeActive && displayNotice && (
          <div className="bg-emerald-900 dark:bg-[#0b2522] text-amber-200 text-xs py-1.5 overflow-hidden border-b border-emerald-800/40">
            <div className="animate-marquee">
              <span className="mx-8">{displayNotice}</span>
              <span className="mx-8">{displayNotice}</span>
              <span className="mx-8">{displayNotice}</span>
            </div>
          </div>
        )}

        {/* Main Scrollable Viewport + Theme-Aware Site Footer */}
        <main className={`flex-1 flex flex-col ${isKeyboardOpen ? 'pb-4' : 'pb-[58px] lg:pb-0'}`}>
          <div className="flex-1">{children}</div>
          <SiteFooter
            siteSettings={siteSettings}
            lang={lang}
            isMainSuperAdmin={isMainSuperAdmin}
            onOpenAdminChat={onOpenAdminChat}
            onEditFooter={onOpenFooterSettings}
          />
        </main>
        <FloatingWhatsappButton
          siteSettings={siteSettings}
          lang={lang}
          isKeyboardOpen={isKeyboardOpen}
          onFallbackChat={onOpenAdminChat}
        />
      </div>

      {/* Mobile Bottom Navigation Bar (Auto-hides smoothly while typing on keyboard) */}
      {!isKeyboardOpen && (
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0b1b19]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-emerald-950 pb-safe">
          <div className="grid grid-cols-5 h-[58px] items-center">
            {navItems.map((item) => {
              const active = activeView === item.id;
              const badge = item.badge || 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative flex flex-col items-center justify-center min-h-[48px] transition-colors ${
                    active
                      ? 'text-emerald-800 dark:text-amber-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span className="relative inline-flex">
                    {item.icon}
                    {badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white font-mono-num text-[10px] font-bold flex items-center justify-center shadow-xs">
                        {badge > 99 ? '99+' : badge}
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] mt-0.5 tracking-tight whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Mobile Slide-Over Menu Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-80 max-w-[86vw] bg-white dark:bg-[#0b1b19] h-full flex flex-col shadow-2xl z-10 overflow-y-auto pt-safe pb-safe">
            <div className="p-4 border-b border-slate-200 dark:border-emerald-950 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {userEmail ? (
                  <RoleAvatar
                    name={userProfile?.name}
                    email={userEmail}
                    profilePic={userProfile?.profilePic || userProfile?.storeLogo}
                    role={role}
                    sizeClass="w-11 h-11"
                  />
                ) : (
                  <img
                    src={mobileLogoSrc}
                    alt={siteSettings.appName || 'Amader Market'}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      if (e.currentTarget.src !== DEFAULT_BRAND_LOGO) {
                        e.currentTarget.src = DEFAULT_BRAND_LOGO;
                      }
                    }}
                    className="w-11 h-11 rounded-xl object-cover border border-amber-500/30 shrink-0"
                  />
                )}
                <div className="min-w-0 space-y-1">
                  <div className="font-display font-bold text-sm text-emerald-950 dark:text-amber-300 truncate">
                    {userProfile?.name || userEmail || siteSettings.appName || 'Amader Market'}
                  </div>
                  {userEmail ? (
                    <RoleBadge role={role} email={userEmail} lang={lang} size="xs" />
                  ) : (
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {lang === 'bn' ? 'অতিথি ব্যবহারকারী' : 'Guest'}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                aria-label={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close Menu'}
                onClick={() => setDrawerOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-emerald-950"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-2">
              <button
                type="button"
                onClick={() => {
                  onNavigate('control');
                  setDrawerOpen(false);
                }}
                className="w-full min-h-[46px] px-4 rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 font-semibold text-sm flex items-center justify-between"
              >
                <span className="flex items-center gap-2.5">
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>{tr(lang, 'control_center')}</span>
                </span>
                {controlBadgeCount > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white font-mono-num text-[11px] font-bold flex items-center justify-center">
                    {controlBadgeCount > 99 ? '99+' : controlBadgeCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onNavigate('wishlist');
                  setDrawerOpen(false);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center justify-between hover:bg-slate-100 dark:hover:bg-emerald-950/60"
              >
                <span className="flex items-center gap-2.5">
                  <Heart className="w-4 h-4 text-rose-500" />
                  <span>{tr(lang, 'wishlist')}</span>
                </span>
                <span className="font-mono-num text-xs text-slate-500">{wishlistCount}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenAdminChat();
                  setDrawerOpen(false);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-emerald-950/60"
              >
                <MessageCircle className="w-4 h-4 text-emerald-700 dark:text-amber-400" />
                <span>{tr(lang, 'chat_admin')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  openExternalUrl(getCurrentAppBaseUrl());
                  setDrawerOpen(false);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center justify-between hover:bg-slate-100 dark:hover:bg-emerald-950/60 text-slate-700 dark:text-slate-200"
              >
                <span className="flex items-center gap-2.5">
                  <ExternalLink className="w-4 h-4" />
                  <span>{tr(lang, 'open_website')}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  shareMarketplaceUrl({
                    url: getCurrentAppBaseUrl(),
                    title: siteSettings.appName || 'Amader Market',
                    text: resolveFooterSubtitle(siteSettings, lang) || siteSettings.appName || 'Amader Market',
                  });
                  setDrawerOpen(false);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-emerald-950/60 text-slate-700 dark:text-slate-200"
              >
                <ExternalLink className="w-4 h-4 text-emerald-700 dark:text-amber-400" />
                <span>{lang === 'bn' ? 'অ্যাপ / ওয়েবসাইট লিংক শেয়ার' : 'Share Website Link'}</span>
              </button>
            </div>

            <div className="px-4 py-3 border-t border-slate-200/80 dark:border-emerald-950">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-2">
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'সকল ক্যাটাগরি' : 'All Categories'}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryPick(cat)}
                    className="min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-medium text-left bg-slate-100 dark:bg-[#071312] hover:bg-emerald-50 dark:hover:bg-emerald-950 truncate"
                  >
                    {getCategoryLabel(cat, lang)}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-auto p-4 border-t border-slate-200/80 dark:border-emerald-950 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {lang === 'bn' ? 'অফলাইন ক্যাশ:' : 'Offline Cache:'}{' '}
                  <strong className="font-mono-num text-slate-800 dark:text-slate-200">{cachedCount}</strong>
                </span>
                <button
                  type="button"
                  onClick={onForceSync}
                  disabled={!isOnline || isSyncing}
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-amber-400 disabled:opacity-40"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{tr(lang, 'sync_now')}</span>
                </button>
              </div>

              <div className="flex gap-2">
                <div className="flex-1 grid grid-cols-2 p-0.5 rounded-xl border border-slate-200 dark:border-emerald-900 bg-slate-50 dark:bg-[#071312]">
                  <button
                    type="button"
                    onClick={() => onToggleTheme('light')}
                    className={`min-h-[38px] rounded-lg flex items-center justify-center gap-1 text-xs font-bold transition-colors ${
                      theme === 'light'
                        ? 'bg-emerald-800 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'লাইট' : 'Light'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleTheme('dark')}
                    className={`min-h-[38px] rounded-lg flex items-center justify-center gap-1 text-xs font-bold transition-colors ${
                      theme !== 'light'
                        ? 'bg-amber-500 text-slate-950 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'ডার্ক' : 'Dark'}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onToggleLang}
                  className="px-3.5 min-h-[42px] rounded-xl border border-slate-200 dark:border-emerald-900 flex items-center justify-center text-xs font-semibold shrink-0"
                >
                  {lang === 'bn' ? 'English' : 'বাংলা'}
                </button>
              </div>

              {!isInstalled && (isInstallable || isIOS) && (
                <button
                  type="button"
                  onClick={() => (isInstallable ? install() : setShowIOSGuide(true))}
                  className="w-full min-h-[44px] rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>{tr(lang, 'install_app')}</span>
                </button>
              )}

              {canDownloadSingleHtml && (
                <button
                  type="button"
                  disabled={downloadingHtml}
                  onClick={handleDownloadSingleHtml}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-emerald-700/40 dark:border-amber-400/40 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-amber-300 font-semibold text-xs flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {downloadingHtml ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <FileCode2 className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {downloadingHtml
                      ? lang === 'bn'
                        ? 'ডাউনলোড হচ্ছে...'
                        : 'Preparing...'
                      : lang === 'bn'
                      ? 'সব ফাইলসহ index.html ডাউনলোড'
                      : 'Download Single index.html'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Super Admin Quick Logo Upload Modal (PC vs Mobile Phone Logo) */}
      {canDownloadSingleHtml && logoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0b1b19] p-5 border border-slate-200 dark:border-emerald-900 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-amber-500" />
                <h3 className="font-display text-base font-bold">
                  {lang === 'bn' ? 'অ্যাপ লোগো পরিবর্তন (সুপার এডমিন)' : 'Change App Logo (Main Super Admin)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLogoModalOpen(false)}
                aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-emerald-950"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900">
              <button
                type="button"
                onClick={() => switchLogoModalTarget('desktop')}
                className={`min-h-[38px] px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  logoTarget === 'desktop'
                    ? 'bg-emerald-800 text-white dark:bg-amber-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Monitor className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'bn' ? 'পিসি / মেইন লোগো' : 'PC / Main Logo'}</span>
              </button>
              <button
                type="button"
                onClick={() => switchLogoModalTarget('mobile')}
                className={`min-h-[38px] px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  logoTarget === 'mobile'
                    ? 'bg-emerald-800 text-white dark:bg-amber-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'bn' ? 'ফোন ভার্সন লোগো' : 'Phone Logo'}</span>
              </button>
            </div>

            <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900">
              <img
                src={
                  logoTarget === 'mobile'
                    ? draftLogoUrl.trim() || mobileLogoSrc
                    : draftLogoUrl.trim() || desktopLogoSrc
                }
                alt={siteSettings.appName || 'Amader Market'}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (e.currentTarget.src !== DEFAULT_BRAND_LOGO) {
                    e.currentTarget.src = DEFAULT_BRAND_LOGO;
                  }
                }}
                className="w-16 h-16 rounded-2xl object-cover border border-amber-500/40 shrink-0 bg-white dark:bg-[#0b1b19]"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {logoTarget === 'mobile'
                    ? lang === 'bn'
                      ? 'ফোন ভার্সনের আলাদা লোগো'
                      : 'Mobile Phone Logo Only'
                    : lang === 'bn'
                    ? 'পিসি / ডেস্কটপ ও মেইন লোগো'
                    : 'PC / Desktop & Default Logo'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {logoTarget === 'mobile'
                    ? lang === 'bn'
                      ? 'এখানে আপলোড করলে শুধু ফোনের ভার্সনে দেখাবে — পিসি ভার্সনে দেখাবে না।'
                      : 'Displays ONLY on mobile phones — hidden on PC/desktop.'
                    : lang === 'bn'
                    ? 'পিসি ভার্সনে দেখাবে (এবং ফোন লোগো আলাদা না দিলে ফোনেও ফলোব্যাক হিসেবে দেখাবে)।'
                    : 'Shown on desktop PC (and mobile fallback if no phone logo is set).'}
                </p>
              </div>
            </div>

            <label className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors">
              {uploadingLogo ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>
                {uploadingLogo
                  ? lang === 'bn'
                    ? 'আপলোড হচ্ছে...'
                    : 'Uploading...'
                  : logoTarget === 'mobile'
                  ? lang === 'bn'
                    ? 'গ্যালারি থেকে ফোন লোগো আপলোড করুন'
                    : 'Upload Phone Logo from Device'
                  : lang === 'bn'
                  ? 'গ্যালারি থেকে পিসি/মেইন লোগো আপলোড করুন'
                  : 'Upload PC / Main Logo from Device'}
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingLogo || savingLogo}
                onChange={handleLogoFileUpload}
                className="hidden"
              />
            </label>

            <div className="space-y-2">
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'অথবা সরাসরি ছবির URL দিন' : 'Or Paste Direct Logo Image URL'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={draftLogoUrl}
                  onChange={(e) => setDraftLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs"
                />
                <button
                  type="button"
                  disabled={savingLogo || uploadingLogo}
                  onClick={() => handleSaveLogoUrl(draftLogoUrl)}
                  className="h-10 px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 disabled:opacity-60"
                >
                  {savingLogo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{lang === 'bn' ? 'সেভ' : 'Save'}</span>
                </button>
              </div>
            </div>

            {logoStatus && (
              <div
                className={`px-3 py-2 rounded-xl text-xs font-medium ${
                  logoStatus.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                }`}
              >
                {logoStatus.text}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={savingLogo || uploadingLogo}
                onClick={async () => {
                  setDraftLogoUrl('');
                  await handleSaveLogoUrl('');
                }}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-emerald-900 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-emerald-950/60 disabled:opacity-60"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {logoTarget === 'mobile'
                    ? lang === 'bn'
                      ? 'ফোন লোগো মুছুন'
                      : 'Clear Phone Logo'
                    : lang === 'bn'
                    ? 'ডিফল্ট লোগো'
                    : 'Reset Default'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setLogoModalOpen(false)}
                className="min-h-[38px] px-4 rounded-xl bg-slate-100 dark:bg-emerald-950 text-xs font-semibold"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* iOS Safari Install Guide Modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0b1b19] p-6 border border-slate-200 dark:border-emerald-900 shadow-2xl">
            <h3 className="font-display text-lg font-bold">
              {lang === 'bn' ? 'iPhone / iPad-এ ইনস্টল করুন' : 'Install on iPhone / iPad'}
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {lang === 'bn'
                ? '১. Safari ব্রাউজারের Share বাটনে ট্যাপ করুন।\n২. নিচে স্ক্রল করে Add to Home Screen সিলেক্ট করুন।'
                : '1. Tap the Share button in Safari.\n2. Scroll down and tap Add to Home Screen.'}
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 font-semibold text-sm"
            >
              {lang === 'bn' ? 'বুঝেছি' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
