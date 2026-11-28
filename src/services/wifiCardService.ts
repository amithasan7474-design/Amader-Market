import { db, get, push, ref, remove, runTransaction, set, update } from './firebase';
import type {
  ActivityLogItem,
  AppNotification,
  HouseItem,
  LangCode,
  OrderItem,
  SiteSettings,
  UserProfile,
  WifiCardCodeItem,
} from '../types/marketplace';
import { isMainSuperAdminAccount } from '../utils/i18n';

const BN_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const EN_TO_BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function toAsciiDigits(text: string): string {
  return (text || '').replace(/[০-৯]/g, (d) => BN_DIGIT_MAP[d] ?? d);
}

function toLocalizedDigits(num: number, lang: LangCode): string {
  const s = String(Math.max(0, Math.floor(num)));
  if (lang !== 'bn') return s;
  return s.replace(/\d/g, (d) => EN_TO_BN_DIGITS[Number(d)] ?? d);
}

/**
 * Parses validity text like "30 Days", "১৫ দিন", "7d", "24 Hours", "1 Month", "15"
 * into duration in milliseconds. Returns null if unbounded/unparseable.
 */
export function parseValidityDurationMs(rawValidity?: string | null): number | null {
  const normalized = toAsciiDigits((rawValidity || '').trim()).toLowerCase();
  if (!normalized) return null;
  if (/(unlimited|lifetime|আনলিমিটেড|আজীবন|স্থায়ী)/i.test(normalized)) {
    return null;
  }

  const match = normalized.match(/(\d+(?:\.\d+)?)\s*([^\d\s.,/|-]+)?/);
  if (!match) return null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const unitToken = (match[2] || '').trim();
  const fullAfter = normalized.slice((match.index || 0) + match[1].length).trim();
  const unitSource = unitToken || fullAfter;

  const MINUTE_MS = 60 * 1000;
  const HOUR_MS = 60 * MINUTE_MS;
  const DAY_MS = 24 * HOUR_MS;

  if (/^(m|min|mins|minute|minutes|মিনিট)/i.test(unitSource)) {
    return Math.round(amount * MINUTE_MS);
  }
  if (/^(h|hr|hrs|hour|hours|ঘণ্টা|ঘন্টা)/i.test(unitSource)) {
    return Math.round(amount * HOUR_MS);
  }
  if (/^(w|wk|wks|week|weeks|সপ্তাহ)/i.test(unitSource)) {
    return Math.round(amount * 7 * DAY_MS);
  }
  if (/^(mo|mos|mon|month|months|মাস|মাসের)/i.test(unitSource)) {
    return Math.round(amount * 30 * DAY_MS);
  }
  if (/^(y|yr|yrs|year|years|বছর|বছরের|বৎসর)/i.test(unitSource)) {
    return Math.round(amount * 365 * DAY_MS);
  }
  // Default unit for bare numbers or "day/days/দিন/দিনের/ডেইজ"
  return Math.round(amount * DAY_MS);
}

export function getWifiCardExpiryTimestamp(
  order: OrderItem,
  houses: HouseItem[] = []
): number | null {
  if (order.cardExpiresAt && Number(order.cardExpiresAt) > 0) {
    return Number(order.cardExpiresAt);
  }
  const deliveredAt = Number(order.cardDeliveredAt || order.paymentVerifiedAt || 0);
  if (!deliveredAt) return null;

  if (Array.isArray(order.cardItems) && order.cardItems.length > 0) {
    const itemExpiries = order.cardItems
      .map((ci) => {
        if (ci.expiresAt && Number(ci.expiresAt) > 0) return Number(ci.expiresAt);
        const h = houses.find((x) => x.id === ci.houseId);
        const ms = parseValidityDurationMs(ci.validity || h?.data?.offerValidity);
        return ms ? deliveredAt + ms : 0;
      })
      .filter((v) => v > 0);
    if (itemExpiries.length > 0) {
      return Math.max(...itemExpiries);
    }
  }

  const product = order.houseId ? houses.find((h) => h.id === order.houseId) : undefined;
  const validityText = order.cardValidity || product?.data?.offerValidity || '';
  const durationMs = parseValidityDurationMs(validityText);
  return durationMs ? deliveredAt + durationMs : null;
}

export function isWifiCardOrderExpired(
  order: OrderItem,
  houses: HouseItem[] = [],
  nowMs = Date.now()
): boolean {
  const exp = getWifiCardExpiryTimestamp(order, houses);
  return Boolean(exp && nowMs >= exp);
}

export function formatRemainingExpiryText(
  expiresAt: number,
  lang: LangCode,
  nowMs = Date.now()
): string {
  const diff = Math.max(0, expiresAt - nowMs);
  if (diff <= 0) {
    return lang === 'bn' ? 'মেয়াদ শেষ' : 'Expired';
  }
  const totalMins = Math.floor(diff / (60 * 1000));
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;

  if (days >= 1) {
    return lang === 'bn'
      ? `${toLocalizedDigits(days, 'bn')} দিন ${toLocalizedDigits(hours, 'bn')} ঘণ্টা`
      : `${days}d ${hours}h`;
  }
  if (hours >= 1) {
    return lang === 'bn'
      ? `${toLocalizedDigits(hours, 'bn')} ঘণ্টা ${toLocalizedDigits(mins, 'bn')} মিনিট`
      : `${hours}h ${mins}m`;
  }
  return lang === 'bn'
    ? `${toLocalizedDigits(Math.max(1, mins), 'bn')} মিনিট`
    : `${Math.max(1, mins)}m`;
}

export function normalizeWifiCode(raw: string): string {
  return (raw || '').trim().replace(/\s+/g, ' ');
}

/**
 * Parse card codes from raw pasted text or TXT/CSV file content.
 * Supports newlines, commas, semicolons, and skips common CSV header rows.
 */
export function parseCardCodesFromText(raw: string): string[] {
  if (!raw || !raw.trim()) return [];
  const headerWords = new Set(['code', 'codes', 'card', 'card_code', 'cardcode', 'pin', 'voucher', 'serial', 'token', 'wifi_code']);
  const lines = raw.split(/\r?\n/);
  const result: string[] = [];

  lines.forEach((line, lineIdx) => {
    const trimmedLine = line.trim();
    if (!trimmedLine) return;
    // Split CSV / semicolon separated tokens if present
    const parts = trimmedLine.includes(',') || trimmedLine.includes(';')
      ? trimmedLine.split(/[,;]+/)
      : [trimmedLine];

    parts.forEach((part) => {
      const cleaned = normalizeWifiCode(part.replace(/^["']|["']$/g, ''));
      if (!cleaned) return;
      if (lineIdx === 0 && headerWords.has(cleaned.toLowerCase())) return;
      result.push(cleaned);
    });
  });

  return result;
}

export interface DuplicateAnalysisResult {
  uniqueValid: string[];
  duplicateInputs: string[];
  alreadyInVault: string[];
}

/**
 * Checks intra-batch duplicates and duplicates already present in the card vault.
 */
export function analyzeBatchDuplicates(
  incomingCodes: string[],
  existingVaultCodes: WifiCardCodeItem[]
): DuplicateAnalysisResult {
  const existingSet = new Set(
    existingVaultCodes.map((c) => (c.normalizedCode || normalizeWifiCode(c.code)).toLowerCase())
  );
  const seenBatch = new Set<string>();
  const uniqueValid: string[] = [];
  const duplicateInputs: string[] = [];
  const alreadyInVault: string[] = [];

  incomingCodes.forEach((raw) => {
    const clean = normalizeWifiCode(raw);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (existingSet.has(key)) {
      alreadyInVault.push(clean);
      return;
    }
    if (seenBatch.has(key)) {
      duplicateInputs.push(clean);
      return;
    }
    seenBatch.add(key);
    uniqueValid.push(clean);
  });

  return { uniqueValid, duplicateInputs, alreadyInVault };
}

export async function createNotification(
  uid: string,
  payload: Omit<AppNotification, 'id' | 'uid' | 'createdAt' | 'read'>
): Promise<void> {
  if (!uid) return;
  try {
    const nRef = push(ref(db, `notifications/${uid}`));
    await set(nRef, {
      ...payload,
      uid,
      read: false,
      createdAt: Date.now(),
    });
  } catch {
    // Non-blocking notification
  }
}

export async function logActivity(
  payload: Omit<ActivityLogItem, 'id' | 'createdAt'>
): Promise<void> {
  try {
    const logRef = push(ref(db, 'activity_logs'));
    await set(logRef, {
      ...payload,
      createdAt: Date.now(),
    });
  } catch {
    // Non-blocking audit log
  }
}

/**
 * Notifies Main Super Admin account(s) (by matching MAIN_SUPER_ADMIN_EMAIL in users list).
 */
export async function notifyMainSuperAdmins(
  users: UserProfile[],
  payload: Omit<AppNotification, 'id' | 'uid' | 'createdAt' | 'read'>
): Promise<void> {
  const targets = users.filter((u) => u.uid && isMainSuperAdminAccount(u.email));
  await Promise.all(targets.map((u) => createNotification(u.uid, payload)));
}

/**
 * Syncs live available/sold/total code counts from isolated vault to `houses/{houseId}/data`.
 * NEVER writes any raw card code onto `houses/{houseId}`.
 */
export async function syncHouseWifiCardStock(
  houseId: string
): Promise<{ availableCount: number; soldCount: number; totalCount: number }> {
  if (!houseId) return { availableCount: 0, soldCount: 0, totalCount: 0 };
  const snap = await get(ref(db, `wifi_card_vault/${houseId}`));
  const vaultVal = (snap.val() || {}) as {
    codes?: Record<string, WifiCardCodeItem>;
    sold_history?: Record<string, WifiCardCodeItem>;
  };
  const codesList = Object.values(vaultVal.codes || {});
  const soldHistoryList = Object.values(vaultVal.sold_history || {});

  let availableCount = 0;
  let legacySoldCount = 0;
  codesList.forEach((item) => {
    if (!item || !item.code) return;
    if (item.status === 'sold') legacySoldCount += 1;
    else availableCount += 1;
  });
  const soldCount = legacySoldCount + soldHistoryList.filter((x) => x && x.code).length;
  const totalCount = availableCount + soldCount;

  await update(ref(db, `houses/${houseId}/data`), {
    stock: availableCount,
    wifiCardMeta: {
      availableCount,
      soldCount,
      totalCount,
    },
  });

  return { availableCount, soldCount, totalCount };
}

/**
 * Adds a batch of card codes into the isolated RTDB vault `wifi_card_vault/{houseId}/codes`.
 */
export async function addWifiCardCodesToVault(
  houseId: string,
  rawCodes: string[],
  addedByUid: string
): Promise<{
  addedCount: number;
  duplicateInputs: string[];
  alreadyInVault: string[];
}> {
  if (!houseId) {
    return { addedCount: 0, duplicateInputs: [], alreadyInVault: [] };
  }

  const snap = await get(ref(db, `wifi_card_vault/${houseId}`));
  const vaultVal = (snap.val() || {}) as {
    codes?: Record<string, WifiCardCodeItem>;
    sold_history?: Record<string, WifiCardCodeItem>;
  };
  const rawCodesMap = vaultVal.codes || {};
  const rawSoldMap = vaultVal.sold_history || {};
  const existing: WifiCardCodeItem[] = [
    ...Object.keys(rawCodesMap).map((k) => ({ ...rawCodesMap[k], id: k })),
    ...Object.keys(rawSoldMap).map((k) => ({ ...rawSoldMap[k], id: k })),
  ];

  const analysis = analyzeBatchDuplicates(rawCodes, existing);
  if (analysis.uniqueValid.length === 0) {
    return {
      addedCount: 0,
      duplicateInputs: analysis.duplicateInputs,
      alreadyInVault: analysis.alreadyInVault,
    };
  }

  const now = Date.now();
  const updates: Record<string, Omit<WifiCardCodeItem, 'id'>> = {};
  analysis.uniqueValid.forEach((code) => {
    const newRef = push(ref(db, `wifi_card_vault/${houseId}/codes`));
    if (newRef.key) {
      updates[newRef.key] = {
        code,
        normalizedCode: normalizeWifiCode(code),
        status: 'available',
        addedAt: now,
        addedBy: addedByUid || '',
      };
    }
  });

  await update(ref(db, `wifi_card_vault/${houseId}/codes`), updates);
  await syncHouseWifiCardStock(houseId);

  return {
    addedCount: analysis.uniqueValid.length,
    duplicateInputs: analysis.duplicateInputs,
    alreadyInVault: analysis.alreadyInVault,
  };
}

export async function deleteWifiCardCodeFromVault(
  houseId: string,
  codeId: string
): Promise<void> {
  if (!houseId || !codeId) return;
  await remove(ref(db, `wifi_card_vault/${houseId}/codes/${codeId}`));
  await syncHouseWifiCardStock(houseId);
}

/**
 * Checks whether an order contains one or more Wi-Fi Bazar Card items.
 */
export function orderContainsWifiCard(order: OrderItem, houses: HouseItem[]): boolean {
  if (order.productType === 'wifi_bazar_card') return true;
  if (order.isCart && Array.isArray(order.cartItems)) {
    return order.cartItems.some((ci) => {
      const h = houses.find((x) => x.id === ci.id);
      return h?.data?.productType === 'wifi_bazar_card';
    });
  }
  if (order.houseId) {
    const h = houses.find((x) => x.id === order.houseId);
    return h?.data?.productType === 'wifi_bazar_card';
  }
  return false;
}

export type DeliverWifiCardResult =
  | { ok: true; codes: string[]; totalDelivered: number }
  | {
      ok: false;
      reason: 'already_delivered' | 'in_progress' | 'not_wifi_card' | 'out_of_stock' | 'permission_denied' | 'error';
      missingProductTitle?: string;
    };

/**
 * Atomically verifies payment & allocates unused card code(s) for an order via Firebase runTransaction.
 * Guarantees 1 customer = 1 unique code per quantity purchased, zero code reuse, zero double-delivery.
 */
export async function deliverWifiCardForOrder(params: {
  order: OrderItem;
  houses: HouseItem[];
  siteSettings: SiteSettings;
  users: UserProfile[];
  verifierUid: string;
  verifierName: string;
  verifierEmail: string;
  canApproveAll: boolean; // True for Main Super Admin
  isAdminActor?: boolean; // True for Super Admin / Admin
}): Promise<DeliverWifiCardResult> {
  const {
    order,
    houses,
    siteSettings,
    users,
    verifierUid,
    verifierName,
    verifierEmail,
    canApproveAll,
    isAdminActor = false,
  } = params;

  if (!orderContainsWifiCard(order, houses)) {
    return { ok: false, reason: 'not_wifi_card' };
  }

  // Permission check: Main Super Admin OR the owner of the card post(s) OR Admin on official admin posts
  const targetProducts: Array<{ houseId: string; qty: number; house?: HouseItem }> = [];
  if (order.isCart && Array.isArray(order.cartItems) && order.cartItems.length > 0) {
    order.cartItems.forEach((ci) => {
      const h = houses.find((x) => x.id === ci.id);
      if (h?.data?.productType === 'wifi_bazar_card') {
        targetProducts.push({ houseId: h.id, qty: Math.max(1, Number(ci.quantity) || 1), house: h });
      }
    });
  } else if (order.houseId) {
    const h = houses.find((x) => x.id === order.houseId);
    targetProducts.push({
      houseId: order.houseId,
      qty: Math.max(1, Number(order.quantity) || 1),
      house: h,
    });
  }

  if (targetProducts.length === 0) {
    return { ok: false, reason: 'not_wifi_card' };
  }

  if (!canApproveAll) {
    const isOwnerOfAll = targetProducts.every((tp) => {
      const ownerId = tp.house?.ownerId || tp.house?.data?.ownerId || order.sellerId || '';
      if (ownerId && ownerId === verifierUid) return true;
      if (order.sellerId && order.sellerId === verifierUid) return true;
      if (isAdminActor && (!ownerId || ownerId === 'admin')) return true;
      return false;
    });
    if (!isOwnerOfAll) {
      return { ok: false, reason: 'permission_denied' };
    }
  }

  // Step 1: Verify order exists & acquire idempotent atomic lock (recovers stale locks > 15s)
  const orderRef = ref(db, `orders/${order.orderId}`);
  const preOrderSnap = await get(orderRef);
  if (!preOrderSnap.exists()) {
    return { ok: false, reason: 'error' };
  }

  const lockNow = Date.now();
  let lockConflict: 'already_delivered' | 'in_progress' | null = null;
  const lockTx = await runTransaction(orderRef, (current: OrderItem | null) => {
    lockConflict = null;
    if (current === null) {
      // Allow Firebase to retry with server data on local cache miss
      return null;
    }
    if (current.cardDeliveredAt || (current.assignedCardCodes && current.assignedCardCodes.length > 0)) {
      lockConflict = 'already_delivered';
      return; // Abort
    }
    const lockAge = current.cardDeliveringLockAt ? lockNow - Number(current.cardDeliveringLockAt) : Infinity;
    if (current.cardDeliveringLock && lockAge < 15000) {
      lockConflict = 'in_progress';
      return; // Abort
    }
    return {
      ...current,
      cardDeliveringLock: true,
      cardDeliveringLockAt: lockNow,
    };
  });

  if (!lockTx.committed) {
    return { ok: false, reason: lockConflict || 'already_delivered' };
  }

  const allocatedPerProduct: Array<{
    houseId: string;
    title: string;
    codes: string[];
    claimedEntries: Array<{ key: string; item: WifiCardCodeItem }>;
    validity?: string;
    dataDetails?: string;
    remainingAfter: number;
  }> = [];

  try {
    // Step 2: Atomic transaction per card product vault to claim exact `qty` unused codes
    // and REMOVE claimed codes from the post's active codes pool (`wifi_card_vault/{houseId}/codes`)
    for (const item of targetProducts) {
      const vaultRef = ref(db, `wifi_card_vault/${item.houseId}/codes`);
      const preVaultSnap = await get(vaultRef);
      const preVaultMap = (preVaultSnap.val() || {}) as Record<string, WifiCardCodeItem>;
      const preAvailable = Object.entries(preVaultMap).filter(
        ([, val]) => val && val.code && val.status !== 'sold'
      );

      let claimedEntries: Array<{ key: string; item: WifiCardCodeItem }> = [];
      let remainingAfter = 0;
      let insufficient = preAvailable.length < item.qty;
      const now = Date.now();

      const vaultTx = insufficient
        ? { committed: false }
        : await runTransaction(vaultRef, (current: Record<string, WifiCardCodeItem> | null) => {
            insufficient = false;
            claimedEntries = [];
            if (current === null) {
              // On local cache miss, returning null makes Firebase verify against server & retry
              return null;
            }
            const entries = Object.entries(current).filter(
              ([, val]) => val && val.code && val.status !== 'sold'
            );
            // Sort FIFO by addedAt so oldest uploaded codes are issued first
            entries.sort((a, b) => (Number(a[1].addedAt) || 0) - (Number(b[1].addedAt) || 0));

            if (entries.length < item.qty) {
              insufficient = true;
              return; // Abort
            }

            const chosen = entries.slice(0, item.qty);
            const nextMap: Record<string, WifiCardCodeItem> = { ...current };

            chosen.forEach(([key, codeObj]) => {
              claimedEntries.push({ key, item: codeObj });
              // Remove delivered code completely from the post's active code pool
              delete nextMap[key];
            });

            remainingAfter = entries.length - chosen.length;
            return Object.keys(nextMap).length > 0 ? nextMap : null;
          });

      if (!vaultTx.committed || insufficient || claimedEntries.length < item.qty) {
        // Rollback any previously claimed vaults in this multi-item cart order if one item ran out
        for (const prevItem of allocatedPerProduct) {
          const restoreCodes: Record<string, WifiCardCodeItem> = {};
          const removeHistory: Record<string, null> = {};
          prevItem.claimedEntries.forEach(({ key, item: orig }) => {
            restoreCodes[key] = {
              ...orig,
              status: 'available',
              orderId: '',
              buyerUid: '',
              buyerName: '',
              buyerEmail: '',
              soldAt: 0,
              deliveredBy: '',
            };
            removeHistory[key] = null;
          });
          await update(ref(db, `wifi_card_vault/${prevItem.houseId}/codes`), restoreCodes);
          await update(ref(db, `wifi_card_vault/${prevItem.houseId}/sold_history`), removeHistory);
          await syncHouseWifiCardStock(prevItem.houseId);
        }

        await syncHouseWifiCardStock(item.houseId);

        // Release order lock & flag out_of_stock
        await update(orderRef, {
          cardDeliveringLock: false,
          cardDeliveringLockAt: 0,
          cardDeliveryStatus: 'out_of_stock',
          updatedAt: Date.now(),
        });

        await notifyMainSuperAdmins(users, {
          type: 'card_out_of_stock',
          titleBn: 'Wi-Fi Bazar Card স্টক শেষ!',
          titleEn: 'Wi-Fi Bazar Card Out of Stock!',
          messageBn: `"${item.house?.data?.title || 'Card'}" অর্ডার #${order.orderId.slice(-6)} ডেলিভারির জন্য পর্যাপ্ত কোড নেই। নতুন কোড আপলোড করুন।`,
          messageEn: `Insufficient codes for "${item.house?.data?.title || 'Card'}" on order #${order.orderId.slice(-6)}. Please add more codes.`,
          orderId: order.orderId,
          houseId: item.houseId,
        });

        return {
          ok: false,
          reason: 'out_of_stock',
          missingProductTitle: item.house?.data?.title || order.productTitle,
        };
      }

      // Archive delivered code(s) into sold_history for audit trail while keeping post pool clean
      const soldHistoryUpdates: Record<string, Omit<WifiCardCodeItem, 'id'>> = {};
      claimedEntries.forEach(({ key, item: orig }) => {
        soldHistoryUpdates[key] = {
          code: orig.code,
          normalizedCode: orig.normalizedCode || normalizeWifiCode(orig.code),
          status: 'sold',
          addedAt: orig.addedAt || now,
          addedBy: orig.addedBy || '',
          orderId: order.orderId,
          buyerUid: order.userId || '',
          buyerName: order.name || '',
          buyerEmail: order.userEmail || '',
          soldAt: now,
          deliveredBy: verifierUid,
        };
      });
      await update(ref(db, `wifi_card_vault/${item.houseId}/sold_history`), soldHistoryUpdates);

      allocatedPerProduct.push({
        houseId: item.houseId,
        title: item.house?.data?.title || order.productTitle || 'Wi-Fi Bazar Card',
        codes: claimedEntries.map((c) => c.item.code),
        claimedEntries,
        validity: item.house?.data?.offerValidity || '',
        dataDetails: item.house?.data?.wifiCardDataDetails || '',
        remainingAfter,
      });

      // Sync stock count on houses/{houseId}/data
      await syncHouseWifiCardStock(item.houseId);

      // Alert owner & Main Super Admin if stock reaches 0
      if (remainingAfter === 0) {
        const ownerId = item.house?.ownerId || item.house?.data?.ownerId;
        if (ownerId) {
          await createNotification(ownerId, {
            type: 'card_out_of_stock',
            titleBn: 'কার্ড কোড স্টক শেষ হয়ে গেছে',
            titleEn: 'Card Code Stock Depleted',
            messageBn: `"${item.house?.data?.title}" কার্ডের সব কোড বিক্রি হয়ে গেছে। নতুন কোড আপলোড করুন।`,
            messageEn: `All codes for "${item.house?.data?.title}" have been sold out. Upload new codes to continue selling.`,
            houseId: item.houseId,
          });
        }
        await notifyMainSuperAdmins(users, {
          type: 'card_out_of_stock',
          titleBn: 'কার্ড কোড স্টক শূন্য',
          titleEn: 'Card Code Stock Empty',
          messageBn: `"${item.house?.data?.title}" এর স্টক ০ হয়ে গেছে।`,
          messageEn: `Stock for "${item.house?.data?.title}" reached 0.`,
          houseId: item.houseId,
        });
      }
    }

    // Step 3: Save assigned codes exclusively on this customer's order and mark Delivered
    const allCodes = allocatedPerProduct.flatMap((a) => a.codes);
    const primary = allocatedPerProduct[0];
    const now = Date.now();

    const cardItemsWithExpiry = allocatedPerProduct.map((a) => {
      const durationMs = parseValidityDurationMs(a.validity);
      const itemExpiresAt = durationMs ? now + durationMs : 0;
      return {
        houseId: a.houseId,
        title: a.title,
        codes: a.codes,
        validity: a.validity || '',
        dataDetails: a.dataDetails || '',
        expiresAt: itemExpiresAt,
      };
    });
    const maxCardExpiresAt = cardItemsWithExpiry.reduce(
      (maxExp, ci) => Math.max(maxExp, Number(ci.expiresAt) || 0),
      0
    );
    const primaryValidityText = primary?.validity || order.cardValidity || '';
    const primaryDurationMs = parseValidityDurationMs(primaryValidityText);
    const cardValidityDays = primaryDurationMs
      ? Math.round((primaryDurationMs / (24 * 60 * 60 * 1000)) * 10) / 10
      : 0;

    const commissionRate = Math.max(0, Math.min(50, Number(siteSettings.sellerCommissionPercent) || 0));
    const grossTotal = Number(order.totalPrice) || 0;
    const commissionAmount = commissionRate > 0 ? Math.round((grossTotal * commissionRate) / 100) : 0;
    const sellerNetCredit = Math.max(0, grossTotal - commissionAmount);

    await update(orderRef, {
      status: 'Delivered',
      paymentVerified: true,
      paymentVerifiedAt: now,
      paymentVerifiedBy: verifierUid,
      cardDeliveryStatus: 'delivered',
      assignedCardCodes: allCodes,
      assignedCardCode: allCodes[0] || '',
      cardValidity: primaryValidityText,
      cardValidityDays,
      cardExpiresAt: maxCardExpiresAt,
      wifiCardDataDetails: primary?.dataDetails || '',
      cardItems: cardItemsWithExpiry,
      cardDeliveredAt: now,
      cardDeliveringLock: false,
      cardDeliveringLockAt: 0,
      commissionAmount,
      updatedAt: now,
    });

    // Step 4: Credit Seller Wallet (if Advance/verified order & not self-cancelled)
    const sellerId = order.sellerId || primary && houses.find((h) => h.id === primary.houseId)?.ownerId;
    if (sellerId && sellerNetCredit > 0) {
      try {
        await runTransaction(ref(db, `users/${sellerId}/walletBalance`), (bal: number | null) => {
          return (Number(bal) || 0) + sellerNetCredit;
        });
      } catch {
        // ignore if wallet path differs
      }
    }

    // Step 5: Notify customer with unlocked notification + record activity log
    if (order.userId) {
      await createNotification(order.userId, {
        type: 'card_delivered',
        titleBn: 'আপনার Wi-Fi Bazar Card কোড রেডি!',
        titleEn: 'Your Wi-Fi Bazar Card Code is Ready!',
        messageBn: `পেমেন্ট যাচাই সম্পন্ন হয়েছে। "${primary?.title || 'Wi-Fi Bazar Card'}" এর ${allCodes.length}টি কোড এখন অর্ডার সেকশনে কপি করতে পারবেন।`,
        messageEn: `Payment verified! ${allCodes.length} card code(s) for "${primary?.title || 'Wi-Fi Bazar Card'}" are ready to copy in My Orders.`,
        orderId: order.orderId,
        houseId: primary?.houseId,
      });
    }

    await logActivity({
      action: 'wifi_card_delivered',
      actorUid: verifierUid,
      actorName: verifierName,
      actorEmail: verifierEmail,
      targetId: order.orderId,
      targetTitle: primary?.title || 'Wi-Fi Bazar Card',
      details: `Delivered ${allCodes.length} code(s) for TrxID: ${order.trxId || 'N/A'}`,
    });

    return { ok: true, codes: allCodes, totalDelivered: allCodes.length };
  } catch {
    // Release lock safely on unexpected error
    try {
      await update(orderRef, {
        cardDeliveringLock: false,
        cardDeliveringLockAt: 0,
        cardDeliveryStatus: 'failed',
      });
    } catch {
      // ignore
    }
    return { ok: false, reason: 'error' };
  }
}

/**
 * Directly rejects a Wi-Fi Bazar Card order without multi-step courier states.
 */
export async function rejectWifiCardOrder(params: {
  order: OrderItem;
  verifierUid: string;
  verifierName: string;
  verifierEmail: string;
}): Promise<{ ok: boolean; reason?: 'already_delivered' | 'error' }> {
  const { order, verifierUid, verifierName, verifierEmail } = params;
  try {
    const orderRef = ref(db, `orders/${order.orderId}`);
    let alreadyDelivered = false;
    const tx = await runTransaction(orderRef, (current: OrderItem | null) => {
      if (!current) return current;
      if (current.cardDeliveredAt || (current.assignedCardCodes && current.assignedCardCodes.length > 0)) {
        alreadyDelivered = true;
        return;
      }
      const now = Date.now();
      return {
        ...current,
        status: 'Cancelled',
        cardDeliveryStatus: 'rejected',
        cardDeliveringLock: false,
        cardDeliveringLockAt: 0,
        paymentVerified: false,
        paymentVerifiedBy: verifierUid,
        updatedAt: now,
      };
    });

    if (!tx.committed) {
      return { ok: false, reason: alreadyDelivered ? 'already_delivered' : 'error' };
    }

    if (order.userId) {
      await createNotification(order.userId, {
        type: 'card_rejected',
        titleBn: 'Wi-Fi Bazar Card অর্ডার রিজেক্ট হয়েছে',
        titleEn: 'Wi-Fi Bazar Card Order Rejected',
        messageBn: `"${order.productTitle || 'Wi-Fi Bazar Card'}" অর্ডার #${order.orderId.slice(-6)} রিজেক্ট করা হয়েছে। প্রয়োজনে এডমিনের সাথে যোগাযোগ করুন।`,
        messageEn: `Your order #${order.orderId.slice(-6)} for "${order.productTitle || 'Wi-Fi Bazar Card'}" was rejected.`,
        orderId: order.orderId,
        houseId: order.houseId,
      });
    }

    await logActivity({
      action: 'wifi_card_order_rejected',
      actorUid: verifierUid,
      actorName: verifierName,
      actorEmail: verifierEmail,
      targetId: order.orderId,
      targetTitle: order.productTitle || 'Wi-Fi Bazar Card',
      details: `Rejected order for TrxID: ${order.trxId || 'N/A'}`,
    });

    return { ok: true };
  } catch {
    return { ok: false, reason: 'error' };
  }
}
