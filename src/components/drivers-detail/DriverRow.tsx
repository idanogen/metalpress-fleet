import { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Building2, Calendar, Car, ChevronDown, ChevronUp, Clock, CreditCard, DollarSign, FileText, Fuel, Gauge, Phone, TrendingUp } from 'lucide-react';
import type { Vehicle } from '@/types/fleet';
import { getDriverAvgUsage, getMonthlyDeltas } from '@/lib/analytics';
import { getVehicleTenure, formatTenure } from '@/lib/vehicleTenure';
import { VehicleImage } from '@/components/ui/VehicleImage';
import { MONTH_NAMES_HE, formatDateFull, formatIls } from './driverFormat';
import { InfoMini, ContractInfo, LicenseInfo, InsuranceInfo } from './VehicleDateInfo';
import { DriverCharts } from './DriverCharts';
import { DriverMonthlyTable } from './DriverMonthlyTable';

// שורת נהג מתקפלת בדף פרטי הנהגים. פוצלה מ-DriversDetailPage.tsx ב-16/12/2026.

export function DriverRow({ vehicle, isOpen, onToggle }: { vehicle: Vehicle; isOpen: boolean; onToggle: () => void }) {
  const avg = getDriverAvgUsage(vehicle);
  const tenure = useMemo(() => getVehicleTenure(vehicle), [vehicle]);
  const allDeltas = useMemo(() => getMonthlyDeltas(vehicle), [vehicle]);
  const last12 = useMemo(() =>
    [...(Array.isArray(vehicle.monthlyUsage) ? vehicle.monthlyUsage : [])]
      .sort((a, b) => {
        if (a.year !== b.year) return a.year.localeCompare(b.year);
        return a.monthNum - b.monthNum;
      })
      .slice(-12),
    [vehicle.monthlyUsage]
  );

  const chartData = last12.map(m => {
    const delta = allDeltas.find(d => d.year === m.year && d.monthNum === m.monthNum);
    return {
      month: `${MONTH_NAMES_HE[m.monthNum] || m.monthName} ${m.year.slice(2)}`,
      km: delta?.km || 0,
      mileage: m.mileage,
      fuel: m.fuelConsumption || 0,
      cost: m.fuelCost || 0,
      reported: m.mileage > 0,
      monthNum: m.monthNum,
      year: m.year,
    };
  });

  const totalKm = allDeltas.reduce((sum, d) => sum + d.km, 0);
  const totalFuel = last12.reduce((sum, m) => sum + (m.fuelConsumption || 0), 0);
  const totalCost = last12.reduce((sum, m) => sum + (m.fuelCost || 0), 0);
  const reportedMonths = last12.filter(m => m.mileage > 0).length;
  const fuelMonths = last12.filter(m => (m.fuelConsumption || 0) > 0).length;
  const avgFuel = fuelMonths > 0 ? totalFuel / fuelMonths : 0;
  const avgCost = fuelMonths > 0 ? totalCost / fuelMonths : 0;
  const hasFuelData = totalFuel > 0;

  return (
    <div className={`border-b border-black/[0.03] ${isOpen ? 'bg-white/30' : ''}`}>
      {/* Summary Row */}
      <button
        onClick={onToggle}
        className="w-full flex items-center px-4 py-3 hover:bg-white/40 transition-colors text-right"
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <VehicleImage model={vehicle.model} width={44} height={30} />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1d1d1f] truncate">{vehicle.driverName}</p>
            <p className="text-xs text-[#86868b] truncate">{vehicle.model}</p>
          </div>
        </div>

        <div className="flex items-center gap-6 text-xs shrink-0">
          <div className="text-center w-[70px]">
            <p className="text-[#86868b]">לוחית</p>
            <p className="font-mono text-[#424245]">{vehicle.plateNumber}</p>
          </div>
          {/* ותק וממוצע מצטבר — בקשת עקול (בעלים). מוסתר במסכים צרים
              כדי לא לרסק את השורה; הפירוט המלא נמצא בהרחבה. */}
          <div className="text-center w-[80px] hidden lg:block">
            <p className="text-[#86868b]">ותק</p>
            <p className="font-bold text-[#424245]">
              {tenure.monthsOnRoad !== null ? `${tenure.monthsOnRoad} ח׳` : '—'}
            </p>
          </div>
          <div className="text-center w-[80px] hidden md:block">
            <p className="text-[#86868b]">ק״מ מצטבר</p>
            <p className="font-bold text-[#424245] tabular-nums">
              {tenure.cumulativeKm !== null ? tenure.cumulativeKm.toLocaleString() : '—'}
            </p>
          </div>
          <div className="text-center w-[80px]">
            <p className="text-[#86868b]">ממוצע מצטבר</p>
            <p className="font-bold text-[#5856d6] tabular-nums">
              {tenure.avgKmPerMonth !== null ? tenure.avgKmPerMonth.toLocaleString() : '—'}
            </p>
          </div>
          <div className="text-center w-[70px]">
            <p className="text-[#86868b]">ממוצע חודשי</p>
            <p className="font-bold text-[#007AFF]">{avg > 0 ? Math.round(avg).toLocaleString() : '—'}</p>
          </div>
          <div className="text-center w-[70px] hidden md:block">
            <p className="text-[#86868b]">דיווחים</p>
            <p className={`font-bold ${reportedMonths >= 10 ? 'text-[#34c759]' : reportedMonths >= 6 ? 'text-[#ff9500]' : 'text-[#ff3b30]'}`}>
              {reportedMonths}/12
            </p>
          </div>
          <div className="w-5">
            {isOpen ? <ChevronUp className="w-4 h-4 text-[#86868b]" /> : <ChevronDown className="w-4 h-4 text-[#86868b]" />}
          </div>
        </div>
      </button>

      {/* Expanded Detail */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 space-y-4">
              {/* Identity + Contact */}
              <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                <InfoMini icon={Car} label="לוחית" value={vehicle.plateNumber} />
                <InfoMini icon={Phone} label="טלפון" value={vehicle.phone || '—'} isPhone={!!vehicle.phone} />
                <InfoMini icon={Calendar} label="ספק" value={vehicle.supplier || '—'} />
                <InfoMini icon={Gauge} label="מד אוזר" value={vehicle.currentMileage > 0 ? `${vehicle.currentMileage.toLocaleString()}` : '—'} />
              </div>

              {/* ותק ושימוש מצטבר — בקשת עקול ניסימוב מ-22/7/2026 */}
              <div className="rounded-2xl bg-white/30 border border-white/40 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Clock className="w-3.5 h-3.5 text-[#86868b]" />
                  <span className="text-xs font-bold text-[#86868b] uppercase tracking-wider">ותק ושימוש מצטבר</span>
                </div>
                <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
                  <InfoMini
                    icon={Calendar}
                    label="עלייה לכביש"
                    value={tenure.onRoadSince ? formatDateFull(tenure.onRoadSince) : '—'}
                  />
                  <InfoMini
                    icon={Clock}
                    label="הרכב קיים"
                    value={formatTenure(tenure.monthsOnRoad)}
                    rtlValue
                  />
                  <InfoMini
                    icon={Gauge}
                    label="ק״מ מצטבר"
                    value={tenure.cumulativeKm !== null ? tenure.cumulativeKm.toLocaleString() : '—'}
                  />
                  <InfoMini
                    icon={TrendingUp}
                    label="ממוצע ק״מ לחודש"
                    value={tenure.avgKmPerMonth !== null ? tenure.avgKmPerMonth.toLocaleString() : '—'}
                    highlight="blue"
                  />
                </div>
              </div>

              {/* Contract details */}
              <div className="rounded-2xl bg-white/30 border border-white/40 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <FileText className="w-3.5 h-3.5 text-[#86868b]" />
                  <span className="text-xs font-bold text-[#86868b] uppercase tracking-wider">פרטי חוזה ורישוי</span>
                </div>
                <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
                  <InfoMini icon={FileText} label="סוג בעלות" value={vehicle.ownershipType || '—'} />
                  <InfoMini icon={Building2} label="חברה" value={vehicle.company || '—'} />
                  <InfoMini
                    icon={CreditCard}
                    label="דמי שכירות חודשי"
                    value={vehicle.rentValue > 0 ? `₪${vehicle.rentValue.toLocaleString()}` : '—'}
                  />
                  <ContractInfo vehicle={vehicle} />
                  <LicenseInfo date={vehicle.licenseEndDate} />
                  <InsuranceInfo date={vehicle.insuranceEndDate} />
                </div>
              </div>

              {/* Fuel summary cards */}
              {hasFuelData && (
                <div className="grid gap-3 grid-cols-2 lg:grid-cols-2">
                  <InfoMini icon={Fuel} label="ממוצע דלק/חודש" value={`${avgFuel.toFixed(0)} ליטר`} highlight="orange" />
                  <InfoMini icon={DollarSign} label="ממוצע עלות/חודש" value={`₪${avgCost.toFixed(0)}`} highlight="green" />
                </div>
              )}

              <DriverCharts vehicleId={vehicle.id} chartData={chartData} hasFuelData={hasFuelData} avg={avg} avgFuel={avgFuel} avgCost={avgCost} />

              <DriverMonthlyTable last12={last12} allDeltas={allDeltas} avg={avg} hasFuelData={hasFuelData} />

              {/* Summary footer */}
              <div className={`flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-[#86868b] pt-2 border-t border-white/30
                ${hasFuelData ? 'justify-start' : 'justify-between'}`}>
                <span>סה״כ ק״מ: <strong className="text-[#1d1d1f]">{totalKm.toLocaleString()}</strong></span>
                <span>ממוצע חודשי: <strong className="text-[#007AFF]">{avg > 0 ? Math.round(avg).toLocaleString() : '—'}</strong></span>
                {hasFuelData && (
                  <>
                    <span>סה״כ דלק: <strong className="text-[#ff9500]">{totalFuel.toFixed(0)} ליטר</strong></span>
                    <span>סה״כ עלות: <strong className="text-[#34c759]">{formatIls(totalCost)}</strong></span>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
