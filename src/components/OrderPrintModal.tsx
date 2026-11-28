import React from 'react';
import { CheckCircle2, Copy, Package, Printer, X } from 'lucide-react';
import type { HouseItem, LangCode, OrderItem, SiteSettings } from '../types/marketplace';
import {
  DEFAULT_BRAND_LOGO,
  formatBDT,
  formatDateShort,
  getCategoryLabel,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getPaymentProviderLabel,
  getSafeImage,
  getVariationDisplayLabel,
  resolveBrandLogo,
  resolveFooterSubtitle,
} from '../utils/i18n';
import {
  formatRemainingExpiryText,
  getWifiCardExpiryTimestamp,
  isWifiCardOrderExpired,
} from '../services/wifiCardService';

export interface ResolvedOrderLineItem {
  title: string;
  image: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  category?: string;
}

export function resolveOrderItems(
  order: OrderItem,
  houses: HouseItem[],
  lang: LangCode = 'en'
): ResolvedOrderLineItem[] {
  if (order.isCart && order.cartItems && order.cartItems.length > 0) {
    return order.cartItems.map((c) => {
      const h = houses.find((x) => x.id === c.id);
      const img = c.variation?.image || c.image || (h ? getSafeImage(h) : '') || '';
      const qty = Number(c.quantity) || 1;
      const unit = Number(c.price) || 0;
      return {
        title: c.title || h?.data?.title || (lang === 'bn' ? 'প্রোডাক্ট' : 'Product'),
        image: img,
        variantLabel: c.variation?.label || '',
        quantity: qty,
        unitPrice: unit,
        lineTotal: unit * qty,
        category: h?.data?.category || '',
      };
    });
  }

  const product = order.houseId ? houses.find((h) => h.id === order.houseId) : undefined;
  const img =
    order.selectedVariation?.image ||
    order.productImage ||
    (product ? getSafeImage(product) : '') ||
    '';
  const title =
    order.productTitle ||
    product?.data?.title ||
    (order.isCart
      ? lang === 'bn'
        ? `${order.cartItems?.length || 0}টি কার্ট পণ্য`
        : `${order.cartItems?.length || 0} Cart Items`
      : lang === 'bn'
      ? 'অর্ডার প্রোডাক্ট'
      : 'Order Product');
  const qty = Number(order.quantity) || 1;
  const unit = Number(order.selectedVariation?.price) || (Number(order.productTotal || order.totalPrice) / qty) || 0;
  return [
    {
      title,
      image: img,
      variantLabel: order.selectedVariation?.label || '',
      quantity: qty,
      unitPrice: Math.round(unit),
      lineTotal: Number(order.productTotal) || Math.round(unit * qty),
      category: order.productCategory || product?.data?.category || '',
    },
  ];
}

export function buildOrderFullCopyText(
  order: OrderItem,
  houses: HouseItem[],
  lang: LangCode = 'bn'
): string {
  const items = resolveOrderItems(order, houses, lang);
  const lines: string[] = [];
  lines.push(lang === 'bn' ? `🧾 অর্ডার #${order.orderId}` : `🧾 ORDER #${order.orderId}`);
  lines.push(
    lang === 'bn'
      ? `📅 ${formatDateShort(order.createdAt, lang)} | 📌 স্ট্যাটাস: ${getOrderStatusLabel(order.status, lang)}`
      : `📅 ${formatDateShort(order.createdAt, lang)} | 📌 Status: ${getOrderStatusLabel(order.status, lang)}`
  );
  lines.push('────────────────────────');
  items.forEach((it, idx) => {
    const varLabel = getVariationDisplayLabel(it.variantLabel, lang);
    const varPart = varLabel ? ` [${varLabel}]` : '';
    lines.push(
      `${items.length > 1 ? `${idx + 1}. ` : '📦 '}${it.title}${varPart} × ${it.quantity} — ৳${it.lineTotal}`
    );
    if (it.image) {
      lines.push(lang === 'bn' ? `🖼️ ছবি: ${it.image}` : `🖼️ Photo: ${it.image}`);
    }
  });
  lines.push('────────────────────────');
  lines.push(lang === 'bn' ? `👤 নাম: ${order.name}` : `👤 Name: ${order.name}`);
  lines.push(lang === 'bn' ? `📞 ফোন: ${order.phone}` : `📞 Phone: ${order.phone}`);
  if (order.offerTargetNumber) {
    lines.push(
      lang === 'bn'
        ? `📡 অফার নাম্বার: ${order.offerTargetNumber}`
        : `📡 Offer Number: ${order.offerTargetNumber}`
    );
  }
  if (order.message) {
    lines.push(lang === 'bn' ? `📍 ঠিকানা: ${order.message}` : `📍 Address: ${order.message}`);
  }
  if (order.reference) {
    lines.push(lang === 'bn' ? `🔖 রেফারেন্স: ${order.reference}` : `🔖 Reference: ${order.reference}`);
  }
  const payMethod = getPaymentMethodLabel(order.paymentMethod, lang);
  const payProv = order.paymentProvider ? ` (${getPaymentProviderLabel(order.paymentProvider, lang)})` : '';
  lines.push(
    lang === 'bn'
      ? `💳 পেমেন্ট: ${payMethod}${payProv}${order.senderNumber ? ` | সেন্ডার: ${order.senderNumber}` : ''}${
          order.trxId ? ` | TrxID: ${order.trxId}` : ''
        }`
      : `💳 Payment: ${payMethod}${payProv}${order.senderNumber ? ` | Sender: ${order.senderNumber}` : ''}${
          order.trxId ? ` | TrxID: ${order.trxId}` : ''
        }`
  );
  if (order.deliveryFee && order.deliveryFee > 0) {
    lines.push(lang === 'bn' ? `🚚 ডেলিভারি ফি: ৳${order.deliveryFee}` : `🚚 Delivery Fee: ৳${order.deliveryFee}`);
  }
  if (order.promoDiscount && order.promoDiscount > 0) {
    lines.push(
      lang === 'bn'
        ? `🏷️ ছাড়${order.appliedPromoCode ? ` (${order.appliedPromoCode})` : ''}: -৳${order.promoDiscount}`
        : `🏷️ Discount${order.appliedPromoCode ? ` (${order.appliedPromoCode})` : ''}: -৳${order.promoDiscount}`
    );
  }
  lines.push(lang === 'bn' ? `💰 সর্বমোট: ৳${order.totalPrice}` : `💰 Grand Total: ৳${order.totalPrice}`);
  if (order.paymentVerified && order.assignedCardCodes && order.assignedCardCodes.length > 0) {
    const expiresAt = getWifiCardExpiryTimestamp(order, houses);
    const expired = isWifiCardOrderExpired(order, houses);
    lines.push('────────────────────────');
    if (expired) {
      lines.push(
        lang === 'bn'
          ? `⌛ Wi-Fi Bazar Card: মেয়াদ শেষ${order.cardValidity ? ` (${order.cardValidity})` : ''} — কোড মেয়াদোত্তীর্ণ।`
          : `⌛ Wi-Fi Bazar Card: Expired${order.cardValidity ? ` (${order.cardValidity})` : ''}.`
      );
    } else {
      lines.push(lang === 'bn' ? '📶 Wi-Fi Bazar Card কোড:' : '📶 Wi-Fi Bazar Card Code(s):');
      order.assignedCardCodes.forEach((code, idx) => {
        lines.push(order.assignedCardCodes!.length > 1 ? `   ${idx + 1}. ${code}` : `   ${code}`);
      });
      if (order.cardValidity) {
        lines.push(lang === 'bn' ? `⏳ মেয়াদ: ${order.cardValidity}` : `⏳ Validity: ${order.cardValidity}`);
      }
      if (expiresAt) {
        lines.push(
          lang === 'bn'
            ? `🔓 আনলক থাকবে: ${formatDateShort(expiresAt, lang)} পর্যন্ত`
            : `🔓 Unlocked until: ${formatDateShort(expiresAt, lang)}`
        );
      }
      if (order.wifiCardDataDetails) {
        lines.push(
          lang === 'bn' ? `📊 প্যাকেজ: ${order.wifiCardDataDetails}` : `📊 Package: ${order.wifiCardDataDetails}`
        );
      }
    }
  }
  return lines.join('\n');
}

interface OrderPrintModalProps {
  order: OrderItem | null;
  houses: HouseItem[];
  siteSettings: SiteSettings;
  lang: LangCode;
  onClose: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const OrderPrintModal: React.FC<OrderPrintModalProps> = ({
  order,
  houses,
  siteSettings,
  lang,
  onClose,
  onNotify,
}) => {
  if (!order) return null;

  const items = resolveOrderItems(order, houses, lang);
  const fullText = buildOrderFullCopyText(order, houses, lang);
  const subtotal = Number(order.productTotal) || items.reduce((s, i) => s + i.lineTotal, 0);
  const deliveryFee =
    typeof order.deliveryFee === 'number'
      ? order.deliveryFee
      : Math.max(0, Number(order.totalPrice) - subtotal + (Number(order.promoDiscount) || 0));

  const copyField = async (value: string, label: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      onNotify(
        lang === 'bn' ? `${label} কপি হয়েছে!` : `${label} copied!`,
        'success'
      );
    } catch {
      onNotify(lang === 'bn' ? 'কপি করা যায়নি।' : 'Copy failed.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-5">
      <div className="printable-order-slip w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0b1b19] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-emerald-900 shadow-2xl">
        {/* Top Action Bar (hidden during print) */}
        <div className="no-print sticky top-0 z-10 px-4 sm:px-6 py-3.5 bg-slate-50/95 dark:bg-[#071312]/95 border-b border-slate-200 dark:border-emerald-950 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-emerald-700 dark:text-amber-400" />
            <span className="font-display font-bold text-sm">
              {lang === 'bn' ? 'স্মার্ট অর্ডার স্লিপ ও ডেমো প্রিন্ট' : 'Smart Order Invoice & Demo Print'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => copyField(fullText, lang === 'bn' ? 'অর্ডারের সব ডিটেলস' : 'Full order details')}
              className="h-9 px-3 rounded-xl bg-slate-200/80 dark:bg-emerald-950 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'সব কপি' : 'Copy All'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-3.5 rounded-xl bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-emerald-900 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Content */}
        <div className="p-5 sm:p-7 space-y-5">
          {/* Store Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-dashed border-slate-300 dark:border-emerald-800 pb-4">
            <div className="flex items-center gap-3">
              <img
                src={resolveBrandLogo(siteSettings.logo)}
                alt={siteSettings.appName || 'Amader Market'}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (e.currentTarget.src !== DEFAULT_BRAND_LOGO) {
                    e.currentTarget.src = DEFAULT_BRAND_LOGO;
                  }
                }}
                className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-emerald-900 shrink-0"
              />
              <div>
                <h2 className="font-display font-bold text-lg leading-tight">
                  {siteSettings.appName || 'Amader Market'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {resolveFooterSubtitle(siteSettings, lang) || 'At Technology Ltd'}
                  {siteSettings.contactPhone ? ` · ${siteSettings.contactPhone}` : ''}
                </p>
              </div>
            </div>

            <div className="text-right">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-amber-300">
                <span>{getOrderStatusLabel(order.status, lang)}</span>
              </div>
              <div className="mt-1.5 flex items-center justify-end gap-1.5 text-xs font-mono-num font-bold">
                <span>#{order.orderId}</span>
                <button
                  type="button"
                  onClick={() => copyField(order.orderId, lang === 'bn' ? 'অর্ডার আইডি' : 'Order ID')}
                  className="no-print p-1 rounded hover:bg-slate-100 dark:hover:bg-emerald-950 text-slate-500"
                  title={lang === 'bn' ? 'অর্ডার আইডি কপি করুন' : 'Copy Order ID'}
                >
                  <Copy className="w-3 h-3" />
                </button>
              </div>
              <div className="text-[11px] text-slate-500">
                {formatDateShort(order.createdAt, lang)}
              </div>
            </div>
          </div>

          {/* Customer & Shipping Box with Individual Copy Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {lang === 'bn' ? 'গ্রাহকের তথ্য' : 'Customer Info'}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>
                  <strong>{lang === 'bn' ? 'নাম:' : 'Name:'}</strong> {order.name}
                </span>
                <button
                  type="button"
                  onClick={() => copyField(order.name, lang === 'bn' ? 'নাম' : 'Name')}
                  className="no-print p-1 rounded hover:bg-slate-200 dark:hover:bg-emerald-900 text-slate-500 shrink-0"
                >
                  <Copy className="w-3 h-3" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num">
                  <strong>{lang === 'bn' ? 'মোবাইল:' : 'Phone:'}</strong> {order.phone}
                </span>
                <button
                  type="button"
                  onClick={() => copyField(order.phone, lang === 'bn' ? 'মোবাইল নাম্বার' : 'Phone')}
                  className="no-print p-1 rounded hover:bg-slate-200 dark:hover:bg-emerald-900 text-slate-500 shrink-0"
                >
                  <Copy className="w-3 h-3" />
                </button>
              </div>
              {order.offerTargetNumber && (
                <div className="flex items-center justify-between gap-2 text-sky-700 dark:text-sky-300 font-semibold">
                  <span className="font-mono-num">
                    <strong>{lang === 'bn' ? 'অফার নাম্বার:' : 'Offer No:'}</strong>{' '}
                    {order.offerTargetNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyField(
                        order.offerTargetNumber!,
                        lang === 'bn' ? 'অফার নাম্বার' : 'Offer Number'
                      )
                    }
                    className="no-print p-1 rounded hover:bg-slate-200 dark:hover:bg-emerald-900 shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              )}
              {order.message && (
                <div className="flex items-start justify-between gap-2">
                  <span>
                    <strong>{lang === 'bn' ? 'ঠিকানা:' : 'Address:'}</strong> {order.message}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyField(order.message!, lang === 'bn' ? 'ঠিকানা' : 'Address')}
                    className="no-print p-1 rounded hover:bg-slate-200 dark:hover:bg-emerald-900 text-slate-500 shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {lang === 'bn' ? 'পেমেন্ট ও ডেলিভারি' : 'Payment & Delivery'}
              </div>
              <div>
                <strong>{lang === 'bn' ? 'মেথড:' : 'Method:'}</strong>{' '}
                {getPaymentMethodLabel(order.paymentMethod, lang)}
                {order.paymentProvider ? ` (${getPaymentProviderLabel(order.paymentProvider, lang)})` : ''}
              </div>
              {order.senderNumber && (
                <div className="flex items-center justify-between gap-2 font-mono-num">
                  <span>
                    <strong>{lang === 'bn' ? 'সেন্ডার:' : 'Sender:'}</strong> {order.senderNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyField(order.senderNumber!, lang === 'bn' ? 'সেন্ডার নাম্বার' : 'Sender Number')
                    }
                    className="no-print p-1 rounded hover:bg-slate-200 dark:hover:bg-emerald-900 text-slate-500 shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              )}
              {order.trxId && (
                <div className="flex items-center justify-between gap-2 font-mono-num">
                  <span>
                    <strong>TrxID:</strong> {order.trxId}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyField(order.trxId!, 'TrxID')}
                    className="no-print p-1 rounded hover:bg-slate-200 dark:hover:bg-emerald-900 text-slate-500 shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              )}
              {order.deliveryArea && (
                <div>
                  <strong>{lang === 'bn' ? 'এরিয়া:' : 'Area:'}</strong>{' '}
                  {order.deliveryArea === 'dhaka'
                    ? lang === 'bn'
                      ? 'ঢাকার ভেতরে'
                      : 'Inside Dhaka'
                    : lang === 'bn'
                    ? 'ঢাকার বাহিরে'
                    : 'Outside Dhaka'}
                </div>
              )}
              {order.reference && (
                <div>
                  <strong>{lang === 'bn' ? 'রেফারেন্স:' : 'Reference:'}</strong> {order.reference}
                </div>
              )}
            </div>
          </div>

          {/* Ordered Products Table with Photos & Sizes */}
          <div className="rounded-xl border border-slate-200 dark:border-emerald-900 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-100 dark:bg-emerald-950/60 text-xs font-bold flex items-center justify-between">
              <span>{lang === 'bn' ? 'অর্ডারকৃত পণ্যের বিবরণ (ছবি ও সাইজসহ)' : 'Ordered Items (With Photo & Variant)'}</span>
              <span>{items.length} {lang === 'bn' ? 'আইটেম' : 'item(s)'}</span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-emerald-950">
              {items.map((item, idx) => (
                <div key={idx} className="p-3.5 flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 shrink-0 flex items-center justify-center">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-sm leading-snug">{item.title}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      {item.variantLabel && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-amber-300 font-bold">
                          {lang === 'bn' ? 'সাইজ/প্যাক:' : 'Size/Pack:'}{' '}
                          {getVariationDisplayLabel(item.variantLabel, lang)}
                        </span>
                      )}
                      {item.category && (
                        <span className="text-slate-500">{getCategoryLabel(item.category, lang)}</span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 font-mono-num">
                      {formatBDT(item.unitPrice)} × {item.quantity}
                    </div>
                  </div>
                  <div className="text-right font-display font-bold text-sm font-mono-num shrink-0">
                    {formatBDT(item.lineTotal)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Totals Breakdown */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>{lang === 'bn' ? 'পণ্যের মূল্য' : 'Subtotal'}</span>
              <span className="font-mono-num">{formatBDT(subtotal)}</span>
            </div>
            {deliveryFee > 0 && (
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>{lang === 'bn' ? 'ডেলিভারি চার্জ' : 'Delivery Charge'}</span>
                <span className="font-mono-num">{formatBDT(deliveryFee)}</span>
              </div>
            )}
            {order.promoDiscount && order.promoDiscount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-amber-300 font-semibold">
                <span>
                  {lang === 'bn' ? 'প্রোমো ছাড়' : 'Promo Discount'}
                  {order.appliedPromoCode ? ` (${order.appliedPromoCode})` : ''}
                </span>
                <span className="font-mono-num">-{formatBDT(order.promoDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-emerald-900 font-display font-bold text-base">
              <span>{lang === 'bn' ? 'সর্বমোট বিল' : 'Grand Total'}</span>
              <span className="font-mono-num text-emerald-800 dark:text-amber-400">
                {formatBDT(order.totalPrice)}
              </span>
            </div>
          </div>

          {order.paymentVerified && order.assignedCardCodes && order.assignedCardCodes.length > 0 && (() => {
            const cardExpiresAt = getWifiCardExpiryTimestamp(order, houses);
            const cardExpired = Boolean(cardExpiresAt && Date.now() >= cardExpiresAt);
            if (cardExpired) {
              return (
                <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900/60 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  ⌛{' '}
                  {lang === 'bn'
                    ? `কার্ডের মেয়াদ শেষ${order.cardValidity ? ` (${order.cardValidity})` : ''} — নির্ধারিত মেয়াদ শেষ হওয়ায় কার্ড কোড অটোমেটিক রিমুভ হয়ে গেছে।`
                    : `Card Expired${order.cardValidity ? ` (${order.cardValidity})` : ''} — Unlock period ended and code is no longer visible.`}
                </div>
              );
            }
            return (
              <div className="p-4 rounded-xl bg-cyan-50/80 dark:bg-cyan-950/35 border border-cyan-300 dark:border-cyan-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-cyan-900 dark:text-cyan-200">
                    📶 {lang === 'bn' ? 'আপনার Wi-Fi Bazar Card কোড' : 'Your Wi-Fi Bazar Card Code(s)'}
                  </div>
                  {order.assignedCardCodes!.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        copyField(
                          order.assignedCardCodes!.join('\n'),
                          lang === 'bn' ? 'সব কার্ড কোড' : 'All card codes'
                        )
                      }
                      className="no-print px-2.5 py-1 rounded-lg bg-cyan-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'সব কপি' : 'Copy All'}</span>
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {order.assignedCardCodes!.map((code, idx) => (
                    <div
                      key={`${code}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#071312] border border-cyan-200 dark:border-cyan-800/80"
                    >
                      <span className="font-mono-num font-bold text-sm tracking-wider text-slate-900 dark:text-amber-300 break-all">
                        {code}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          copyField(code, lang === 'bn' ? 'কার্ড কোড' : 'Card Code')
                        }
                        className="no-print px-2.5 py-1 rounded-md bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                      </button>
                    </div>
                  ))}
                </div>
                {(order.cardValidity || order.wifiCardDataDetails || cardExpiresAt) && (
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-cyan-900/85 dark:text-cyan-200/85">
                    {order.cardValidity && (
                      <span>
                        {lang === 'bn' ? 'মেয়াদ:' : 'Validity:'} <strong>{order.cardValidity}</strong>
                      </span>
                    )}
                    {cardExpiresAt && (
                      <span>
                        ⏳ {lang === 'bn' ? 'আনলক থাকবে:' : 'Unlocked for:'}{' '}
                        <strong>
                          {formatRemainingExpiryText(cardExpiresAt, lang)} ({formatDateShort(cardExpiresAt, lang)})
                        </strong>
                      </span>
                    )}
                    {order.wifiCardDataDetails && (
                      <span>
                        {lang === 'bn' ? 'প্যাকেজ:' : 'Package:'} <strong>{order.wifiCardDataDetails}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {order.status === 'Delivered' && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'অর্ডার সফলভাবে ডেলিভারি সম্পন্ন হয়েছে ✅'
                  : 'Order delivered successfully ✅'}
              </span>
            </div>
          )}

          <div className="pt-2 border-t border-dashed border-slate-300 dark:border-emerald-800 text-center text-[11px] text-slate-500">
            {siteSettings.footerCredit || 'Amader Market Official Invoice'} · {lang === 'bn' ? 'ধন্যবাদ আমাদের সাথে থাকার জন্য' : 'Thank you for shopping with us'}
          </div>
        </div>
      </div>
    </div>
  );
};
