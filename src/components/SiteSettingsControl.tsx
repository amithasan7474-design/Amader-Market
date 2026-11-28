import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  ExternalLink,
  FolderTree,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  Megaphone,
  MessageCircle,
  Monitor,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { db, ref, set } from '../services/firebase';
import type { Coupon, LangCode, SiteSettings, ThemeMode } from '../types/marketplace';
import {
  DEFAULT_BRAND_LOGO,
  DEFAULT_TELECOM_CATEGORIES,
  getCategoryLabel,
  getPaymentAccountTypeLabel,
  getTelecomCategoryLabel,
  resolveBrandLogo,
  resolveMobileBrandLogo,
  THEME_PRESETS,
} from '../utils/i18n';
import { uploadImageFile } from '../utils/imageUpload';
import { useConfirm } from './ConfirmProvider';

interface SiteSettingsControlProps {
  siteSettings: SiteSettings;
  isMainSuperAdmin: boolean;
  lang: LangCode;
  onPreviewTheme?: (theme: ThemeMode) => void;
  onThemeSaved?: (theme: ThemeMode) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type SettingsSectionTab = 'general' | 'appearance' | 'payments' | 'categories' | 'marketing' | 'all';

const CRITICAL_SWITCHES: (keyof SiteSettings)[] = [
  'maintenance',
  'registration',
  'enableWallet',
  'enableStaffSuperAdminChat',
  'showHeroCard',
  'enableDedicatedStore',
  'showFooter',
  'showFloatingWhatsapp',
  'showControlExternalLink',
];

export const SiteSettingsControl: React.FC<SiteSettingsControlProps> = ({
  siteSettings,
  isMainSuperAdmin,
  lang,
  onPreviewTheme,
  onThemeSaved,
  onNotify,
}) => {
  const confirm = useConfirm();
  const [form, setForm] = useState<SiteSettings>({
    ...siteSettings,
    enableCampaign11:
      siteSettings.campaign11V2Enabled === true ? siteSettings.enableCampaign11 !== false : true,
    showControlExternalLink: siteSettings.showControlExternalLink !== false,
  });
  const [sectionTab, setSectionTab] = useState<SettingsSectionTab>('general');
  const [searchQuery, setSearchQuery] = useState('');
  const [newCat, setNewCat] = useState('');
  const [newTelecomCat, setNewTelecomCat] = useState('');
  const [newAdImg, setNewAdImg] = useState('');
  const [newAdLink, setNewAdLink] = useState('');
  const [newPcAdImg, setNewPcAdImg] = useState('');
  const [newPcAdLink, setNewPcAdLink] = useState('');
  const [newCoupon, setNewCoupon] = useState<Coupon>({
    code: '',
    discount: 10,
    type: 'percent',
    minAmount: 0,
  });
  const [saving, setSaving] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<
    'logo' | 'mobileLogo' | 'footerLogo' | 'banner' | 'pcBanner' | null
  >(null);

  const hasUnsavedChanges = useMemo(() => {
    try {
      return JSON.stringify(form) !== JSON.stringify(siteSettings);
    } catch {
      return false;
    }
  }, [form, siteSettings]);

  const handleSettingsImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'logo' | 'mobileLogo' | 'footerLogo' | 'banner' | 'pcBanner'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (
      (target === 'logo' || target === 'mobileLogo' || target === 'pcBanner') &&
      !isMainSuperAdmin
    ) {
      onNotify(
        lang === 'bn'
          ? 'শুধুমাত্র মেইন সুপার এডমিন এটি পরিবর্তন করতে পারবেন!'
          : 'Only Main Super Admin can manage this asset!',
        'error'
      );
      return;
    }
    setUploadingTarget(target);
    try {
      const res = await uploadImageFile(file, form.imgbbApiKey);
      if (target === 'logo') {
        setForm((prev) => ({ ...prev, logo: res.url }));
        onNotify(lang === 'bn' ? 'পিসি / মেইন লোগো আপলোড হয়েছে (সেভ করুন)!' : 'Logo uploaded (save changes)!', 'success');
      } else if (target === 'mobileLogo') {
        setForm((prev) => ({ ...prev, mobileLogo: res.url }));
        onNotify(
          lang === 'bn'
            ? 'ফোন ভার্সনের লোগো আপলোড হয়েছে (সেভ করুন)!'
            : 'Phone logo uploaded (save changes)!',
          'success'
        );
      } else if (target === 'footerLogo') {
        setForm((prev) => ({ ...prev, footerLogo: res.url, footerCustomized: true }));
        onNotify(lang === 'bn' ? 'ছবি আপলোড হয়েছে (সেভ করুন)!' : 'Image uploaded!', 'success');
      } else if (target === 'pcBanner') {
        setForm((prev) => ({
          ...prev,
          pcAds: [
            ...(prev.pcAds || []),
            { image: res.url, link: newPcAdLink.trim(), active: true, targetDevice: 'desktop' },
          ],
        }));
        setNewPcAdImg('');
        setNewPcAdLink('');
        onNotify(
          lang === 'bn'
            ? 'পিসি ভার্সনের ব্যানার যোগ হয়েছে! কার্যকর করতে "সব সেটিংস সেভ করুন" চাপুন।'
            : 'Desktop banner added! Click Save All Changes to apply.',
          'success'
        );
      } else {
        setNewAdImg(res.url);
        onNotify(lang === 'bn' ? 'ছবি আপলোড হয়েছে (সেভ করুন)!' : 'Image uploaded!', 'success');
      }
    } catch {
      onNotify(lang === 'bn' ? 'ছবি আপলোড ব্যর্থ।' : 'Upload failed.', 'error');
    } finally {
      setUploadingTarget(null);
    }
  };

  const toggle = async (key: keyof SiteSettings) => {
    if (CRITICAL_SWITCHES.includes(key) && !isMainSuperAdmin) {
      onNotify(
        lang === 'bn'
          ? 'এই বিশেষ সেটিংস শুধুমাত্র মেইন সুপার এডমিন পরিবর্তন করতে পারবেন!'
          : 'Only Main Super Admin can change critical settings!',
        'error'
      );
      return;
    }
    if (CRITICAL_SWITCHES.includes(key)) {
      const ok = await confirm({
        title: lang === 'bn' ? 'গুরুত্বপূর্ণ সিস্টেম সুইচ' : 'Critical System Switch',
        message:
          lang === 'bn'
            ? `আপনি কি "${String(key)}" সেটিংসটি পরিবর্তন করতে চান?`
            : `Are you sure you want to toggle "${String(key)}"?`,
        tone: 'warning',
      });
      if (!ok) return;
    }
    if (
      key === 'enableStaffSuperAdminChat' ||
      key === 'showHeroCard' ||
      key === 'enableDedicatedStore' ||
      key === 'showFooter' ||
      key === 'showFloatingWhatsapp' ||
      key === 'showControlExternalLink'
    ) {
      const nextVal = form[key] === false;
      setForm((prev) => ({ ...prev, [key]: nextVal }));
      return;
    }
    setForm((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSaveAll = async () => {
    const ok = await confirm({
      title: lang === 'bn' ? 'সেটিংস সেভ কনফার্মেশন' : 'Save Website Settings?',
      message:
        lang === 'bn'
          ? 'আপনি কি ওয়েবসাইটের সব পরিবর্তিত সেটিংস লাইভে সেভ ও কার্যকর করতে চান?'
          : 'Are you sure you want to save and apply all website settings to the live site?',
      tone: 'primary',
    });
    if (!ok) return;
    setSaving(true);
    try {
      // Protect critical fields if saved by Assistant Super Admin
      const payloadToSave: SiteSettings = isMainSuperAdmin
        ? { ...form, campaign11V2Enabled: true, footerCustomized: true }
        : {
            ...form,
            campaign11V2Enabled: true,
            maintenance: siteSettings.maintenance,
            registration: siteSettings.registration,
            enableWallet: siteSettings.enableWallet,
            enableStaffSuperAdminChat: siteSettings.enableStaffSuperAdminChat,
            showHeroCard: siteSettings.showHeroCard,
            enableDedicatedStore: siteSettings.enableDedicatedStore,
            showControlExternalLink: siteSettings.showControlExternalLink,
            controlExternalUrl: siteSettings.controlExternalUrl,
            advanceBkash: siteSettings.advanceBkash,
            advanceBkashType: siteSettings.advanceBkashType,
            advanceNagad: siteSettings.advanceNagad,
            advanceNagadType: siteSettings.advanceNagadType,
            advanceRocket: siteSettings.advanceRocket,
            advanceRocketType: siteSettings.advanceRocketType,
            enableSslcommerz: siteSettings.enableSslcommerz,
            sslcommerzStoreLabel: siteSettings.sslcommerzStoreLabel,
            sellerCommissionPercent: siteSettings.sellerCommissionPercent,
            storeBkash: siteSettings.storeBkash,
            storeBkashType: siteSettings.storeBkashType,
            storeNagad: siteSettings.storeNagad,
            storeNagadType: siteSettings.storeNagadType,
            mainSuperAdminSupportPhone: siteSettings.mainSuperAdminSupportPhone,
            imgbbApiKey: siteSettings.imgbbApiKey,
            storeActivationFee: siteSettings.storeActivationFee,
            telecomCategories: siteSettings.telecomCategories,
            defaultTheme: siteSettings.defaultTheme,
            footerLogo: siteSettings.footerLogo,
            footerTitle: siteSettings.footerTitle,
            footerSubtitle: siteSettings.footerSubtitle,
            footerSubtitleEn: siteSettings.footerSubtitleEn,
            footerDesc: siteSettings.footerDesc,
            footerDescEn: siteSettings.footerDescEn,
            digitalLoginWarning: siteSettings.digitalLoginWarning,
            digitalLoginWarningEn: siteSettings.digitalLoginWarningEn,
            facebook: siteSettings.facebook,
            youtube: siteSettings.youtube,
            contactEmail: siteSettings.contactEmail,
            contactPhone: siteSettings.contactPhone,
            adminWaNumber: siteSettings.adminWaNumber,
            footerCopyright: siteSettings.footerCopyright,
            footerCredit: siteSettings.footerCredit,
            showFooter: siteSettings.showFooter,
            showFloatingWhatsapp: siteSettings.showFloatingWhatsapp,
            footerCustomized: siteSettings.footerCustomized,
            logo: siteSettings.logo,
            mobileLogo: siteSettings.mobileLogo,
            pcAds: siteSettings.pcAds,
            appName: siteSettings.appName,
          };

      await set(ref(db, 'settings'), payloadToSave);
      if (isMainSuperAdmin && payloadToSave.defaultTheme) {
        onThemeSaved?.(payloadToSave.defaultTheme);
      }
      onNotify(
        lang === 'bn'
          ? 'ওয়েবসাইটের সকল সেটিংস সফলভাবে আপডেট হয়েছে!'
          : 'All live website settings saved!',
        'success'
      );
    } catch {
      onNotify(lang === 'bn' ? 'সেভ করতে সমস্যা হয়েছে।' : 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const matchesBlock = (keywords: string) => !q || keywords.toLowerCase().includes(q);
  const showGroup = (tabId: Exclude<SettingsSectionTab, 'all'>, keywords: string) =>
    q ? matchesBlock(keywords) : sectionTab === 'all' || sectionTab === tabId;

  const sectionTabs: { id: SettingsSectionTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'general',
      label: lang === 'bn' ? 'সাধারণ ও ফিচার' : 'General & Features',
      icon: <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'appearance',
      label: lang === 'bn' ? 'থিম, ফুটার ও WhatsApp' : 'Theme, Footer & WhatsApp',
      icon: <Palette className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'payments',
      label: lang === 'bn' ? 'পেমেন্ট ও সাপোর্ট' : 'Payments & Support',
      icon: <Wallet className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'categories',
      label: lang === 'bn' ? 'ক্যাটাগরি ও টেলিকম' : 'Categories',
      icon: <FolderTree className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'marketing',
      label: lang === 'bn' ? 'ব্যানার ও কুপন' : 'Banners & Coupons',
      icon: <Megaphone className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'all',
      label: lang === 'bn' ? 'সব দেখুন' : 'View All',
      icon: <Layers className="w-3.5 h-3.5 shrink-0" />,
    },
  ];

  const criticalItems: { key: keyof SiteSettings; label: string; hint: string }[] = [
    {
      key: 'showHeroCard',
      label: lang === 'bn' ? 'হোম হিরো কার্ড (ওয়েলকাম ব্যানার)' : 'Home Hero Welcome Card',
      hint:
        lang === 'bn'
          ? 'হোম পেজের উপরের বড় ওয়েলকাম ব্যানার দেখাবে'
          : 'Shows the top welcome banner on the home screen',
    },
    {
      key: 'enableDedicatedStore',
      label: lang === 'bn' ? 'স্টোর অ্যাক্টিভেশন সিস্টেম' : 'Store Activation System',
      hint:
        lang === 'bn'
          ? 'সেলাররা নিজস্ব স্টোর খোলার আবেদন করতে পারবে'
          : 'Enables dedicated seller store activation flow',
    },
    {
      key: 'maintenance',
      label: lang === 'bn' ? 'মেইনটেনেন্স মোড' : 'Maintenance Mode',
      hint:
        lang === 'bn'
          ? 'চালু করলে সাধারণ ভিজিটররা সাইটে প্রবেশ করতে পারবে না'
          : 'Temporarily pauses public access during updates',
    },
    {
      key: 'registration',
      label: lang === 'bn' ? 'ইউজার রেজিস্ট্রেশন' : 'Registration Open',
      hint:
        lang === 'bn'
          ? 'নতুন ইউজাররা সাইন-আপ করে একাউন্ট খুলতে পারবে'
          : 'Allows new visitors to register accounts',
    },
    {
      key: 'enableWallet',
      label: lang === 'bn' ? 'ওয়ালেট ও উইথড্র সিস্টেম' : 'Wallet System',
      hint:
        lang === 'bn'
          ? 'সেলার ও পার্টনারদের ব্যালেন্স ও টাকা তোলার সুবিধা'
          : 'Enables seller wallet balances and withdrawals',
    },
    {
      key: 'enableStaffSuperAdminChat',
      label: lang === 'bn' ? 'স্টাফ → সুপার এডমিন ডিরেক্ট মেসেজ' : 'Staff-to-Super-Admin Direct Chat',
      hint:
        lang === 'bn'
          ? 'এডমিন ও সেলাররা সরাসরি সুপার এডমিনকে মেসেজ পাঠাতে পারবে'
          : 'Allows staff to directly message Main Super Admin',
    },
    {
      key: 'showFloatingWhatsapp',
      label: lang === 'bn' ? 'ভাসমান WhatsApp কল বাটন' : 'Floating WhatsApp Call Button',
      hint:
        lang === 'bn'
          ? 'স্ক্রিনের উপর ভাসমান WhatsApp আইকন চালু/বন্ধ করবে'
          : 'Toggles the draggable floating WhatsApp icon site-wide',
    },
    {
      key: 'showControlExternalLink',
      label: lang === 'bn' ? 'কন্ট্রোল প্যানেল এক্সটার্নাল লিংক বাটন (↗)' : 'Control Header External Link Button (↗)',
      hint:
        lang === 'bn'
          ? 'সাইট সেটিংস বাটনের পাশের লিংক আইকন চালু/বন্ধ করবে'
          : 'Shows or hides the external link button next to Site Settings',
    },
  ];

  const generalFeatureItems: { key: keyof SiteSettings; label: string; hint: string }[] = [
    {
      key: 'enableCOD',
      label: lang === 'bn' ? 'ক্যাশ অন ডেলিভারি' : 'Global COD',
      hint:
        lang === 'bn'
          ? 'পণ্য হাতে পেয়ে টাকা দেওয়ার অপশন চালু'
          : 'Allow Cash on Delivery at checkout',
    },
    {
      key: 'enableAdvance',
      label: lang === 'bn' ? 'অগ্রিম পেমেন্ট (bKash/Nagad)' : 'Global Advance',
      hint:
        lang === 'bn'
          ? 'অর্ডারের সময় বিকাশ/নগদ অগ্রিম পেমেন্ট চালু'
          : 'Allow mobile banking advance payment',
    },
    {
      key: 'enableFlashSale',
      label: lang === 'bn' ? 'ফ্ল্যাশ সেল' : 'Flash Sale',
      hint:
        lang === 'bn'
          ? 'সীমিত সময়ের স্পেশাল ডিসকাউন্ট সেকশন'
          : 'Display Flash Sale deals on storefront',
    },
    {
      key: 'enableCampaign11',
      label: lang === 'bn' ? '১১.১১ ক্যাম্পেইন' : '11.11 Campaign',
      hint:
        lang === 'bn'
          ? 'কাউন্টডাউন টাইমারসহ মেগা অফার সেকশন'
          : 'Show 11.11 mega campaign countdown deals',
    },
    {
      key: 'enableTelecomSection',
      label: lang === 'bn' ? 'টেলিকম ও সিম সেকশন' : 'Telecom Section',
      hint:
        lang === 'bn'
          ? 'ভিআইপি সিম ও টেলিকম অফার ট্যাব প্রদর্শন'
          : 'Show Telecom & VIP SIM offers',
    },
    {
      key: 'enableWifiCardSection',
      label: lang === 'bn' ? 'Wi-Fi Bazar Card সেকশন' : 'Wi-Fi Bazar Card Section',
      hint:
        lang === 'bn'
          ? 'হোম পেজে অটোমেটেড Wi-Fi Bazar Card শোরুম দেখান'
          : 'Show Wi-Fi Bazar Card showcase on Home',
    },
    {
      key: 'noticeActive',
      label: lang === 'bn' ? 'নোটিশ টিকার' : 'Notice Ticker',
      hint:
        lang === 'bn'
          ? 'হোম পেজের উপরে চলমান ঘোষণা বার দেখাবে'
          : 'Display scrolling announcement ticker bar',
    },
    {
      key: 'topSloganActive',
      label: lang === 'bn' ? 'টপ স্লোগান' : 'Top Slogan',
      hint:
        lang === 'bn'
          ? 'হেডারের পাশে সংক্ষিপ্ত ব্র্যান্ড স্লোগান'
          : 'Show tagline text in top area',
    },
    {
      key: 'autoShuffleActive',
      label: lang === 'bn' ? 'অটো শাফল (প্রোডাক্ট রোটেশন)' : 'Auto Shuffle',
      hint:
        lang === 'bn'
          ? 'নির্দিষ্ট সেকেন্ড পরপর প্রোডাক্ট অটো পরিবর্তন'
          : 'Automatically rotate featured products',
    },
  ];

  const renderToggleSwitch = (active: boolean) => (
    <span className="inline-flex items-center gap-2 shrink-0">
      <span
        className={`w-10 h-5 rounded-full p-0.5 flex items-center transition-colors ${
          active
            ? 'bg-emerald-600 dark:bg-amber-500 justify-end'
            : 'bg-slate-300 dark:bg-slate-700 justify-start'
        }`}
      >
        <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
      </span>
      <span
        className={`font-mono-num text-[11px] font-bold w-7 text-right ${
          active ? 'text-emerald-700 dark:text-amber-300' : 'text-slate-400'
        }`}
      >
        {active ? 'ON' : 'OFF'}
      </span>
    </span>
  );

  const anySectionMatches =
    !q ||
    showGroup('general', 'hero maintenance registration wallet chat whatsapp cod advance flash 11.11 telecom notice slogan shuffle logo app name timer api imgbb store activation fee external link url live site') ||
    showGroup('appearance', 'theme dark light emerald slate footer logo title subtitle notice facebook youtube email phone copyright credit whatsapp button number') ||
    showGroup('payments', 'bkash nagad payment store activation fee contact phone whatsapp support assistant super admin imgbb api key') ||
    showGroup('categories', 'category categories telecom operator robi grameenphone banglalink airtel teletalk skitto sim') ||
    showGroup('marketing', 'banner ad ads pc desktop mobile coupon promo discount');

  return (
    <div className="space-y-5">
      {/* Modern Sticky-Style Command Bar */}
      <div className="bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              {lang === 'bn' ? 'স্মার্ট ওয়েবসাইট সেটিংস' : 'Smart Website Settings'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'bn'
                ? 'সহজ ক্যাটাগরি বেছে নিন বা নাম লিখে সার্চ করুন — পরিবর্তন করে নিচে বা উপরে "সেভ করুন" চাপুন।'
                : 'Pick a category or search any setting below — save changes when ready.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {hasUnsavedChanges && (
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                {lang === 'bn' ? 'অসংরক্ষিত পরিবর্তন আছে' : 'Unsaved changes'}
              </span>
            )}
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving
                  ? lang === 'bn'
                    ? 'সেভ হচ্ছে...'
                    : 'Saving...'
                  : lang === 'bn'
                  ? 'সব সেটিংস সেভ করুন'
                  : 'Save All Changes'}
              </span>
            </button>
          </div>
        </div>

        {/* Instant Settings Search + Section Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 pt-1 border-t border-slate-100 dark:border-emerald-950/70">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'সেটিংস খুঁজুন (বিকাশ, থিম, লোগো, হোয়াটসঅ্যাপ, কুপন...)'
                  : 'Search settings (bKash, theme, logo, WhatsApp, coupon...)'
              }
              className="w-full h-11 pl-10 pr-9 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={lang === 'bn' ? 'সার্চ মুছুন' : 'Clear search'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg hover:bg-slate-200 dark:hover:bg-emerald-900/50 flex items-center justify-center text-slate-500"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {!q && (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {sectionTabs.map((st) => {
                const active = sectionTab === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSectionTab(st.id)}
                    className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                      active
                        ? 'bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950'
                        : 'bg-slate-100 dark:bg-[#071312] text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-emerald-950/50'
                    }`}
                  >
                    {st.icon}
                    <span>{st.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {!isMainSuperAdmin && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/70 dark:border-amber-900/60 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2.5">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            {lang === 'bn'
              ? 'সহকারী সুপার এডমিন মোড: সাধারণ সেটিংস, ব্যানার, ক্যাটাগরি ও কুপন পরিবর্তন করতে পারবেন। গুরুত্বপূর্ণ সিস্টেম সুইচ, থিম, ফুটার ও পেমেন্ট নাম্বার শুধুমাত্র মেইন সুপার এডমিনের জন্য সংরক্ষিত।'
              : 'Assistant Super Admin mode: General settings, banners, categories & coupons are editable. Critical switches, theme, footer & payment numbers are locked to Main Super Admin only.'}
          </span>
        </div>
      )}

      {!anySectionMatches && (
        <div className="bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold">
            {lang === 'bn'
              ? `"${searchQuery}" এর জন্য কোনো সেটিংস পাওয়া যায়নি`
              : `No settings matched "${searchQuery}"`}
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="min-h-[40px] px-4 rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-semibold"
          >
            {lang === 'bn' ? 'সার্চ রিসেট করুন' : 'Reset Search'}
          </button>
        </div>
      )}

      {/* SECTION: GENERAL & FEATURES */}
      {showGroup(
        'general',
        'general app name logo slogan notice ticker 11.11 campaign timer shuffle auto-rotate flash sale cod advance telecom wallet maintenance registration hero store activation imgbb api key external link url live site'
      ) && (
        <div className="space-y-5">
          {/* App Identity, Notice & Campaign */}
          <div className="bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-emerald-950/70 pb-3">
              <div>
                <h3 className="font-display font-bold text-sm sm:text-base">
                  {lang === 'bn'
                    ? '১. ওয়েবসাইট পরিচিতি, নোটিশ ও ১১.১১ ক্যাম্পেইন'
                    : '1. Store Identity, Notice & 11.11 Campaign'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'নাম, উপরের লোগো, নোটিশ বার ও প্রোডাক্ট অটো-চেঞ্জ সময় এখান থেকে ঠিক করুন।'
                    : 'Configure brand name, top logo, announcement ticker & rotation interval.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'অ্যাপ / ওয়েবসাইটের নাম' : 'App / Website Name'}
                </label>
                <input
                  type="text"
                  value={form.appName || ''}
                  onChange={(e) => setForm({ ...form, appName: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'টপ স্লোগান (বাংলা / মূল)' : 'Top Slogan (Primary)'}
                </label>
                <input
                  type="text"
                  value={form.topSloganText || ''}
                  onChange={(e) => setForm({ ...form, topSloganText: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn'
                    ? 'টপ স্লোগান (ইংরেজি — খালি রাখলে অটো অনুবাদ)'
                    : 'Top Slogan (English Override — Auto if blank)'}
                </label>
                <input
                  type="text"
                  value={form.topSloganTextEn || ''}
                  onChange={(e) => setForm({ ...form, topSloganTextEn: e.target.value })}
                  placeholder={lang === 'bn' ? 'ঐচ্ছিক ইংরেজি স্লোগান' : 'Optional custom English slogan'}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'নোটিশ টিকার টেক্সট (বাংলা / মূল)' : 'Notice Ticker Text (Primary)'}
                </label>
                <input
                  type="text"
                  value={form.noticeText || ''}
                  onChange={(e) => setForm({ ...form, noticeText: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn'
                    ? 'নোটিশ টিকার (ইংরেজি — খালি রাখলে অটো অনুবাদ)'
                    : 'Notice Ticker (English Override — Auto if blank)'}
                </label>
                <input
                  type="text"
                  value={form.noticeTextEn || ''}
                  onChange={(e) => setForm({ ...form, noticeTextEn: e.target.value })}
                  placeholder={lang === 'bn' ? 'খালি রাখলে বাংলা থেকে অটো ইংরেজি হবে' : 'Auto-translated if left blank'}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? '১১.১১ ক্যাম্পেইন শিরোনাম (মূল)' : '11.11 Campaign Title (Primary)'}
                </label>
                <input
                  type="text"
                  value={form.campaign11Title || ''}
                  onChange={(e) => setForm({ ...form, campaign11Title: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn'
                    ? '১১.১১ ক্যাম্পেইন শিরোনাম (ইংরেজি — ঐচ্ছিক)'
                    : '11.11 Campaign Title (English Override)'}
                </label>
                <input
                  type="text"
                  value={form.campaign11TitleEn || ''}
                  onChange={(e) => setForm({ ...form, campaign11TitleEn: e.target.value })}
                  placeholder="11.11 Mega Campaign"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'কত সেকেন্ড পরপর প্রোডাক্ট অটো-চেঞ্জ হবে?' : 'Product Auto-Rotate Interval'}
                </label>
                <select
                  value={Number(form.autoShuffleSeconds) || 15}
                  disabled={form.autoShuffleActive === false}
                  onChange={(e) => setForm({ ...form, autoShuffleSeconds: Number(e.target.value) })}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-semibold disabled:opacity-50"
                >
                  <option value={10}>{lang === 'bn' ? '১০ সেকেন্ড পরপর (10s)' : 'Every 10 Seconds'}</option>
                  <option value={15}>{lang === 'bn' ? '১৫ সেকেন্ড পরপর (15s)' : 'Every 15 Seconds'}</option>
                  <option value={30}>{lang === 'bn' ? '৩০ সেকেন্ড পরপর (30s)' : 'Every 30 Seconds'}</option>
                  <option value={60}>{lang === 'bn' ? '৬০ সেকেন্ড পরপর (60s)' : 'Every 60 Seconds'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? '১১.১১ ক্যাম্পেইন সময়সীমা (ঘণ্টা)' : '11.11 Campaign Duration (Hours)'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={form.campaign11DurationHours ?? 48}
                    onChange={(e) => setForm({ ...form, campaign11DurationHours: Number(e.target.value) })}
                    className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const hrs = Number(form.campaign11DurationHours) || 48;
                      const ok = await confirm({
                        title: lang === 'bn' ? 'টাইমার রিসেট করবেন?' : 'Reset 11.11 Timer?',
                        message:
                          lang === 'bn'
                            ? `আপনি কি ১১.১১ ক্যাম্পেইন টাইমার ${hrs} ঘণ্টার জন্য রিসেট করতে চান?`
                            : `Reset the 11.11 campaign timer to ${hrs} hours from now?`,
                        tone: 'warning',
                      });
                      if (!ok) return;
                      setForm({ ...form, campaign11EndTime: Date.now() + hrs * 3600000 });
                      onNotify(
                        lang === 'bn'
                          ? `${hrs} ঘণ্টার জন্য ১১.১১ টাইমার সেট হয়েছে (সেভ করুন)`
                          : `11.11 timer set for ${hrs}h (click Save)`,
                        'info'
                      );
                    }}
                    className="px-3 h-10 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    {lang === 'bn' ? 'টাইমার রিসেট' : 'Set Timer'}
                  </button>
                </div>
              </div>
              <div>
                <label className="flex items-center justify-between gap-2 text-xs font-semibold mb-1">
                  <span>
                    {lang === 'bn'
                      ? 'পিসি / মেইন অ্যাপ লোগো (লিংক বা আপলোড)'
                      : 'PC / Main App Logo (URL or Upload)'}
                  </span>
                  {!isMainSuperAdmin && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400">
                      <Lock className="w-3 h-3" />
                      {lang === 'bn' ? 'মেইন সুপার এডমিন' : 'Main Super Admin'}
                    </span>
                  )}
                </label>
                <div className="flex items-center gap-2">
                  <img
                    src={resolveBrandLogo(form.logo)}
                    alt={form.appName || 'Amader Market'}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      if (e.currentTarget.src !== DEFAULT_BRAND_LOGO) {
                        e.currentTarget.src = DEFAULT_BRAND_LOGO;
                      }
                    }}
                    className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-emerald-900 shrink-0 bg-white dark:bg-[#071312]"
                  />
                  <input
                    type="text"
                    disabled={!isMainSuperAdmin}
                    value={form.logo && form.logo === DEFAULT_BRAND_LOGO ? '' : form.logo || ''}
                    placeholder={lang === 'bn' ? 'পিসি / মেইন লোগো লিংক বা আপলোড' : 'Desktop logo URL or upload'}
                    onChange={(e) => setForm({ ...form, logo: e.target.value })}
                    className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
                  />
                  {isMainSuperAdmin && (
                    <label className="h-10 px-3 rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0">
                      {uploadingTarget === 'logo' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>{lang === 'bn' ? 'আপলোড' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleSettingsImageUpload(e, 'logo')}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div>
                <label className="flex items-center justify-between gap-2 text-xs font-semibold mb-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-emerald-700 dark:text-amber-400" />
                    <span>
                      {lang === 'bn'
                        ? 'ফোন ভার্সন লোগো (শুধু ফোনে দেখাবে — পিসিতে নয়)'
                        : 'Phone Version Logo (Mobile Only — Hidden on PC)'}
                    </span>
                  </span>
                  {!isMainSuperAdmin && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400">
                      <Lock className="w-3 h-3" />
                      {lang === 'bn' ? 'মেইন সুপার এডমিন' : 'Main Super Admin'}
                    </span>
                  )}
                </label>
                <div className="flex items-center gap-2">
                  <img
                    src={resolveMobileBrandLogo(form)}
                    alt={`${form.appName || 'Amader Market'} Mobile`}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      if (e.currentTarget.src !== DEFAULT_BRAND_LOGO) {
                        e.currentTarget.src = DEFAULT_BRAND_LOGO;
                      }
                    }}
                    className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-emerald-900 shrink-0 bg-white dark:bg-[#071312]"
                  />
                  <input
                    type="text"
                    disabled={!isMainSuperAdmin}
                    value={form.mobileLogo || ''}
                    placeholder={
                      lang === 'bn'
                        ? 'ফোন লোগো URL (খালি রাখলে মেইন লোগো দেখাবে)'
                        : 'Mobile logo URL (uses main logo if blank)'
                    }
                    onChange={(e) => setForm({ ...form, mobileLogo: e.target.value })}
                    className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
                  />
                  {isMainSuperAdmin && (
                    <>
                      <label className="h-10 px-3 rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0">
                        {uploadingTarget === 'mobileLogo' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        <span>{lang === 'bn' ? 'আপলোড' : 'Upload'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleSettingsImageUpload(e, 'mobileLogo')}
                          className="hidden"
                        />
                      </label>
                      {form.mobileLogo && (
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, mobileLogo: '' })}
                          title={lang === 'bn' ? 'ফোন লোগো মুছুন' : 'Clear mobile logo'}
                          className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-emerald-900 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* General Feature Switches */}
          <div className="bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-2xl p-5 space-y-3">
            <div>
              <h3 className="font-display font-bold text-sm sm:text-base">
                {lang === 'bn' ? '২. সাধারণ ফিচার ও ক্যাম্পেইন সুইচ' : '2. General Feature Switches'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'এক ক্লিকে যেকোনো ফিচার চালু বা বন্ধ করুন এবং উপরে গিয়ে সেভ করুন।'
                  : 'Tap any switch to enable or pause a storefront feature.'}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {generalFeatureItems.map((item) => {
                const active =
                  item.key === 'autoShuffleActive' || item.key === 'enableWifiCardSection'
                    ? form[item.key] !== false
                    : Boolean(form[item.key]);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggle(item.key)}
                    className={`min-h-[56px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                      active
                        ? 'bg-emerald-50/80 border-emerald-600/80 text-emerald-950 dark:bg-emerald-950/50 dark:border-amber-400/70 dark:text-amber-100'
                        : 'bg-slate-50 border-slate-200 text-slate-600 dark:bg-[#071312] dark:border-emerald-950 dark:text-slate-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.label}</div>
                      <div className="text-[11px] opacity-75 truncate mt-0.5">{item.hint}</div>
                    </div>
                    {renderToggleSwitch(active)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Super Admin Exclusive Critical Controls */}
          <div className="bg-white dark:bg-[#0d1f1d] border border-amber-300/60 dark:border-amber-500/30 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-sm sm:text-base flex items-center gap-2 text-amber-700 dark:text-amber-300">
                  <Crown className="w-4 h-4" />
                  <span>
                    {lang === 'bn'
                      ? '৩. বিশেষ সিস্টেম কন্ট্রোল (শুধুমাত্র মেইন সুপার এডমিন)'
                      : '3. Critical System Controls (Main Super Admin Only)'}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'ওয়েবসাইটের নিরাপত্তা ও মূল কাঠামোগত সুইচগুলো এখান থেকে নিয়ন্ত্রিত হয়।'
                    : 'Core platform safety, registration, wallet and overlay toggles.'}
                </p>
              </div>
              {!isMainSuperAdmin && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'লক করা' : 'Locked'}</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {criticalItems.map((item) => {
                const active =
                  item.key === 'enableStaffSuperAdminChat' ||
                  item.key === 'showHeroCard' ||
                  item.key === 'enableDedicatedStore' ||
                  item.key === 'showFloatingWhatsapp' ||
                  item.key === 'showControlExternalLink'
                    ? form[item.key] !== false
                    : Boolean(form[item.key]);
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={!isMainSuperAdmin}
                    onClick={() => toggle(item.key)}
                    className={`min-h-[56px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors disabled:opacity-55 ${
                      active
                        ? 'bg-emerald-50/80 border-emerald-600/80 text-emerald-950 dark:bg-emerald-950/50 dark:border-amber-400/70 dark:text-amber-100'
                        : 'bg-slate-50 border-slate-200 text-slate-600 dark:bg-[#071312] dark:border-emerald-950 dark:text-slate-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.label}</div>
                      <div className="text-[11px] opacity-75 truncate mt-0.5">{item.hint}</div>
                    </div>
                    {renderToggleSwitch(active)}
                  </button>
                );
              })}
            </div>

            {/* Dedicated Main Super Admin External Link URL Control */}
            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-300/70 dark:border-amber-800/60 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'bn'
                      ? 'কন্ট্রোল প্যানেল হেডার লিংক বাটনের URL (শুধুমাত্র মেইন সুপার এডমিন)'
                      : 'Control Header Link Button URL (Main Super Admin Only)'}
                  </span>
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-amber-300">
                  {form.showControlExternalLink !== false
                    ? lang === 'bn'
                      ? 'বাটন স্ট্যাটাস: চালু (ON)'
                      : 'Button Status: ON'
                    : lang === 'bn'
                    ? 'বাটন স্ট্যাটাস: বন্ধ (OFF)'
                    : 'Button Status: OFF'}
                </span>
              </div>
              <input
                type="url"
                disabled={!isMainSuperAdmin}
                value={form.controlExternalUrl || ''}
                onChange={(e) => setForm({ ...form, controlExternalUrl: e.target.value })}
                placeholder="https://example.com"
                className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#071312] border border-amber-300 dark:border-amber-800 text-sm disabled:opacity-55"
              />
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'কন্ট্রোল প্যানেলের "Site Settings" বাটনের পাশের ↗ আইকনে ক্লিক করলে সরাসরি এই লিংকে প্রবেশ করবে। খালি রাখলে ডিফল্ট লাইভ ওয়েবসাইট লিংক খুলবে।'
                  : 'Clicking the ↗ icon next to Site Settings opens this target URL directly. Leave blank to open the default live website.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: APPEARANCE (THEME & FOOTER & FLOATING WHATSAPP) */}
      {showGroup(
        'appearance',
        'theme preset dark light emerald slate footer logo title subtitle notice facebook youtube email phone copyright credit whatsapp floating button'
      ) && (
        <div className="space-y-5">
          {/* Main Super Admin Default Website Theme Preset Selector */}
          <div className="bg-white dark:bg-[#0d1f1d] border border-amber-300/60 dark:border-amber-500/30 rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-sm sm:text-base flex items-center gap-2 text-emerald-900 dark:text-amber-300">
                  <Palette className="w-4 h-4" />
                  <span>
                    {lang === 'bn'
                      ? 'ডিফল্ট ওয়েবসাইট থিম সেটিংস (মেইন সুপার এডমিন)'
                      : 'Default Website Theme (Main Super Admin Only)'}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'নতুন ইউজার ও যারা ফ্রন্ট থেকে থিম বদলায়নি তারা এই থিমটি দেখবে। ক্লিক করলেই লাইভ প্রিভিউ দেখতে পারবেন।'
                    : 'Applies to all visitors & users who have not manually switched via the 2-theme front switcher.'}
                </p>
              </div>
              {!isMainSuperAdmin && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'লক করা' : 'Locked'}</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {THEME_PRESETS.map((preset) => {
                const isSelected = (form.defaultTheme || 'dark') === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={!isMainSuperAdmin}
                    onClick={() => {
                      setForm((prev) => ({ ...prev, defaultTheme: preset.id }));
                      onPreviewTheme?.(preset.id);
                    }}
                    className={`p-3 rounded-2xl border text-left flex items-center gap-3 transition-all disabled:opacity-55 ${
                      isSelected
                        ? 'border-emerald-700 bg-emerald-50/80 dark:border-amber-400 dark:bg-emerald-950/60 ring-2 ring-emerald-600/30 dark:ring-amber-400/35'
                        : 'border-slate-200 dark:border-emerald-950 bg-slate-50 dark:bg-[#071312] hover:border-emerald-600/50'
                    }`}
                  >
                    <div
                      className="w-12 h-12 rounded-xl border border-black/15 dark:border-white/15 shrink-0 p-1.5 flex flex-col justify-between overflow-hidden shadow-xs"
                      style={{ backgroundColor: preset.swatchBg }}
                    >
                      <div
                        className="h-2.5 w-full rounded-sm flex items-center justify-between px-1"
                        style={{ backgroundColor: preset.swatchCard }}
                      >
                        <span
                          className="w-2.5 h-1 rounded-full"
                          style={{ backgroundColor: preset.swatchAccent }}
                        />
                        <span className="w-1 h-1 rounded-full bg-current opacity-30" />
                      </div>
                      <div className="flex items-end justify-between gap-1">
                        <div
                          className="h-4 flex-1 rounded-sm"
                          style={{ backgroundColor: preset.swatchCard }}
                        />
                        <span
                          className="w-4 h-3 rounded-sm shrink-0"
                          style={{ backgroundColor: preset.swatchAccent }}
                        />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate">
                        {lang === 'bn' ? preset.labelBn : preset.labelEn}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {lang === 'bn' ? preset.descBn : preset.descEn}
                      </div>
                      {preset.isAdminExtra && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[9px] font-bold">
                          {lang === 'bn' ? 'নতুন থিম' : 'New Preset'}
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-amber-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer, Logo, Social Links & Credit Control (Main Super Admin Only) */}
          <div
            id="footer-settings-card"
            className="bg-white dark:bg-[#0d1f1d] border border-amber-300/60 dark:border-amber-500/30 rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-sm sm:text-base flex items-center gap-2 text-emerald-900 dark:text-amber-300">
                  <Crown className="w-4 h-4 text-amber-500" />
                  <span>
                    {lang === 'bn'
                      ? 'ওয়েবসাইট ফুটার, লোগো, সোশ্যাল লিংক ও WhatsApp (মেইন সুপার এডমিন)'
                      : 'Website Footer, Logo, Social & WhatsApp (Main Super Admin Only)'}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'ওয়েবসাইটের একদম নিচের লোগো, বিবরণ, ফেসবুক/ইউটিউব/ইমেইল/ফোন, কপিরাইট ও ক্রেডিট এখান থেকে পরিবর্তন করুন।'
                    : 'Customize the bottom footer logo, company title, tagline, social links, copyright and credit.'}
                </p>
              </div>
              {!isMainSuperAdmin && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'লক করা' : 'Locked'}</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  ['showFooter', lang === 'bn' ? 'ওয়েবসাইট ফুটার চালু রাখুন' : 'Show Website Footer'],
                  [
                    'showFloatingWhatsapp',
                    lang === 'bn' ? 'ভাসমান WhatsApp কল/চ্যাট বাটন' : 'Floating WhatsApp Button',
                  ],
                ] as [keyof SiteSettings, string][]
              ).map(([key, label]) => {
                const active = form[key] !== false;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!isMainSuperAdmin}
                    onClick={() => toggle(key)}
                    className={`min-h-[48px] px-3.5 py-2 rounded-xl border text-xs font-semibold text-left flex items-center justify-between gap-2 transition-colors disabled:opacity-55 ${
                      active
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-900 dark:bg-emerald-950/60 dark:border-amber-400 dark:text-amber-300'
                        : 'bg-slate-50 border-slate-200 text-slate-500 dark:bg-[#071312] dark:border-emerald-950'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                    {renderToggleSwitch(active)}
                  </button>
                );
              })}
            </div>

            {/* Dedicated WhatsApp Number Control */}
            <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'bn'
                      ? 'WhatsApp কল বাটনের নাম্বার (শুধুমাত্র মেইন সুপার এডমিন)'
                      : 'Floating WhatsApp Number (Main Super Admin Only)'}
                  </span>
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-amber-300">
                  {form.showFloatingWhatsapp !== false
                    ? lang === 'bn'
                      ? 'স্ট্যাটাস: চালু (ON)'
                      : 'Status: ON'
                    : lang === 'bn'
                    ? 'স্ট্যাটাস: বন্ধ (OFF)'
                    : 'Status: OFF'}
                </span>
              </div>
              <input
                type="tel"
                disabled={!isMainSuperAdmin}
                value={form.adminWaNumber || ''}
                onChange={(e) => setForm({ ...form, adminWaNumber: e.target.value })}
                placeholder={lang === 'bn' ? '01XXXXXXXXX বা +8801XXXXXXXXX' : '01XXXXXXXXX or +8801XXXXXXXXX'}
                className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#071312] border border-emerald-300 dark:border-emerald-800 text-sm font-mono-num disabled:opacity-55"
              />
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'ইউজার চাইলে WhatsApp আইকনটি হাত দিয়ে টেনে (Drag করে) স্ক্রিনের যেকোনো জায়গায় রাখতে পারবে। সুইচ বন্ধ করলে পুরো সাইট থেকে বাটনটি হাইড হয়ে যাবে।'
                  : 'Users can freely drag and place the floating WhatsApp icon anywhere on screen. Switching OFF hides it across the entire site.'}
              </p>
            </div>

            {/* Footer Logo preview & upload */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 flex flex-wrap items-center gap-3">
              <img
                src={resolveBrandLogo(form.footerLogo || form.logo)}
                alt={lang === 'bn' ? 'ফুটার লোগো প্রিভিউ' : 'Footer Logo Preview'}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (e.currentTarget.src !== DEFAULT_BRAND_LOGO) {
                    e.currentTarget.src = DEFAULT_BRAND_LOGO;
                  }
                }}
                className="w-14 h-14 rounded-full object-cover border-2 border-emerald-600/40 bg-white shrink-0"
              />
              <div className="flex-1 min-w-[200px] space-y-1.5">
                <label className="block text-xs font-semibold">
                  {lang === 'bn'
                    ? 'ফুটার গোল লোগো (ডিফল্ট: অ্যাপ লোগো / কাস্টম URL বা আপলোড)'
                    : 'Footer Circle Logo (Default: App Logo / URL or Upload)'}
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    disabled={!isMainSuperAdmin}
                    value={form.footerLogo && form.footerLogo === DEFAULT_BRAND_LOGO ? '' : form.footerLogo || ''}
                    onChange={(e) =>
                      setForm({ ...form, footerLogo: e.target.value, footerCustomized: true })
                    }
                    placeholder={lang === 'bn' ? 'ডিফল্ট অ্যাপ লোগো' : 'Default App Logo'}
                    className="flex-1 min-w-[160px] h-9 px-3 rounded-lg bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-900 text-xs disabled:opacity-55"
                  />
                  <label
                    className={`h-9 px-3 rounded-lg bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1 shrink-0 ${
                      isMainSuperAdmin ? 'cursor-pointer' : 'opacity-50 pointer-events-none'
                    }`}
                  >
                    {uploadingTarget === 'footerLogo' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{lang === 'bn' ? 'আপলোড' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={!isMainSuperAdmin}
                      onChange={(e) => handleSettingsImageUpload(e, 'footerLogo')}
                      className="hidden"
                    />
                  </label>
                  {isMainSuperAdmin && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, footerLogo: '', footerCustomized: true })
                      }
                      className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-emerald-800 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'ডিফল্ট লোগো' : 'App Logo'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'ফুটার ব্র্যান্ড শিরোনাম' : 'Footer Brand Title'}
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <input
                  type="text"
                  disabled={!isMainSuperAdmin}
                  value={form.footerTitle ?? form.appName ?? ''}
                  onChange={(e) =>
                    setForm({ ...form, footerTitle: e.target.value, footerCustomized: true })
                  }
                  placeholder="Amader Market"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'ফুটার কোম্পানি / সাবটাইটেল (মূল)' : 'Footer Company / Subtitle'}
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <input
                  type="text"
                  disabled={!isMainSuperAdmin}
                  value={form.footerSubtitle || ''}
                  onChange={(e) =>
                    setForm({ ...form, footerSubtitle: e.target.value, footerCustomized: true })
                  }
                  placeholder="At Technology Ltd"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn'
                    ? 'ফুটার সাবটাইটেল (ইংরেজি — ঐচ্ছিক)'
                    : 'Footer Subtitle (English Override)'}
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <input
                  type="text"
                  disabled={!isMainSuperAdmin}
                  value={form.footerSubtitleEn || ''}
                  onChange={(e) =>
                    setForm({ ...form, footerSubtitleEn: e.target.value, footerCustomized: true })
                  }
                  placeholder="At Technology Ltd"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'ফুটার বিবরণ / নোটিশ লাইন (মূল)' : 'Footer Notice / Description (Primary)'}
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <input
                  type="text"
                  disabled={!isMainSuperAdmin}
                  value={form.footerDesc || ''}
                  onChange={(e) =>
                    setForm({ ...form, footerDesc: e.target.value, footerCustomized: true })
                  }
                  placeholder={
                    lang === 'bn'
                      ? '⏳ সীমিত সংখ্যক সেলার এডমিন নেওয়া হবে — দেরি না করে এখনই আবেদন করুন!'
                      : '⏳ Limited seller admin slots available — apply now!'
                  }
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn'
                    ? 'ফুটার বিবরণ (ইংরেজি — খালি রাখলে অটো অনুবাদ)'
                    : 'Footer Description (English Override)'}
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <input
                  type="text"
                  disabled={!isMainSuperAdmin}
                  value={form.footerDescEn || ''}
                  onChange={(e) =>
                    setForm({ ...form, footerDescEn: e.target.value, footerCustomized: true })
                  }
                  placeholder={lang === 'bn' ? 'খালি রাখলে অটো ইংরেজি হবে' : 'Auto-translated if left blank'}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'Facebook পেজ লিংক' : 'Facebook Page URL'}
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <input
                  type="url"
                  disabled={!isMainSuperAdmin}
                  value={form.facebook || ''}
                  onChange={(e) => setForm({ ...form, facebook: e.target.value })}
                  placeholder="https://facebook.com/..."
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'YouTube চ্যানেল লিংক' : 'YouTube Channel URL'}
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <input
                  type="url"
                  disabled={!isMainSuperAdmin}
                  value={form.youtube || ''}
                  onChange={(e) => setForm({ ...form, youtube: e.target.value })}
                  placeholder="https://youtube.com/..."
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'সাপোর্ট ইমেইল' : 'Support Email'}
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <input
                  type="email"
                  disabled={!isMainSuperAdmin}
                  value={form.contactEmail || ''}
                  onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                  placeholder="support@example.com"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'ফুটার ফোন নাম্বার (কল বাটন)' : 'Footer Phone Number'}
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <input
                  type="tel"
                  disabled={!isMainSuperAdmin}
                  value={form.contactPhone || ''}
                  onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                  placeholder="01XXXXXXXXX"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num disabled:opacity-55"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'কপিরাইট লাইন' : 'Copyright Text'}
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <input
                  type="text"
                  disabled={!isMainSuperAdmin}
                  value={form.footerCopyright || ''}
                  onChange={(e) =>
                    setForm({ ...form, footerCopyright: e.target.value, footerCustomized: true })
                  }
                  placeholder="© 07-03-2026 Amader Market. All Rights Reserved."
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'bn' ? 'ক্রেডিট / ডেভেলপার লাইন' : 'Credit / Built With Line'}
                  {!isMainSuperAdmin && ' 🔒'}
                </label>
                <input
                  type="text"
                  disabled={!isMainSuperAdmin}
                  value={form.footerCredit || ''}
                  onChange={(e) =>
                    setForm({ ...form, footerCredit: e.target.value, footerCustomized: true })
                  }
                  placeholder="Built with ❤️ by Amader Market By Amit Hasan"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
                />
              </div>
            </div>

            {isMainSuperAdmin && (
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveAll}
                  disabled={saving}
                  className="min-h-[42px] px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-semibold text-xs inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {saving
                      ? lang === 'bn'
                        ? 'সেভ হচ্ছে...'
                        : 'Saving...'
                      : lang === 'bn'
                      ? 'হোয়াটসঅ্যাপ ও ফুটার সেটিংস সেভ করুন'
                      : 'Save WhatsApp & Footer Settings'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION: PAYMENTS & SUPPORT NUMBERS */}
      {showGroup(
        'payments',
        'payment bkash nagad personal agent merchant store activation fee contact phone whatsapp support assistant super admin imgbb api key'
      ) && (
        <div className="bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-2xl p-5 space-y-4">
          <div className="border-b border-slate-100 dark:border-emerald-950/70 pb-3">
            <h3 className="font-display font-bold text-sm sm:text-base flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-700 dark:text-amber-400" />
              <span>
                {lang === 'bn'
                  ? 'পেমেন্ট নাম্বার, স্টোর ফি ও সাপোর্ট যোগাযোগ'
                  : 'Payment Numbers, Store Fee & Support Contacts'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'bn'
                ? 'বিকাশ, নগদ, স্টোর অ্যাক্টিভেশন ফি এবং সাপোর্ট হেল্পলাইন নাম্বার এখান থেকে আপডেট করুন।'
                : 'Manage admin bKash/Nagad numbers, store fee, support phone lines and upload key.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'স্টোর অ্যাক্টিভেশন ফি (৳)' : 'Store Activation Fee (৳)'}
                {!isMainSuperAdmin && ' 🔒'}
              </label>
              <input
                type="text"
                disabled={!isMainSuperAdmin}
                value={form.storeActivationFee ?? ''}
                onChange={(e) => setForm({ ...form, storeActivationFee: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num disabled:opacity-55"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn'
                  ? 'ImgBB Image Upload API Key (মেইন সুপার এডমিন)'
                  : 'ImgBB Image Upload API Key (Main Super Admin)'}
                {!isMainSuperAdmin && ' 🔒'}
              </label>
              <input
                type="text"
                disabled={!isMainSuperAdmin}
                value={form.imgbbApiKey || ''}
                onChange={(e) => setForm({ ...form, imgbbApiKey: e.target.value })}
                placeholder={lang === 'bn' ? 'ঐচ্ছিক ImgBB API Key' : 'Optional ImgBB API Key'}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono disabled:opacity-55"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'এডমিন বিকাশ নাম্বার' : 'Admin bKash Number'}
                {!isMainSuperAdmin && ' 🔒'}
              </label>
              <input
                type="text"
                disabled={!isMainSuperAdmin}
                value={form.advanceBkash || ''}
                onChange={(e) => setForm({ ...form, advanceBkash: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num disabled:opacity-55"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'বিকাশ ধরন' : 'bKash Type'}
              </label>
              <select
                disabled={!isMainSuperAdmin}
                value={form.advanceBkashType || 'Personal'}
                onChange={(e) => setForm({ ...form, advanceBkashType: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
              >
                <option value="Personal">{getPaymentAccountTypeLabel('Personal', lang)}</option>
                <option value="Agent">{getPaymentAccountTypeLabel('Agent', lang)}</option>
                <option value="Merchant">{getPaymentAccountTypeLabel('Merchant', lang)}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'এডমিন নগদ নাম্বার' : 'Admin Nagad Number'}
                {!isMainSuperAdmin && ' 🔒'}
              </label>
              <input
                type="text"
                disabled={!isMainSuperAdmin}
                value={form.advanceNagad || ''}
                onChange={(e) => setForm({ ...form, advanceNagad: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num disabled:opacity-55"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'নগদ ধরন' : 'Nagad Type'}
              </label>
              <select
                disabled={!isMainSuperAdmin}
                value={form.advanceNagadType || 'Personal'}
                onChange={(e) => setForm({ ...form, advanceNagadType: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
              >
                <option value="Personal">{getPaymentAccountTypeLabel('Personal', lang)}</option>
                <option value="Agent">{getPaymentAccountTypeLabel('Agent', lang)}</option>
                <option value="Merchant">{getPaymentAccountTypeLabel('Merchant', lang)}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'এডমিন রকেট নাম্বার (Rocket)' : 'Admin Rocket Number'}
                {!isMainSuperAdmin && ' 🔒'}
              </label>
              <input
                type="text"
                disabled={!isMainSuperAdmin}
                value={form.advanceRocket || ''}
                onChange={(e) => setForm({ ...form, advanceRocket: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num disabled:opacity-55"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'রকেট ধরন' : 'Rocket Type'}
              </label>
              <select
                disabled={!isMainSuperAdmin}
                value={form.advanceRocketType || 'Personal'}
                onChange={(e) => setForm({ ...form, advanceRocketType: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
              >
                <option value="Personal">{getPaymentAccountTypeLabel('Personal', lang)}</option>
                <option value="Agent">{getPaymentAccountTypeLabel('Agent', lang)}</option>
                <option value="Merchant">{getPaymentAccountTypeLabel('Merchant', lang)}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'SSLCommerz / অনলাইন গেটওয়ে তথ্য' : 'SSLCommerz / Gateway Info'}
                {!isMainSuperAdmin && ' 🔒'}
              </label>
              <input
                type="text"
                disabled={!isMainSuperAdmin}
                value={form.sslcommerzStoreLabel || ''}
                onChange={(e) => setForm({ ...form, sslcommerzStoreLabel: e.target.value })}
                placeholder={lang === 'bn' ? 'যেমন: SSLCommerz Verified / লিংক' : 'e.g. SSLCommerz Store / Link'}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'সেলার কার্ড কমিশন (%)' : 'Seller Card Commission (%)'}
                {!isMainSuperAdmin && ' 🔒'}
              </label>
              <input
                type="number"
                min={0}
                max={50}
                disabled={!isMainSuperAdmin}
                value={form.sellerCommissionPercent ?? 0}
                onChange={(e) =>
                  setForm({ ...form, sellerCommissionPercent: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })
                }
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num disabled:opacity-55"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'স্টোর অ্যাক্টিভেশন বিকাশ (ঐচ্ছিক)' : 'Store Activation bKash (Optional)'}
                {!isMainSuperAdmin && ' 🔒'}
              </label>
              <input
                type="text"
                disabled={!isMainSuperAdmin}
                value={form.storeBkash || ''}
                placeholder={form.advanceBkash || (lang === 'bn' ? 'খালি থাকলে উপরের নাম্বার চলবে' : 'Defaults to Admin bKash')}
                onChange={(e) => setForm({ ...form, storeBkash: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num disabled:opacity-55"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'স্টোর বিকাশ ধরন' : 'Store bKash Type'}
              </label>
              <select
                disabled={!isMainSuperAdmin}
                value={form.storeBkashType || 'Personal'}
                onChange={(e) => setForm({ ...form, storeBkashType: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
              >
                <option value="Personal">{getPaymentAccountTypeLabel('Personal', lang)}</option>
                <option value="Agent">{getPaymentAccountTypeLabel('Agent', lang)}</option>
                <option value="Merchant">{getPaymentAccountTypeLabel('Merchant', lang)}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'স্টোর অ্যাক্টিভেশন নগদ (ঐচ্ছিক)' : 'Store Activation Nagad (Optional)'}
                {!isMainSuperAdmin && ' 🔒'}
              </label>
              <input
                type="text"
                disabled={!isMainSuperAdmin}
                value={form.storeNagad || ''}
                placeholder={form.advanceNagad || (lang === 'bn' ? 'খালি থাকলে উপরের নাম্বার চলবে' : 'Defaults to Admin Nagad')}
                onChange={(e) => setForm({ ...form, storeNagad: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num disabled:opacity-55"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'স্টোর নগদ ধরন' : 'Store Nagad Type'}
              </label>
              <select
                disabled={!isMainSuperAdmin}
                value={form.storeNagadType || 'Personal'}
                onChange={(e) => setForm({ ...form, storeNagadType: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm disabled:opacity-55"
              >
                <option value="Personal">{getPaymentAccountTypeLabel('Personal', lang)}</option>
                <option value="Agent">{getPaymentAccountTypeLabel('Agent', lang)}</option>
                <option value="Merchant">{getPaymentAccountTypeLabel('Merchant', lang)}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn' ? 'যোগাযোগের ফোন' : 'Contact Phone'}
              </label>
              <input
                type="text"
                value={form.contactPhone || ''}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn'
                  ? 'এডমিন হোয়াটসঅ্যাপ নাম্বার (কল/চ্যাট বাটন)'
                  : 'Admin WhatsApp Number (Call/Chat Button)'}
                {!isMainSuperAdmin && ' 🔒'}
              </label>
              <input
                type="tel"
                disabled={!isMainSuperAdmin}
                value={form.adminWaNumber || ''}
                onChange={(e) => setForm({ ...form, adminWaNumber: e.target.value })}
                placeholder="01XXXXXXXXX / +8801XXXXXXXXX"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num disabled:opacity-55"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn'
                  ? 'মেইন সুপার এডমিনের সাপোর্ট নাম্বার (চ্যাটে শো করবে)'
                  : 'Main Super Admin Support Number'}
                {!isMainSuperAdmin && ' 🔒'}
              </label>
              <input
                type="tel"
                disabled={!isMainSuperAdmin}
                value={form.mainSuperAdminSupportPhone || ''}
                onChange={(e) => setForm({ ...form, mainSuperAdminSupportPhone: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num disabled:opacity-55"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'bn'
                  ? 'সহকারী সুপার এডমিনের সাপোর্ট নাম্বার (চ্যাটে শো করবে)'
                  : 'Assistant Super Admin Support Number'}
              </label>
              <input
                type="tel"
                value={form.assistantSuperAdminSupportPhone || ''}
                onChange={(e) => setForm({ ...form, assistantSuperAdminSupportPhone: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-sm font-mono-num"
              />
            </div>
          </div>
        </div>
      )}

      {/* SECTION: CATEGORIES & TELECOM */}
      {showGroup(
        'categories',
        'category categories telecom operator robi grameenphone banglalink airtel teletalk skitto sim'
      ) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-2xl p-5 space-y-3">
            <div>
              <h3 className="font-display font-bold text-sm sm:text-base">
                {lang === 'bn' ? 'প্রোডাক্ট ক্যাটাগরি ম্যানেজার' : 'Product Categories'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'হোম পেজ ও পোস্ট এডিটরের জন্য ক্যাটাগরি যোগ বা মুছুন।'
                  : 'Add or remove storefront product categories.'}
              </p>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                placeholder={lang === 'bn' ? 'নতুন ক্যাটাগরি লিখুন...' : 'New category...'}
                className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs sm:text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newCat.trim()) return;
                  setForm({
                    ...form,
                    categories: [...(form.categories || []), newCat.trim()],
                  });
                  setNewCat('');
                }}
                className="min-w-[44px] h-10 px-3 rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 flex items-center justify-center gap-1 text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'bn' ? 'যোগ' : 'Add'}</span>
              </button>
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {(form.categories || []).map((c, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#071312] text-xs"
                >
                  <span className="truncate font-medium">{getCategoryLabel(c, lang)}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: lang === 'bn' ? 'ক্যাটাগরি ডিলিট?' : 'Delete Category?',
                        message:
                          lang === 'bn'
                            ? `আপনি কি "${getCategoryLabel(c, lang)}" ক্যাটাগরিটি সরাতে চান?`
                            : `Remove category "${getCategoryLabel(c, lang)}"?`,
                        tone: 'danger',
                      });
                      if (!ok) return;
                      setForm({
                        ...form,
                        categories: (form.categories || []).filter((_, i) => i !== idx),
                      });
                    }}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Telecom / Offer / VIP SIM Categories (Main Super Admin Only) */}
          <div className="bg-white dark:bg-[#0d1f1d] border border-sky-300/60 dark:border-sky-700/40 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-sm sm:text-base flex items-center gap-1.5 text-sky-800 dark:text-sky-300">
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? 'টেলিকম / অফার / সিম ক্যাটাগরি'
                      : 'Telecom / Offer / SIM Categories'}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'টেলিকম বান্ডেল ও ভিআইপি সিমের অপারেটর তালিকা।'
                    : 'Operators list used by Telecom & VIP SIM posts.'}
                </p>
              </div>
              {isMainSuperAdmin ? (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await confirm({
                      title: lang === 'bn' ? 'ডিফল্ট অপারেটর রিসেট?' : 'Reset Telecom Operators?',
                      message:
                        lang === 'bn'
                          ? 'ডিফল্ট ৬টি অপারেটর (রবি, সার্কেল, গ্রামীণফোন, বাংলালিংক, এয়ারটেল, টেলিটক) ফিরিয়ে আনবেন?'
                          : 'Restore default 6 telecom operators?',
                      tone: 'warning',
                    });
                    if (!ok) return;
                    setForm({ ...form, telecomCategories: [...DEFAULT_TELECOM_CATEGORIES] });
                  }}
                  title={lang === 'bn' ? 'ডিফল্ট ফিরিয়ে আনুন' : 'Reset Defaults'}
                  className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1 hover:underline shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'ডিফল্ট' : 'Reset'}</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                  <Lock className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'মেইন এডমিন' : 'Locked'}</span>
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                disabled={!isMainSuperAdmin}
                value={newTelecomCat}
                onChange={(e) => setNewTelecomCat(e.target.value)}
                placeholder={
                  isMainSuperAdmin
                    ? lang === 'bn'
                      ? 'নতুন অপারেটর / প্যাকেজ ক্যাটাগরি...'
                      : 'New telecom / SIM category...'
                    : lang === 'bn'
                    ? 'শুধুমাত্র মেইন সুপার এডমিন'
                    : 'Main Super Admin only'
                }
                className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs sm:text-sm disabled:opacity-55"
              />
              <button
                type="button"
                disabled={!isMainSuperAdmin}
                onClick={() => {
                  if (!isMainSuperAdmin || !newTelecomCat.trim()) return;
                  const currentList =
                    form.telecomCategories && form.telecomCategories.length > 0
                      ? form.telecomCategories
                      : [...DEFAULT_TELECOM_CATEGORIES];
                  const trimmed = newTelecomCat.trim();
                  if (currentList.some((x) => x.toLowerCase() === trimmed.toLowerCase())) {
                    onNotify(
                      lang === 'bn' ? 'এই ক্যাটাগরি ইতিমধ্যে আছে!' : 'Category already exists!',
                      'info'
                    );
                    return;
                  }
                  setForm({
                    ...form,
                    telecomCategories: [...currentList, trimmed],
                  });
                  setNewTelecomCat('');
                }}
                className="min-w-[44px] h-10 px-3 rounded-xl bg-sky-700 hover:bg-sky-800 dark:bg-sky-500 text-white dark:text-slate-950 flex items-center justify-center gap-1 text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'bn' ? 'যোগ' : 'Add'}</span>
              </button>
            </div>

            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {(form.telecomCategories && form.telecomCategories.length > 0
                ? form.telecomCategories
                : DEFAULT_TELECOM_CATEGORIES
              ).map((tc, idx, arr) => (
                <div
                  key={`${tc}-${idx}`}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-sky-50/70 dark:bg-[#071312] text-xs"
                >
                  <span className="truncate font-medium">{getTelecomCategoryLabel(tc, lang)}</span>
                  {isMainSuperAdmin && (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: lang === 'bn' ? 'অপারেটর ক্যাটাগরি ডিলিট?' : 'Delete Telecom Category?',
                          message:
                            lang === 'bn'
                              ? `আপনি কি "${getTelecomCategoryLabel(tc, lang)}" সরাতে চান?`
                              : `Remove "${getTelecomCategoryLabel(tc, lang)}"?`,
                          tone: 'danger',
                        });
                        if (!ok) return;
                        setForm({
                          ...form,
                          telecomCategories: arr.filter((_, i) => i !== idx),
                        });
                      }}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION: BANNERS & COUPONS */}
      {showGroup('marketing', 'banner ad ads pc desktop mobile coupon promo code discount') && (
        <div className="space-y-4">
          {/* Dedicated PC / Desktop Version Banners (Main Super Admin Only) */}
          <div className="bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-2xl p-5 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-sm sm:text-base flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-emerald-700 dark:text-amber-400" />
                  <span>
                    {lang === 'bn'
                      ? 'পিসি / ডেস্কটপ ভার্সন ব্যানার (শুধু পিসিতে দেখাবে)'
                      : 'PC / Desktop Version Banners (Desktop Only)'}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'এখানে আপলোড করা ব্যানার শুধুমাত্র পিসি / ল্যাপটপ স্ক্রিনে দেখাবে — ফোনের ভার্সনে একদমই দেখাবে না।'
                    : 'Banners uploaded here appear ONLY on PC / desktop viewports and remain completely hidden on mobile phones.'}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-bold shrink-0">
                <Crown className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'শুধু মেইন সুপার এডমিন' : 'Main Super Admin Only'}</span>
              </span>
            </div>

            {!isMainSuperAdmin ? (
              <div className="rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900/70 p-4 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? 'পিসি ভার্সনের ব্যানার আপলোড ও পরিবর্তন শুধুমাত্র মেইন সুপার এডমিন নিয়ন্ত্রণ করতে পারবেন।'
                    : 'Uploading or managing PC/Desktop banners is restricted to the Main Super Admin.'}
                </span>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={newPcAdImg}
                      onChange={(e) => setNewPcAdImg(e.target.value)}
                      placeholder={lang === 'bn' ? 'পিসি ব্যানার ছবির URL বা আপলোড করুন' : 'PC Banner Image URL'}
                      className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs sm:text-sm"
                    />
                    <label className="h-10 px-3.5 rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                      {uploadingTarget === 'pcBanner' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>{lang === 'bn' ? 'আপলোড' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleSettingsImageUpload(e, 'pcBanner')}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={newPcAdLink}
                      onChange={(e) => setNewPcAdLink(e.target.value)}
                      placeholder={lang === 'bn' ? 'ক্লিক টার্গেট লিংক (ঐচ্ছিক)' : 'Click Target Link (optional)'}
                      className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newPcAdImg.trim()) return;
                        setForm({
                          ...form,
                          pcAds: [
                            ...(form.pcAds || []),
                            {
                              image: newPcAdImg.trim(),
                              link: newPcAdLink.trim(),
                              active: true,
                              targetDevice: 'desktop',
                            },
                          ],
                        });
                        setNewPcAdImg('');
                        setNewPcAdLink('');
                        onNotify(
                          lang === 'bn'
                            ? 'পিসি ব্যানার তালিকায় যোগ হয়েছে — উপরে "সব সেটিংস সেভ করুন" চাপুন!'
                            : 'PC banner added — click Save All Changes above!',
                          'info'
                        );
                      }}
                      className="min-w-[44px] h-10 px-3.5 rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 flex items-center justify-center gap-1 text-xs font-semibold shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{lang === 'bn' ? 'যোগ করুন' : 'Add'}</span>
                    </button>
                  </div>
                </div>

                {(form.pcAds || []).length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-emerald-900 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'এখনো কোনো পিসি ভার্সন ব্যানার আপলোড করা হয়নি। উপরে আপলোড বা URL দিয়ে যোগ করুন।'
                      : 'No PC/Desktop banners uploaded yet.'}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {(form.pcAds || []).map((ad, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200/70 dark:border-emerald-950 text-xs"
                      >
                        <img
                          src={ad.image}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-24 h-12 rounded-lg object-cover bg-slate-200 dark:bg-emerald-950 shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="truncate font-semibold text-slate-800 dark:text-slate-100">
                            {lang === 'bn' ? `পিসি ব্যানার #${idx + 1}` : `PC Banner #${idx + 1}`}
                          </div>
                          {ad.link && (
                            <div className="text-[11px] text-slate-500 truncate">{ad.link}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (form.pcAds || []).map((item, i) =>
                              i === idx ? { ...item, active: item.active === false } : item
                            );
                            setForm({ ...form, pcAds: next });
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold shrink-0 ${
                            ad.active !== false
                              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {ad.active !== false
                            ? lang === 'bn'
                              ? 'চালু'
                              : 'Active'
                            : lang === 'bn'
                            ? 'বন্ধ'
                            : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirm({
                              title: lang === 'bn' ? 'পিসি ব্যানার ডিলিট?' : 'Delete PC Banner?',
                              message:
                                lang === 'bn'
                                  ? 'আপনি কি এই পিসি ভার্সনের ব্যানারটি মুছে ফেলতে চান?'
                                  : 'Remove this PC/Desktop banner?',
                              tone: 'danger',
                            });
                            if (!ok) return;
                            setForm({
                              ...form,
                              pcAds: (form.pcAds || []).filter((_, i) => i !== idx),
                            });
                          }}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {hasUnsavedChanges && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                      {lang === 'bn'
                        ? 'পিসি ব্যানার পরিবর্তন কার্যকর করতে সেভ করুন।'
                        : 'Save changes to make PC banner live.'}
                    </span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveAll}
                      className="min-h-[36px] px-3.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'সেভ করুন' : 'Save'}</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Ad Banners */}
          <div className="bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-2xl p-5 space-y-3">
            <div>
              <h3 className="font-display font-bold text-sm sm:text-base flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-emerald-700 dark:text-amber-400" />
                <span>{lang === 'bn' ? 'ব্যানার বিজ্ঞাপন স্লাইডার (সকল ডিভাইস)' : 'Ad Banners (All Devices)'}</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'হোম পেজের প্রোমোশনাল ব্যানার ছবি আপলোড ও লিংক যুক্ত করুন।'
                  : 'Upload promotional slider banners and optional target URLs.'}
              </p>
            </div>
            <div className="flex gap-2">
              <input
                type="url"
                value={newAdImg}
                onChange={(e) => setNewAdImg(e.target.value)}
                placeholder={lang === 'bn' ? 'ব্যানার ছবির URL বা আপলোড করুন' : 'Banner Image URL'}
                className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs sm:text-sm"
              />
              <label className="h-10 px-3 rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0">
                {uploadingTarget === 'banner' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span>{lang === 'bn' ? 'আপলোড' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleSettingsImageUpload(e, 'banner')}
                  className="hidden"
                />
              </label>
            </div>
            <div className="flex gap-2">
              <input
                type="url"
                value={newAdLink}
                onChange={(e) => setNewAdLink(e.target.value)}
                placeholder={lang === 'bn' ? 'টার্গেট লিংক (ঐচ্ছিক)' : 'Target Link (optional)'}
                className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs sm:text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newAdImg.trim()) return;
                  setForm({
                    ...form,
                    ads: [...(form.ads || []), { image: newAdImg.trim(), link: newAdLink.trim(), active: true }],
                  });
                  setNewAdImg('');
                  setNewAdLink('');
                }}
                className="min-w-[44px] h-10 px-3 rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 flex items-center justify-center gap-1 text-xs font-semibold shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'bn' ? 'যোগ' : 'Add'}</span>
              </button>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {(form.ads || []).map((ad, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-slate-50 dark:bg-[#071312] text-xs"
                >
                  <img
                    src={ad.image}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-16 h-10 rounded-lg object-cover bg-slate-200 dark:bg-emerald-950 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{ad.image}</div>
                    {ad.link && (
                      <div className="text-[11px] text-slate-500 truncate">{ad.link}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: lang === 'bn' ? 'ব্যানার ডিলিট?' : 'Delete Banner?',
                        message:
                          lang === 'bn'
                            ? 'আপনি কি এই ব্যানার বিজ্ঞাপনটি মুছে ফেলতে চান?'
                            : 'Remove this banner ad?',
                        tone: 'danger',
                      });
                      if (!ok) return;
                      setForm({
                        ...form,
                        ads: (form.ads || []).filter((_, i) => i !== idx),
                      });
                    }}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Coupons */}
          <div className="bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-2xl p-5 space-y-3">
            <div>
              <h3 className="font-display font-bold text-sm sm:text-base">
                {lang === 'bn' ? 'ডিসকাউন্ট কুপন কোড' : 'Promo Coupons'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'কাস্টমাররা চেকআউটে কোড বসালে স্বয়ংক্রিয়ভাবে ছাড় পাবে।'
                  : 'Create discount codes customers can apply during checkout.'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newCoupon.code}
                onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                placeholder={lang === 'bn' ? 'কুপন কোড' : 'CODE'}
                className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs sm:text-sm"
              />
              <input
                type="number"
                value={newCoupon.discount || ''}
                onChange={(e) =>
                  setNewCoupon({
                    ...newCoupon,
                    discount: e.target.value === '' ? 0 : Number(e.target.value),
                  })
                }
                placeholder={lang === 'bn' ? 'ছাড়ের পরিমাণ' : 'Discount'}
                className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs sm:text-sm font-mono-num"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={newCoupon.type}
                onChange={(e) =>
                  setNewCoupon({ ...newCoupon, type: e.target.value as 'percent' | 'fixed' })
                }
                className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs sm:text-sm"
              >
                <option value="percent">{lang === 'bn' ? 'পার্সেন্ট (%)' : '% Percent'}</option>
                <option value="fixed">{lang === 'bn' ? 'ফিক্সড (৳)' : '৳ Fixed'}</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  if (!newCoupon.code.trim()) return;
                  setForm({
                    ...form,
                    coupons: [...(form.coupons || []), { ...newCoupon }],
                  });
                  setNewCoupon({ code: '', discount: 10, type: 'percent', minAmount: 0 });
                }}
                className="px-4 h-10 rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'bn' ? 'যোগ করুন' : 'Add'}</span>
              </button>
            </div>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {(form.coupons || []).map((cp, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#071312] text-xs font-mono-num"
                >
                  <span className="font-semibold">
                    {cp.code} · {cp.discount}
                    {cp.type === 'percent' ? '%' : '৳'}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: lang === 'bn' ? 'কুপন ডিলিট?' : 'Delete Coupon?',
                        message:
                          lang === 'bn'
                            ? `আপনি কি "${cp.code}" কুপনটি ডিলিট করতে চান?`
                            : `Remove coupon "${cp.code}"?`,
                        tone: 'danger',
                      });
                      if (!ok) return;
                      setForm({
                        ...form,
                        coupons: (form.coupons || []).filter((_, i) => i !== idx),
                      });
                    }}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
          </div>
        </div>
      )}
    </div>
  );
};
