/**
 * הדוח החודשי של צריכת מייק למטלפרס (בקשת עידן 19/11/2026, הוכרע שייך למטלפרס ולא למרכז המערכות).
 * הכיוון חשוב יותר מהכסף: מי עלה, מי ירד, ובכמה. לצידו הערכה בשקלים (עידן 19/11): מחיר קרדיט × שער בנק ישראל.
 *
 * המונה של מייק (centicredits/100) הוא כ-30 יום אחורה, לא חודש קלנדרי. הדוח נלקח ביום האחרון ב-23:59,
 * ולכן הוא קרוב מספיק לחודש, וההשוואה היא תמונה מול תמונה של חודש קודם.
 * כאן רק לוגיקה טהורה (נבדקת ב-make-usage.test.ts). הקריאה למייק ולמסד ב-api/make-usage-report.ts.
 */
import { render, p, table, esc, FLAME, SIGNAL, MUTED } from './emailkit.js';

export const TEAM = 77940;
// תיקיות מטלפרס במייק: מטלפרס, פתרונות חכמים, ניהול עשן
export const FOLDERS: Record<number, string> = { 310958: 'מטלפרס', 333299: 'פתרונות חכמים', 333300: 'ניהול עשן' };
// תרחישים של מטלפרס שעדיין מחוץ לתיקיות (19/11): בקרת סגירה, שני וואטסאפ, גישוש זמני
export const EXTRA: Record<number, string> = { 4959421: 'מחוץ לתיקייה', 4827452: 'מחוץ לתיקייה', 4796267: 'מחוץ לתיקייה', 4879023: 'מחוץ לתיקייה' };
// מייל המערכת יושב בתיקיית מטלפרס אבל משרת את כל הלקוחות
export const EXCLUDE = new Set([4909614]);

export interface ScenarioUse { id: number; name: string; folder: string; credits: number }
export interface Delta extends ScenarioUse { prev: number | null; diff: number | null }
/** מחיר קרדיט בשקלים: מחיר החבילה חלקי הקרדיטים שבה, כפול שער בנק ישראל (אותו בסיס כמו קרון החיוב במרכז המערכות) */
export interface Price { ilsPerCredit: number; rate: number; planUsd: number; planCredits: number }

export function priceOf(planUsd: number, planCredits: number, rate: number): Price | null {
  if (!(planUsd > 0) || !(planCredits > 0) || !(rate > 0)) return null;
  return { ilsPerCredit: (planUsd / planCredits) * rate, rate, planUsd, planCredits };
}

export const ils = (n: number) => `₪${Math.round(n).toLocaleString('en-US')}`;

/** חלק הזמן בישראל, בלי תלות באזור הזמן של השרת */
function il(now: Date): { y: number; m: number; d: number; h: number } {
  const opts: Intl.DateTimeFormatOptions = { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' };
  const parts = new Intl.DateTimeFormat('en-GB', { ...opts, hour: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const get = (t: string) => Number(parts.find((x) => x.type === t)?.value);
  return { y: get('year'), m: get('month'), d: get('day'), h: get('hour') };
}

/** האם עכשיו היום האחרון בחודש בישראל, בשעה 23 (הקרון רץ ב-20:59 וב-21:59 UTC, אחד מהם נופל על 23:59 בקיץ ובחורף) */
export function isSendMoment(now: Date): boolean {
  const t = il(now);
  return t.h === 23 && il(new Date(now.getTime() + 3_600_000)).d === 1;
}

/** החודש שהדוח מסכם, כתאריך ראשון בחודש (YYYY-MM-01) לפי ישראל */
export function reportMonth(now: Date): string {
  const t = il(now);
  return `${t.y}-${String(t.m).padStart(2, '0')}-01`;
}

export function prevMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`;
}

/** השוואה פר תרחיש, ממוינת לפי מי שזז הכי הרבה (בערך מוחלט), ואחריהם החדשים לפי גודל */
export function compare(curr: ScenarioUse[], prev: ScenarioUse[] | null): Delta[] {
  const before = new Map((prev ?? []).map((x) => [x.id, x.credits]));
  const rows = curr.map((x) => {
    const pv = prev ? (before.get(x.id) ?? 0) : null;
    return { ...x, prev: pv, diff: pv === null ? null : x.credits - pv };
  });
  return rows.sort((a, b) => Math.abs(b.diff ?? 0) - Math.abs(a.diff ?? 0) || b.credits - a.credits);
}

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const HE_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

function arrow(diff: number | null): string {
  if (diff === null) return `<span style="color:${MUTED}">חדש בדוח</span>`;
  if (Math.round(diff) === 0) return `<span style="color:${MUTED}">ללא שינוי</span>`;
  const up = diff > 0;
  return `<span dir="ltr" style="color:${up ? FLAME : SIGNAL};font-weight:700">${up ? '▲' : '▼'} ${fmt(Math.abs(diff))}</span>`;
}

export function buildMail(month: string, rows: Delta[], accountTotal: number, price: Price | null): { subject: string; html: string } {
  const [y, m] = month.split('-').map(Number);
  const period = `${HE_MONTHS[m - 1]} ${y}`;
  const total = rows.reduce((s, x) => s + x.credits, 0);
  const first = rows.every((x) => x.prev === null);
  const prevTotal = first ? null : rows.reduce((s, x) => s + (x.prev ?? 0), 0);
  const change = prevTotal === null ? null : total - prevTotal;
  const pct = accountTotal > 0 ? Math.round((total / accountTotal) * 100) : 0;
  // LRM לפני הסימן, אחרת בכרטיס RTL ה-+ קופץ לסוף המספר
  const changeTile = change === null ? 'אין עדיין' : `\u200E${change > 0 ? '+' : change < 0 ? '−' : ''}${fmt(Math.abs(change))}`;
  const movers = rows.filter((x) => x.diff !== null && Math.round(x.diff) !== 0).slice(0, 2)
    .map((x) => `${esc(x.name)} (${x.diff! > 0 ? 'עלה' : 'ירד'} ${fmt(Math.abs(x.diff!))})`);
  const lead = first
    ? 'זה הדוח הראשון, ולכן עוד אין השוואה. מהחודש הבא כל שורה תראה אם התרחיש עלה או ירד מול החודש הקודם.'
    : change === 0 ? 'הצריכה יציבה מול החודש הקודם.'
      : `הצריכה ${change! > 0 ? 'עלתה' : 'ירדה'} ב-${fmt(Math.abs(change!))} קרדיטים מול החודש הקודם`
        + `${price ? ` (כ-${ils(Math.abs(change!) * price.ilsPerCredit)})` : ''}.${movers.length ? ` הכי זזו: ${movers.join(', ')}.` : ''}`;
  const money = (n: number) => (price ? `<span dir="ltr">${ils(n * price.ilsPerCredit)}</span>` : '');
  // התיקייה מתחת לשם ולא בעמודה משלה, כדי שהטבלה תיכנס ברוחב טלפון
  const nameCell = (x: Delta) => `${esc(x.name)}<br><span style="color:${MUTED};font-size:11.5px">${esc(x.folder)}</span>`;
  const head = ['תרחיש', 'קרדיטים', ...(price ? ['עלות משוערת'] : []), 'מול חודש קודם'];
  const share = price ? ` זה ${pct}% מכל החשבון במייק.` : '';
  const body = p(esc(lead + share)) + table(
    head,
    rows.map((x) => [nameCell(x), `<span dir="ltr">${fmt(x.credits)}</span>`, ...(price ? [money(x.credits)] : []), arrow(x.diff)]),
    ['right', 'left', ...(price ? ['left' as const] : []), 'left'],
  ) + (price ? p(`<span style="color:${MUTED};font-size:13px">ההערכה: מחיר החבילה ($${price.planUsd} ל-${fmt(price.planCredits)} קרדיטים)`
    + ` כפול שער בנק ישראל (${price.rate}), כלומר ₪${price.ilsPerCredit.toFixed(4)} לקרדיט. זו הערכה, לא החשבונית.</span>`) : '');
  const html = render({
    title: `צריכת מייק של מטלפרס · ${period}`,
    preheader: `${fmt(total)} קרדיטים${price ? `, כ-${ils(total * price.ilsPerCredit)}` : ''}, ${pct}% מהחשבון`,
    intro: '',
    body,
    // שלוש קופסאות לכל היותר (ארבע לא נכנסות ברוחב טלפון). עם הערכה כספית, האחוז מהחשבון עובר למשפט הפתיחה
    tiles: [[fmt(total), 'קרדיטים בחודש'], price ? [ils(total * price.ilsPerCredit), 'עלות משוערת'] : [`${pct}%`, 'מכל החשבון'],
      [changeTile, 'מול חודש קודם', change && change > 0 ? FLAME : undefined]],
    cta: null,
    note: 'המונה של מייק סופר כ-30 יום אחורה, והתמונה נלקחת ביום האחרון בחודש. תרחיש מייל המערכת לא נספר כאן, כי הוא משרת את כל הלקוחות.',
    system: 'דוח צריכה חודשי',
    client: 'מטלפרס',
  });
  return { subject: `צריכת מייק של מטלפרס · ${period} · ${fmt(total)} קרדיטים`, html };
}
