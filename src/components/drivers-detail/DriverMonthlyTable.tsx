import type { MonthlyUsage } from '@/types/fleet';
import type { getMonthlyDeltas } from '@/lib/analytics';
import { MONTH_NAMES_HE, sourceLabel, formatIls } from './driverFormat';

// טבלת 12 החודשים בפרטי הנהג. פוצלה מ-DriversDetailPage.tsx ב-16/12/2026.

interface DriverMonthlyTableProps {
  last12: MonthlyUsage[];
  allDeltas: ReturnType<typeof getMonthlyDeltas>;
  avg: number;
  hasFuelData: boolean;
}

export function DriverMonthlyTable({ last12, allDeltas, avg, hasFuelData }: DriverMonthlyTableProps) {
  return (
    <div className="rounded-2xl bg-white/30 border border-white/40 overflow-x-auto">
      <table className="w-full text-xs min-w-[520px]">
        <thead>
          <tr className="border-b border-white/30">
            <th className="px-3 py-2 text-right text-[#86868b] font-bold">חודש</th>
            <th className="px-3 py-2 text-right text-[#86868b] font-bold">ק״מ חודשי</th>
            <th className="px-3 py-2 text-right text-[#86868b] font-bold">מד אוזר</th>
            <th className="px-3 py-2 text-right text-[#86868b] font-bold">ימים</th>
            {hasFuelData && (
              <>
                <th className="px-3 py-2 text-right text-[#86868b] font-bold">דלק (ליטר)</th>
                <th className="px-3 py-2 text-right text-[#86868b] font-bold">עלות (₪)</th>
              </>
            )}
            <th className="px-3 py-2 text-right text-[#86868b] font-bold">מקור</th>
            <th className="px-3 py-2 text-right text-[#86868b] font-bold">סטטוס</th>
          </tr>
        </thead>
        <tbody>
          {[...last12].reverse().map((m, i) => {
            const delta = allDeltas.find(d => d.year === m.year && d.monthNum === m.monthNum);
            const deltaKm = delta?.km || 0;
            const deviation = avg > 0 && deltaKm > 0 ? ((deltaKm - avg) / avg) * 100 : 0;
            const src = sourceLabel(m.source);
            return (
              <tr key={i} className="border-b border-black/[0.02]">
                <td className="px-3 py-2 text-[#1d1d1f] font-medium">
                  {MONTH_NAMES_HE[m.monthNum]} {m.year}
                </td>
                <td className="px-3 py-2">
                  {deltaKm > 0 ? (
                    <span className={`font-bold ${
                      deviation > 30 ? 'text-[#ff9500]' : deviation < -30 ? 'text-[#5ac8fa]' : 'text-[#1d1d1f]'
                    }`}>
                      {deltaKm.toLocaleString()}
                      {Math.abs(deviation) > 30 && (
                        <span className="text-[10px] mr-1 opacity-70">
                          ({deviation > 0 ? '+' : ''}{Math.round(deviation)}%)
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="text-[#c7c7cc]">—</span>
                  )}
                </td>
                <td className="px-3 py-2 text-[#86868b] font-mono">
                  {m.mileage > 0 ? m.mileage.toLocaleString() : '—'}
                </td>
                <td className="px-3 py-2 text-[#86868b]">
                  {m.days > 0 ? m.days : <span className="text-[#c7c7cc]">—</span>}
                </td>
                {hasFuelData && (
                  <>
                    <td className="px-3 py-2">
                      {(m.fuelConsumption || 0) > 0 ? (
                        <span className="font-medium text-[#ff9500]">{m.fuelConsumption.toFixed(1)}</span>
                      ) : (
                        <span className="text-[#c7c7cc]">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {(m.fuelCost || 0) > 0 ? (
                        <span className="font-medium text-[#34c759]">{formatIls(m.fuelCost)}</span>
                      ) : (
                        <span className="text-[#c7c7cc]">—</span>
                      )}
                    </td>
                  </>
                )}
                <td className="px-3 py-2">
                  <span className={`text-[11px] font-medium ${src.color}`}>{src.label}</span>
                </td>
                <td className="px-3 py-2">
                  {m.mileage > 0 ? (
                    <span className="inline-block w-2 h-2 rounded-full bg-[#34c759]" title="דווח" />
                  ) : (
                    <span className="inline-block w-2 h-2 rounded-full bg-[#c7c7cc]" title="לא דווח" />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
