import { useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X } from 'lucide-react';
import { useSettings } from '@/components/settings/SettingsPage';

/**
 * הסבר לכרטיס "התראות וחריגות" (שאלה של מעיין, 16/12/2026: מה זה, מאיפה זה מגיע).
 * התנאים כאן חייבים לתאום את detectAnomalies ב-src/lib/analytics.ts. הסף נקרא מאותה הגדרה.
 */
export function AnomalyHelp() {
  const [open, setOpen] = useState(false);
  const { anomalyThreshold } = useSettings();

  return (
    <span className="relative inline-flex">
      <button
        onClick={() => setOpen(o => !o)}
        aria-label="מה זה התראות וחריגות"
        className="text-[#86868b] hover:text-[#007AFF] transition-colors"
      >
        <HelpCircle className="w-4 h-4" />
      </button>
      {/* בפורטל: הכרטיס עצמו חותך גלישה (overflow-hidden), וחלון בתוכו היה נחתך */}
      {open && createPortal(
        <div className="fixed inset-0 z-[100] bg-black/20 flex items-center justify-center p-4" dir="rtl" onClick={() => setOpen(false)}>
        <div
          className="relative w-[380px] max-w-full rounded-2xl bg-white shadow-xl border border-black/10 p-5 text-start"
          onClick={e => e.stopPropagation()}
        >
          <button onClick={() => setOpen(false)} aria-label="סגירה" className="absolute top-3 end-3 text-[#86868b]">
            <X className="w-4 h-4" />
          </button>
          <p className="text-sm font-bold text-[#1d1d1f] mb-2">מה מוצג ב"התראות וחריגות"</p>
          <ul className="space-y-2 text-xs text-[#424245] leading-relaxed">
            <li>
              <b className="text-[#c93400]">קפיצה ↑</b> הרכב נסע בחודש הנבחר יותר מ-{anomalyThreshold}% מעל
              הממוצע החודשי שלו.
            </li>
            <li>
              <b className="text-[#007AFF]">ירידה ↓</b> נסע יותר מ-{anomalyThreshold}% מתחת לממוצע שלו.
            </li>
            <li>
              <b className="text-[#ff3b30]">לא דיווח</b> אין קריאת מונה שלושה חודשים ברצף או יותר (בלי החודש הנוכחי ובלי
              חודשים שלפני שהרכב נמסר).
            </li>
          </ul>
          <p className="text-xs text-[#86868b] mt-3 leading-relaxed">
            הק"מ החודשי הוא ההפרש בין קריאת המונה של החודש לזו של החודש הקודם. הקריאה מגיעה מהנהג בוואטסאפ, מהסנכרון
            השבועי מפריוריטי או מהזנה ידנית. הממוצע הוא של הרכב, ולכן נהג שהחליף רכב מושווה להיסטוריה של הרכב. הסף
            ({anomalyThreshold}%) נקבע בדף ההגדרות ונשמר בדפדפן הזה. זה לא דף "דיווחים חריגים", שם מוצגים דיווחי נהגים
            שנעצרו לאישור.
          </p>
        </div>
        </div>,
        document.body,
      )}
    </span>
  );
}
