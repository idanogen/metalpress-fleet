// עזרי תצוגה לדף פרטי הנהגים. פוצלו מ-DriversDetailPage.tsx ב-16/12/2026.

export function formatDateShort(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${m}/${d.getFullYear()}`;
}

export function formatDateFull(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const day = String(d.getDate()).padStart(2, '0');
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}/${m}/${d.getFullYear()}`;
}

export function sourceLabel(source: string): { label: string; color: string } {
  switch (source) {
    case 'priority': return { label: 'פריוריטי', color: 'text-[#007AFF]' };
    case 'whatsapp_bot': return { label: 'וואטסאפ', color: 'text-[#25D366]' };
    case 'manual': return { label: 'ידני', color: 'text-[#86868b]' };
    default: return { label: '—', color: 'text-[#c7c7cc]' };
  }
}

export const MONTH_NAMES_HE: Record<number, string> = {
  1: 'ינו׳', 2: 'פבר׳', 3: 'מרץ', 4: 'אפר׳',
  5: 'מאי', 6: 'יוני', 7: 'יולי', 8: 'אוג׳',
  9: 'ספט׳', 10: 'אוק׳', 11: 'נוב׳', 12: 'דצמ׳',
};

/** שקלים בלי אגורות */
export const formatIls = (n: number) => `₪${n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
