import type { LangCode } from '../types/marketplace';
import { isMainSuperAdminAccount } from './i18n';

/**
 * Downloads the complete bundled single-file index.html (all JS, CSS, React components & styles combined).
 * Restricted strictly to Main Super Admin.
 */
export async function downloadSingleIndexHtml(
  lang: LangCode,
  onNotify?: (msg: string, type?: 'success' | 'error' | 'info') => void,
  userEmail?: string | null
): Promise<boolean> {
  if (!isMainSuperAdminAccount(userEmail)) {
    onNotify?.(
      lang === 'bn'
        ? 'শুধুমাত্র মেইন সুপার এডমিন এই ফাইল ডাউনলোড করতে পারবেন!'
        : 'Only Main Super Admin can download this file!',
      'error'
    );
    return false;
  }
  try {
    let htmlContent = '';

    if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
      htmlContent = `<!doctype html>\n${document.documentElement.outerHTML}`;
    } else {
      const endpoints = [
        `/download/index.html?t=${Date.now()}`,
        `/single-index.html?t=${Date.now()}`,
      ];

      for (const ep of endpoints) {
        try {
          const res = await fetch(ep, { cache: 'no-store' });
          if (res.ok) {
            const text = await res.text();
            if (text && text.includes('id="root"') && text.length > 50000) {
              htmlContent = text;
              break;
            }
          }
        } catch {
          // try next endpoint
        }
      }
    }

    if (!htmlContent) {
      onNotify?.(
        lang === 'bn'
          ? 'সিঙ্গেল index.html ফাইল তৈরি পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Single-file index.html could not be fetched. Please try again.',
        'error'
      );
      return false;
    }

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);

    onNotify?.(
      lang === 'bn'
        ? 'সব ফাইল একসাথে করা index.html ডাউনলোড শুরু হয়েছে!'
        : 'All-in-one index.html download started!',
      'success'
    );
    return true;
  } catch {
    onNotify?.(
      lang === 'bn' ? 'ফাইল ডাউনলোড করা যায়নি।' : 'Failed to download index.html.',
      'error'
    );
    return false;
  }
}
