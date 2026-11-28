import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  KeyRound,
  Layers,
  ListPlus,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { db, onValue, ref } from '../services/firebase';
import {
  addWifiCardCodesToVault,
  analyzeBatchDuplicates,
  deleteWifiCardCodeFromVault,
  normalizeWifiCode,
  parseCardCodesFromText,
} from '../services/wifiCardService';
import type { LangCode, WifiCardCodeItem } from '../types/marketplace';
import { formatDateShort } from '../utils/i18n';

interface WifiCardVaultStudioProps {
  editingId: string | null;
  currentUid: string;
  lang: LangCode;
  stagedCodes: string[];
  onChangeStagedCodes: (codes: string[]) => void;
  onDraftCodesChange?: (codes: string[]) => void;
  resetDraftSeq?: number;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const WifiCardVaultStudio: React.FC<WifiCardVaultStudioProps> = ({
  editingId,
  currentUid,
  lang,
  stagedCodes,
  onChangeStagedCodes,
  onDraftCodesChange,
  resetDraftSeq,
  onNotify,
}) => {
  const [uploadTab, setUploadTab] = useState<'multi' | 'bulk'>('multi');
  const [multiInputs, setMultiInputs] = useState<string[]>(['', '', '']);
  const [bulkText, setBulkText] = useState('');
  const [vaultCodes, setVaultCodes] = useState<WifiCardCodeItem[]>([]);
  const [loadingVault, setLoadingVault] = useState(false);
  const [savingBatch, setSavingBatch] = useState(false);
  const [vaultFilter, setVaultFilter] = useState<'all' | 'available' | 'sold'>('available');
  const [vaultSearch, setVaultSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Subscribe to isolated vault ONLY when editing an existing Wi-Fi Bazar Card
  useEffect(() => {
    if (!editingId) {
      setVaultCodes([]);
      return;
    }
    setLoadingVault(true);
    const vRef = ref(db, `wifi_card_vault/${editingId}`);
    const unsub = onValue(
      vRef,
      (snap) => {
        const vaultVal = (snap.val() || {}) as {
          codes?: Record<string, WifiCardCodeItem>;
          sold_history?: Record<string, WifiCardCodeItem>;
        };
        const activeMap = vaultVal.codes || {};
        const soldMap = vaultVal.sold_history || {};
        const activeItems: WifiCardCodeItem[] = Object.keys(activeMap)
          .filter((k) => activeMap[k] && activeMap[k].code)
          .map((k) => ({
            ...activeMap[k],
            id: k,
            status: activeMap[k].status === 'sold' ? 'sold' : 'available',
          }));
        const soldItems: WifiCardCodeItem[] = Object.keys(soldMap)
          .filter((k) => soldMap[k] && soldMap[k].code)
          .map((k) => ({
            ...soldMap[k],
            id: `sold-${k}`,
            status: 'sold',
          }));
        const arr = [...activeItems, ...soldItems].sort(
          (a, b) => (Number(b.soldAt || b.addedAt) || 0) - (Number(a.soldAt || a.addedAt) || 0)
        );
        setVaultCodes(arr);
        setLoadingVault(false);
      },
      () => {
        setLoadingVault(false);
      }
    );
    return () => unsub();
  }, [editingId]);

  const existingNormalizedSet = useMemo(() => {
    const items: WifiCardCodeItem[] = editingId
      ? vaultCodes
      : stagedCodes.map((c, idx) => ({
          id: `staged-${idx}`,
          code: c,
          normalizedCode: normalizeWifiCode(c),
          status: 'available',
          addedAt: 0,
        }));
    return items;
  }, [editingId, vaultCodes, stagedCodes]);

  const multiAnalysis = useMemo(
    () => analyzeBatchDuplicates(multiInputs, existingNormalizedSet),
    [multiInputs, existingNormalizedSet]
  );

  const bulkParsed = useMemo(() => parseCardCodesFromText(bulkText), [bulkText]);
  const bulkAnalysis = useMemo(
    () => analyzeBatchDuplicates(bulkParsed, existingNormalizedSet),
    [bulkParsed, existingNormalizedSet]
  );

  useEffect(() => {
    if (!onDraftCodesChange) return;
    const combinedRaw = [...multiInputs, ...bulkParsed];
    const combinedAnalysis = analyzeBatchDuplicates(combinedRaw, existingNormalizedSet);
    onDraftCodesChange(combinedAnalysis.uniqueValid);
  }, [multiInputs, bulkParsed, existingNormalizedSet, onDraftCodesChange]);

  useEffect(() => {
    if (resetDraftSeq) {
      setMultiInputs(['', '', '']);
      setBulkText('');
    }
  }, [resetDraftSeq]);

  const availableCount = useMemo(
    () => (editingId ? vaultCodes.filter((c) => c.status === 'available').length : stagedCodes.length),
    [editingId, vaultCodes, stagedCodes]
  );
  const soldCount = useMemo(
    () => (editingId ? vaultCodes.filter((c) => c.status === 'sold').length : 0),
    [editingId, vaultCodes]
  );

  const filteredVault = useMemo(() => {
    let list = vaultCodes;
    if (vaultFilter !== 'all') {
      list = list.filter((c) => c.status === vaultFilter);
    }
    if (vaultSearch.trim()) {
      const q = vaultSearch.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.code.toLowerCase().includes(q) ||
          (c.buyerName || '').toLowerCase().includes(q) ||
          (c.orderId || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [vaultCodes, vaultFilter, vaultSearch]);

  const commitCodes = async (rawList: string[], clearSource: 'multi' | 'bulk') => {
    const cleaned = rawList.map(normalizeWifiCode).filter(Boolean);
    if (cleaned.length === 0) {
      onNotify(
        lang === 'bn' ? 'কমপক্ষে একটি কার্ড কোড লিখুন।' : 'Please enter at least one card code.',
        'error'
      );
      return;
    }

    if (!editingId) {
      // Staging mode before card creation
      const analysis = analyzeBatchDuplicates(cleaned, existingNormalizedSet);
      if (analysis.uniqueValid.length === 0) {
        onNotify(
          lang === 'bn'
            ? 'সব কোড ইতিমধ্যে তালিকায় আছে (ডুপ্লিকেট)!'
            : 'All entered codes are duplicates!',
          'error'
        );
        return;
      }
      onChangeStagedCodes([...stagedCodes, ...analysis.uniqueValid]);
      if (clearSource === 'multi') setMultiInputs(['', '', '']);
      else setBulkText('');

      const dupTotal = analysis.duplicateInputs.length + analysis.alreadyInVault.length;
      onNotify(
        lang === 'bn'
          ? `${analysis.uniqueValid.length}টি ইউনিক কোড যুক্ত হয়েছে${dupTotal > 0 ? ` (${dupTotal}টি ডুপ্লিকেট বাদ)` : ''}।`
          : `${analysis.uniqueValid.length} unique code(s) staged${dupTotal > 0 ? ` (${dupTotal} duplicate(s) skipped)` : ''}.`,
        'success'
      );
      return;
    }

    // Live Vault Save mode
    setSavingBatch(true);
    try {
      const res = await addWifiCardCodesToVault(editingId, cleaned, currentUid);
      if (res.addedCount === 0) {
        onNotify(
          lang === 'bn'
            ? 'কোনো নতুন ইউনিক কোড যোগ হয়নি — সব কোড ভল্টে আগে থেকেই আছে!'
            : 'No new unique codes added — all codes already exist in vault!',
          'error'
        );
      } else {
        if (clearSource === 'multi') setMultiInputs(['', '', '']);
        else setBulkText('');
        const skipped = res.duplicateInputs.length + res.alreadyInVault.length;
        onNotify(
          lang === 'bn'
            ? `${res.addedCount}টি নতুন কার্ড কোড ভল্টে সেভ হয়েছে${skipped > 0 ? ` (${skipped}টি ডুপ্লিকেট বাদ)` : ''}!`
            : `${res.addedCount} new code(s) saved to vault${skipped > 0 ? ` (${skipped} duplicate(s) skipped)` : ''}!`,
          'success'
        );
      }
    } catch {
      onNotify(lang === 'bn' ? 'কোড আপলোড ব্যর্থ হয়েছে।' : 'Failed to upload codes.', 'error');
    } finally {
      setSavingBatch(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseCardCodesFromText(text);
      if (parsed.length === 0) {
        onNotify(
          lang === 'bn' ? 'ফাইলে কোনো কোড পাওয়া যায়নি।' : 'No codes found inside uploaded file.',
          'error'
        );
        return;
      }
      // Put parsed codes into Bulk Textarea for instant preview & duplicate inspection
      setUploadTab('bulk');
      setBulkText((prev) => (prev.trim() ? `${prev.trim()}\n${parsed.join('\n')}` : parsed.join('\n')));
      onNotify(
        lang === 'bn'
          ? `${parsed.length}টি কোড ফাইল থেকে পড়া হয়েছে — নিচে চেক করে আপলোড করুন।`
          : `Loaded ${parsed.length} code(s) from file — review and upload below.`,
        'info'
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const addMoreRows = (count: number) => {
    setMultiInputs((prev) => [...prev, ...Array(count).fill('')]);
  };

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="rounded-2xl border-2 border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/40 dark:bg-[#091322] p-4 sm:p-5 space-y-4">
      {/* Header & Live Stock Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-display font-bold text-sm sm:text-base flex items-center gap-2 text-indigo-900 dark:text-indigo-200">
            <KeyRound className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>
              {lang === 'bn'
                ? 'Wi-Fi Bazar Card কোড ভল্ট (সুরক্ষিত)'
                : 'Wi-Fi Bazar Card Code Vault (Protected)'}
            </span>
          </h4>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'পেমেন্ট যাচাই হওয়ার আগে কাস্টমার কোনো কোড দেখতে পারবে না।'
                : 'Codes stay hidden in isolated vault until payment is verified.'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono-num font-bold">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 whitespace-nowrap">
            {lang === 'bn' ? `উপলব্ধ: ${availableCount}` : `Available: ${availableCount}`}
          </span>
          {editingId && (
            <span className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 whitespace-nowrap">
              {lang === 'bn' ? `বিক্রি: ${soldCount}` : `Sold: ${soldCount}`}
            </span>
          )}
        </div>
      </div>

      {/* Mode Switcher + TXT/CSV Upload */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl p-1 bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-900">
          <button
            type="button"
            onClick={() => setUploadTab('multi')}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              uploadTab === 'multi'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <ListPlus className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'অপশন ১: একাধিক ঘর' : 'Option 1: Multi Inputs'}</span>
          </button>
          <button
            type="button"
            onClick={() => setUploadTab('bulk')}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              uploadTab === 'bulk'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'অপশন ২: একসাথে সব কোড' : 'Option 2: Bulk Paste'}</span>
          </button>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.csv,text/plain,text/csv"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#0d1f1d] border border-indigo-300 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'TXT / CSV ফাইল আপলোড' : 'Upload TXT / CSV'}</span>
          </button>
        </div>
      </div>

      {/* OPTION 1: MULTIPLE CODE INPUT BOXES */}
      {uploadTab === 'multi' && (
        <div className="space-y-3 bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-xl p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {lang === 'bn'
                ? `প্রতিটি ঘরে ১টি করে কার্ড কোড দিন (মোট ${multiInputs.length}টি ঘর)`
                : `Enter 1 card code per field (${multiInputs.length} fields)`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => addMoreRows(1)}
                className="min-h-[32px] px-2.5 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'Add More' : 'Add More'}</span>
              </button>
              <button
                type="button"
                onClick={() => addMoreRows(10)}
                className="min-h-[32px] px-2.5 rounded-lg bg-slate-100 dark:bg-emerald-950/60 text-slate-700 dark:text-slate-200 text-[11px] font-bold whitespace-nowrap"
              >
                +10
              </button>
              <button
                type="button"
                onClick={() => addMoreRows(50)}
                className="min-h-[32px] px-2.5 rounded-lg bg-slate-100 dark:bg-emerald-950/60 text-slate-700 dark:text-slate-200 text-[11px] font-bold whitespace-nowrap"
              >
                +50
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
            {multiInputs.map((val, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono-num text-slate-400 w-6 text-right shrink-0">
                  #{idx + 1}
                </span>
                <input
                  type="text"
                  value={val}
                  onChange={(e) => {
                    const next = [...multiInputs];
                    next[idx] = e.target.value;
                    setMultiInputs(next);
                  }}
                  placeholder={lang === 'bn' ? `কার্ড কোড #${idx + 1}` : `Card code #${idx + 1}`}
                  className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs font-mono"
                />
                {multiInputs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setMultiInputs((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                    title={lang === 'bn' ? 'ঘর সরান' : 'Remove row'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {(multiAnalysis.duplicateInputs.length > 0 || multiAnalysis.alreadyInVault.length > 0) && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {lang === 'bn'
                  ? `সতর্কতা: ${multiAnalysis.duplicateInputs.length + multiAnalysis.alreadyInVault.length}টি ডুপ্লিকেট কোড পাওয়া গেছে — সেভ করার সময় স্বয়ংক্রিয়ভাবে বাদ দেওয়া হবে।`
                  : `Warning: ${multiAnalysis.duplicateInputs.length + multiAnalysis.alreadyInVault.length} duplicate code(s) detected and will be skipped.`}
              </span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingBatch || multiAnalysis.uniqueValid.length === 0}
              onClick={() => commitCodes(multiInputs, 'multi')}
              className="min-h-[38px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {savingBatch ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>
                {editingId
                  ? lang === 'bn'
                    ? `ভল্টে যোগ করুন (${multiAnalysis.uniqueValid.length})`
                    : `Save to Vault (${multiAnalysis.uniqueValid.length})`
                  : lang === 'bn'
                  ? `তালিকায় যোগ করুন (${multiAnalysis.uniqueValid.length})`
                  : `Stage Codes (${multiAnalysis.uniqueValid.length})`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* OPTION 2: BULK SINGLE TEXTAREA INPUT */}
      {uploadTab === 'bulk' && (
        <div className="space-y-3 bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-indigo-600" />
              <span>
                {lang === 'bn'
                  ? 'প্রতি লাইনে ১টি করে ১০০ বা ৫০০+ কোড একসাথে পেস্ট করুন'
                  : 'Paste 100 or 500+ codes at once (one per line or CSV)'}
              </span>
            </span>
            <span className="font-mono-num text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              {lang === 'bn' ? `শনাক্ত: ${bulkParsed.length}টি` : `Detected: ${bulkParsed.length}`}
            </span>
          </div>

          <textarea
            rows={6}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={
              lang === 'bn'
                ? 'উদাহরণ:\nWIFI-8492-1120\nWIFI-5541-9982\nWIFI-7712-3044'
                : 'Example:\nWIFI-8492-1120\nWIFI-5541-9982\nWIFI-7712-3044'
            }
            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs font-mono"
          />

          {(bulkAnalysis.duplicateInputs.length > 0 || bulkAnalysis.alreadyInVault.length > 0) && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-800 dark:text-amber-300 space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'bn' ? 'ডুপ্লিকেট কোড সতর্কতা!' : 'Duplicate Code Warning!'}
                </span>
              </div>
              <p>
                {lang === 'bn'
                  ? `ইনপুটে ডুপ্লিকেট: ${bulkAnalysis.duplicateInputs.length}টি · ভল্টে আগে থেকেই আছে: ${bulkAnalysis.alreadyInVault.length}টি · নতুন ইউনিক: ${bulkAnalysis.uniqueValid.length}টি`
                  : `Duplicates in input: ${bulkAnalysis.duplicateInputs.length} · Already in vault: ${bulkAnalysis.alreadyInVault.length} · New unique: ${bulkAnalysis.uniqueValid.length}`}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            {bulkText && (
              <button
                type="button"
                onClick={() => setBulkText(bulkAnalysis.uniqueValid.join('\n'))}
                className="min-h-[34px] px-3 rounded-lg bg-slate-100 dark:bg-emerald-950 text-slate-700 dark:text-slate-300 text-xs font-semibold whitespace-nowrap"
              >
                {lang === 'bn' ? 'ডুপ্লিকেট পরিষ্কার করুন' : 'Clean Duplicates'}
              </button>
            )}
            <button
              type="button"
              disabled={savingBatch || bulkAnalysis.uniqueValid.length === 0}
              onClick={() => commitCodes(bulkParsed, 'bulk')}
              className="ml-auto min-h-[38px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {savingBatch ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>
                {editingId
                  ? lang === 'bn'
                    ? `ভল্টে আপলোড করুন (${bulkAnalysis.uniqueValid.length})`
                    : `Upload to Vault (${bulkAnalysis.uniqueValid.length})`
                  : lang === 'bn'
                  ? `সব কোড যোগ করুন (${bulkAnalysis.uniqueValid.length})`
                  : `Stage All (${bulkAnalysis.uniqueValid.length})`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* PRE-CREATE STAGED LIST */}
      {!editingId && stagedCodes.length > 0 && (
        <div className="bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>
              {lang === 'bn'
                ? `জমা হওয়ার অপেক্ষায় কোড (${stagedCodes.length}টি)`
                : `Staged Codes Ready to Save (${stagedCodes.length})`}
            </span>
            <button
              type="button"
              onClick={() => onChangeStagedCodes([])}
              className="text-rose-600 hover:underline text-[11px]"
            >
              {lang === 'bn' ? 'সব মুছুন' : 'Clear All'}
            </button>
          </div>
          <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            {stagedCodes.map((code, idx) => (
              <div
                key={`${code}-${idx}`}
                className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-[11px] font-mono"
              >
                <span className="truncate">{code}</span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeStagedCodes(stagedCodes.filter((_, i) => i !== idx))
                  }
                  className="text-rose-500 hover:text-rose-600 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LIVE EXISTING VAULT INSPECTOR */}
      {editingId && (
        <div className="bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-950 rounded-xl p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['all', 'available', 'sold'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setVaultFilter(tab)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap ${
                    vaultFilter === tab
                      ? 'bg-emerald-800 dark:bg-amber-500 text-white dark:text-slate-950'
                      : 'bg-slate-100 dark:bg-[#071312] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab === 'all'
                    ? lang === 'bn'
                      ? `সব (${vaultCodes.length})`
                      : `All (${vaultCodes.length})`
                    : tab === 'available'
                    ? lang === 'bn'
                      ? `বাকি (${availableCount})`
                      : `Available (${availableCount})`
                    : lang === 'bn'
                    ? `বিক্রিত (${soldCount})`
                    : `Sold (${soldCount})`}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={vaultSearch}
                onChange={(e) => setVaultSearch(e.target.value)}
                placeholder={lang === 'bn' ? 'কোড / ক্রেতা খুঁজুন...' : 'Search code / buyer...'}
                className="h-8 pl-8 pr-2.5 rounded-lg bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900 text-xs"
              />
            </div>
          </div>

          {loadingVault ? (
            <div className="py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{lang === 'bn' ? 'ভল্ট লোড হচ্ছে...' : 'Loading vault...'}</span>
            </div>
          ) : filteredVault.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              {lang === 'bn' ? 'এই ফিল্টারে কোনো কার্ড কোড নেই।' : 'No card codes in this view.'}
            </div>
          ) : (
            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              {filteredVault.slice(0, 150).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#071312] border border-slate-200 dark:border-emerald-900/70 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                        item.status === 'available'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {item.status === 'available'
                        ? lang === 'bn'
                          ? 'বিক্রি বাকি'
                          : 'Available'
                        : lang === 'bn'
                        ? 'বিক্রি হয়ে গেছে'
                        : 'Sold'}
                    </span>
                    <span className="font-mono font-bold truncate">{item.code}</span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    {item.status === 'sold' && (
                      <span className="truncate max-w-[180px]">
                        {item.buyerName || item.buyerEmail || 'Buyer'} · #{item.orderId?.slice(-5)} ·{' '}
                        {formatDateShort(item.soldAt, lang)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => copyText(item.id, item.code)}
                      className="p-1.5 rounded-lg bg-white dark:bg-[#0d1f1d] border border-slate-200 dark:border-emerald-900 hover:border-indigo-500"
                      title={lang === 'bn' ? 'কপি' : 'Copy'}
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {item.status === 'available' && (
                      <button
                        type="button"
                        onClick={() => deleteWifiCardCodeFromVault(editingId, item.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title={lang === 'bn' ? 'মুছুন' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
