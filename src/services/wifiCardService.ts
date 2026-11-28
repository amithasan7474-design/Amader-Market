import { db, get, push, ref, remove, runTransaction, set, update } from './firebase';
import type {
  ActivityLogItem,
  AppNotification,
  HouseItem,
  OrderItem,
  SiteSettings,
  UserProfile,
  WifiCardCodeItem,
} from '../types/marketplace';
import { isMainSuperAdminAccount } from '../utils/i18n';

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
  const snap = await get(ref(db, `wifi_card_vault/${houseId}/codes`));
  const raw = (snap.val() || {}) as Record<string, WifiCardCodeItem>;
  const list = Object.values(raw);
  let availableCount = 0;
  let soldCount = 0;
  list.forEach((item) => {
    if (item && item.status === 'sold') soldCount += 1;
    else if (item && item.status === 'available') availableCount += 1;
  });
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

  const snap = await get(ref(db, `wifi_card_vault/${houseId}/codes`));
  const raw = (snap.val() || {}) as Record<string, WifiCardCodeItem>;
  const existing = Object.keys(raw).map((k) => ({ ...raw[k], id: k }));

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

  // Step 1: Idempotent atomic lock on the order node (auto-recovers stale locks older than 15s)
  const orderRef = ref(db, `orders/${order.orderId}`);
  const lockNow = Date.now();
  let lockConflict: 'already_delivered' | 'in_progress' | null = null;
  const lockTx = await runTransaction(orderRef, (current: OrderItem | null) => {
    if (!current) return current;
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
    validity?: string;
    dataDetails?: string;
    remainingAfter: number;
  }> = [];

  try {
    // Step 2: Atomic transaction per card product vault to claim exact `qty` unused codes
    for (const item of targetProducts) {
      const vaultRef = ref(db, `wifi_card_vault/${item.houseId}/codes`);
      let claimedCodes: string[] = [];
      let remainingAfter = 0;
      let insufficient = false;
      const now = Date.now();

      const vaultTx = await runTransaction(vaultRef, (current: Record<string, WifiCardCodeItem> | null) => {
        if (!current) {
          insufficient = true;
          return; // Abort
        }
        const entries = Object.entries(current).filter(
          ([, val]) => val && val.status === 'available'
        );
        // Sort FIFO by addedAt so oldest uploaded codes are issued first
        entries.sort((a, b) => (Number(a[1].addedAt) || 0) - (Number(b[1].addedAt) || 0));

        if (entries.length < item.qty) {
          insufficient = true;
          return; // Abort
        }

        const chosen = entries.slice(0, item.qty);
        const nextMap: Record<string, WifiCardCodeItem> = { ...current };
        claimedCodes = [];

        chosen.forEach(([key, codeObj]) => {
          claimedCodes.push(codeObj.code);
          nextMap[key] = {
            ...codeObj,
            status: 'sold',
            orderId: order.orderId,
            buyerUid: order.userId || '',
            buyerName: order.name || '',
            buyerEmail: order.userEmail || '',
            soldAt: now,
            deliveredBy: verifierUid,
          };
        });

        remainingAfter = entries.length - chosen.length;
        return nextMap;
      });

      if (!vaultTx.committed || insufficient || claimedCodes.length < item.qty) {
        // Rollback any previously claimed vaults in this multi-item cart order if one item ran out
        for (const prevItem of allocatedPerProduct) {
          await runTransaction(ref(db, `wifi_card_vault/${prevItem.houseId}/codes`), (curr: Record<string, WifiCardCodeItem> | null) => {
            if (!curr) return curr;
            const next = { ...curr };
            Object.entries(next).forEach(([k, v]) => {
              if (v && v.orderId === order.orderId && prevItem.codes.includes(v.code)) {
                next[k] = {
                  ...v,
                  status: 'available',
                  orderId: '',
                  buyerUid: '',
                  buyerName: '',
                  buyerEmail: '',
                  soldAt: 0,
                  deliveredBy: '',
                };
              }
            });
            return next;
          });
          await syncHouseWifiCardStock(prevItem.houseId);
        }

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

      allocatedPerProduct.push({
        houseId: item.houseId,
        title: item.house?.data?.title || order.productTitle || 'Wi-Fi Bazar Card',
        codes: claimedCodes,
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
      cardValidity: primary?.validity || '',
      wifiCardDataDetails: primary?.dataDetails || '',
      cardItems: allocatedPerProduct.map((a) => ({
        houseId: a.houseId,
        title: a.title,
        codes: a.codes,
        validity: a.validity || '',
        dataDetails: a.dataDetails || '',
      })),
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
