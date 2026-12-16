import { Calendar, Clock, ShieldCheck, type LucideIcon } from 'lucide-react';
import type { Vehicle } from '@/types/fleet';
import { getDaysUntil } from '@/lib/fleetDates';
import { isLeaseVehicle } from '@/lib/vehicleExpiry';
import { formatDateShort, formatDateFull } from './driverFormat';

// כרטיסוני התאריכים ב"פרטי חוזה ורישוי". פוצלו מ-DriversDetailPage.tsx ב-16/12/2026, ושם הוחלף
// עותק פרטי של חישוב הימים ב-getDaysUntil המשותף.

type Highlight = 'orange' | 'green' | 'red' | 'blue';

const HIGHLIGHT_BG: Record<Highlight, string> = {
  orange: 'bg-[#ff9500]/10 border-[#ff9500]/20',
  green: 'bg-[#34c759]/10 border-[#34c759]/20',
  red: 'bg-[#ff3b30]/10 border-[#ff3b30]/20',
  blue: 'bg-[#007AFF]/10 border-[#007AFF]/20',
};
const HIGHLIGHT_TEXT: Record<Highlight, string> = {
  orange: 'text-[#ff9500]', green: 'text-[#34c759]', red: 'text-[#ff3b30]', blue: 'text-[#007AFF]',
};

interface InfoMiniProps {
  icon: LucideIcon;
  label: string;
  value: string;
  isPhone?: boolean;
  highlight?: Highlight;
  rtlValue?: boolean;
}

export function InfoMini({ icon: Icon, label, value, isPhone, highlight, rtlValue }: InfoMiniProps) {
  const textColor = highlight ? HIGHLIGHT_TEXT[highlight] : 'text-[#1d1d1f]';
  const bgClass = highlight ? HIGHLIGHT_BG[highlight] : 'bg-white/30 border-white/40';

  const inner = (
    <div className={`rounded-xl border p-2.5 flex items-center gap-2 ${bgClass}`}>
      <Icon className={`w-3.5 h-3.5 shrink-0 ${highlight ? textColor : 'text-[#86868b]'}`} />
      <div className="min-w-0">
        <p className="text-[10px] text-[#86868b]">{label}</p>
        {/* ערכים לועזיים/מספריים ב-LTR; ערך עברי (למשל "שנתיים ו-3 חודשים")
            חייב להישאר RTL אחרת הסדר נשבר. */}
        <p className={`text-xs font-medium truncate ${textColor}`} dir={rtlValue ? 'rtl' : 'ltr'}>{value}</p>
      </div>
    </div>
  );
  if (isPhone) return <a href={`tel:${value}`} className="hover:opacity-80 transition-opacity">{inner}</a>;
  return inner;
}

/** ימים עד התאריך, או null כשאין תאריך תקין */
function daysTo(dateStr: string): number | null {
  const d = getDaysUntil(dateStr);
  return Number.isFinite(d) ? d : null;
}

function urgency(days: number | null): Highlight | undefined {
  if (days === null) return undefined;
  if (days < 0) return 'red';
  return days <= 60 ? 'orange' : undefined;
}

function suffix(days: number | null): string {
  if (days === null) return '';
  if (days < 0) return ` (פג לפני ${Math.abs(days)} ימים)`;
  return days <= 90 ? ` (בעוד ${days} ימים)` : '';
}

/** תקופת החוזה (STARTDATE עד ENDDATE). ברכב ליסינג זו תקופת הליסינג */
export function ContractInfo({ vehicle }: { vehicle: Vehicle }) {
  const label = isLeaseVehicle(vehicle) ? 'תקופת ליסינג' : 'תקופת חוזה';
  if (!vehicle.startDate && !vehicle.endDate) return <InfoMini icon={Calendar} label={label} value="—" />;
  const days = daysTo(vehicle.endDate);
  const value = `${formatDateShort(vehicle.startDate)} → ${formatDateShort(vehicle.endDate)}`;
  return <InfoMini icon={Calendar} label={label} value={value} highlight={urgency(days)} />;
}

function ExpiryInfo({ icon, label, date }: { icon: LucideIcon; label: string; date: string }) {
  if (!date) return <InfoMini icon={icon} label={label} value="—" />;
  const days = daysTo(date);
  return <InfoMini icon={icon} label={label} value={`${formatDateFull(date)}${suffix(days)}`} highlight={urgency(days)} />;
}

export const LicenseInfo = ({ date }: { date: string }) => <ExpiryInfo icon={Clock} label="תוקף רישוי" date={date} />;

/** RENTENDDATE בפריוריטי ("ת. סיום ביטוח") */
export const InsuranceInfo = ({ date }: { date: string }) => <ExpiryInfo icon={ShieldCheck} label="תוקף ביטוח" date={date} />;
