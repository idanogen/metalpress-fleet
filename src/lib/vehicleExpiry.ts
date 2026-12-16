/**
 * סוג בעלות ותאריכי תפוגה של רכב: ההגדרה היחידה, לדשבורד ולמייל ההתראות בשרת.
 *
 * למה קובץ עלה בלי ייבוא `@/`: api/_lib/expiry-alerts.ts מייבא אותו ישירות (נתיב יחסי), כדי
 * שהמסך והמייל יחשבו מאותה פונקציה. תזכורת 15/8/2026 שלחה לנהגים שכבר דיווחו כי השרת
 * החזיק עותק משלו של כלל שהמסך כבר ידע. אין כאן `new Date()` בלי פרמטר: היום מגיע מבחוץ.
 *
 * מה התאריכים אומרים (נבדק ב-$metadata של METL_EMPLOYEECARS, 16/12/2026):
 * - `endDate` ← ENDDATE "ת. סיום": סיום החוזה. ברכב ליסינג זה סיום הליסינג.
 * - `insuranceEndDate` ← RENTENDDATE "ת. סיום ביטוח" (בבסיס הנתונים עדיין בעמודה lease_end_date).
 * - `licenseEndDate` ← LICENSEENDDATE "ת. סיום רישיון רכב".
 */

export type OwnershipKind = 'lease' | 'company' | 'private' | 'rental' | 'other';

/** הכתיבים שהוזנו בפריוריטי בפועל (כולל שגיאות הקלדה), לפי הנתונים מ-16/12/2026 */
const OWNERSHIP_KIND: Record<string, OwnershipKind> = {
  'ליסינג': 'lease', 'ליסנג': 'lease', 'ליסניג': 'lease', 'ליסינכ': 'lease', 'ליסינג מימוני': 'lease',
  'חברה': 'company',
  'פרטית': 'private', 'פרטי': 'private', 'בעלות פרטית': 'private',
  'השכרה': 'rental', 'השכרה\\ החכר': 'rental',
};

export const OWNERSHIP_LABEL: Record<OwnershipKind, string> = {
  lease: 'ליסינג', company: 'חברה', private: 'פרטית', rental: 'השכרה', other: 'אחר',
};

export function getOwnershipKind(ownershipType: string): OwnershipKind {
  return OWNERSHIP_KIND[(ownershipType || '').trim()] ?? 'other';
}

/** שם תצוגה מנורמל. סוג לא מוכר מוצג כפי שהוזן, כדי שלא ייעלם בגרף */
export function getOwnershipLabel(ownershipType: string): string {
  const kind = getOwnershipKind(ownershipType);
  return kind === 'other' ? ownershipType : OWNERSHIP_LABEL[kind];
}

/**
 * אילו סוגי בעלות מקבלים התראת סיום ליסינג. השכרה לא בפנים עד שמעיין תגיד אחרת
 * (שאלה פתוחה מתוכנית 16/12/2026). הכרעה אחת, במקום אחד.
 */
export const LEASE_KINDS: readonly OwnershipKind[] = ['lease'];
/** "רכב פרטי" לבקשות הביטוח והרישיון: בעלות פרטית בלבד */
export const PRIVATE_KINDS: readonly OwnershipKind[] = ['private'];

export const LEASE_ALERT_DAYS = 100;
export const PRIVATE_ALERT_DAYS = 30;
/** רישיון וביטוח מתחדשים כל שנה. תאריך רחוק יותר מזה הוא תאריך דמה בפריוריטי (למשל 31/12/2036) */
export const YEARLY_DOC_MAX_DAYS = 2 * 365;

export interface ExpiryFields {
  ownershipType: string;
  endDate: string;
  insuranceEndDate: string;
  licenseEndDate: string;
}

export const isLeaseVehicle = (v: Pick<ExpiryFields, 'ownershipType'>) => LEASE_KINDS.includes(getOwnershipKind(v.ownershipType));
export const isPrivateVehicle = (v: Pick<ExpiryFields, 'ownershipType'>) => PRIVATE_KINDS.includes(getOwnershipKind(v.ownershipType));

/** היום בישראל כ-YYYY-MM-DD. השרת רץ ב-UTC, ובין 00:00 ל-02:00/03:00 בישראל התאריך שונה */
export function israelToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(now);
}

/** ימים מ-today עד התאריך (שלילי = עבר). לפי תאריך קלנדרי בלבד, בלי שעות. null = אין תאריך תקין */
export function daysUntilDate(dateStr: string, today: string): number | null {
  const d = (dateStr || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const ms = Date.parse(`${d}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`);
  return Number.isNaN(ms) ? null : Math.round(ms / 86_400_000);
}

export type ExpiryKind = 'lease' | 'license' | 'insurance';

export const EXPIRY_LABEL: Record<ExpiryKind, string> = {
  lease: 'סיום ליסינג', license: 'רישיון רכב', insurance: 'ביטוח',
};

export interface ExpiryAlert<V> {
  vehicle: V;
  kind: ExpiryKind;
  date: string;
  /** שלילי = כבר פג */
  days: number;
}

/** רכבי ליסינג שהחוזה שלהם מסתיים בתוך 100 יום, כולל כאלה שכבר הסתיים ועדיין בצי. החדש ביותר לטיפול ראשון */
export function getLeaseEndingAlerts<V extends ExpiryFields>(vehicles: V[], today: string): ExpiryAlert<V>[] {
  const out: ExpiryAlert<V>[] = [];
  for (const v of vehicles) {
    if (!isLeaseVehicle(v)) continue;
    const days = daysUntilDate(v.endDate, today);
    if (days !== null && days <= LEASE_ALERT_DAYS) out.push({ vehicle: v, kind: 'lease', date: v.endDate.slice(0, 10), days });
  }
  return out.sort((a, b) => a.days - b.days);
}

export interface PrivateExpiryReport<V> {
  /** רישיון או ביטוח שפג או פג בתוך 30 יום */
  due: ExpiryAlert<V>[];
  /** תאריך חסר או תאריך דמה, שאי אפשר להתריע עליו עד שיתוקן בפריוריטי */
  invalid: { vehicle: V; kind: 'license' | 'insurance'; date: string }[];
}

/** רכבים פרטיים: הרישיון והביטוח. המסך והמייל קוראים לפונקציה הזו בלבד */
export function getPrivateExpiryReport<V extends ExpiryFields>(vehicles: V[], today: string): PrivateExpiryReport<V> {
  const report: PrivateExpiryReport<V> = { due: [], invalid: [] };
  for (const v of vehicles) {
    if (!isPrivateVehicle(v)) continue;
    const pairs: ['license' | 'insurance', string][] = [['license', v.licenseEndDate], ['insurance', v.insuranceEndDate]];
    for (const [kind, raw] of pairs) {
      const date = (raw || '').slice(0, 10);
      const days = daysUntilDate(date, today);
      if (days === null || days > YEARLY_DOC_MAX_DAYS) report.invalid.push({ vehicle: v, kind, date });
      else if (days <= PRIVATE_ALERT_DAYS) report.due.push({ vehicle: v, kind, date, days });
    }
  }
  report.due.sort((a, b) => a.days - b.days);
  return report;
}

/** רכב שנחשב בצי לעניין התראות: לא חשבון הוצאות פיקטיבי ("שוטף") ולא מושבת. זהה ל-allVehicles בדשבורד */
export function isTrackedVehicle(v: { model: string; driverName: string }): boolean {
  return v.model !== 'שוטף' && v.driverName !== 'מושבת';
}
