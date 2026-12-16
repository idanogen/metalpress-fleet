import { useState } from 'react';
import { TrendingUp, Fuel, DollarSign } from 'lucide-react';
import { BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';

import { formatIls } from './driverFormat';

// הגרף עם הלשוניות בפרטי הנהג. פוצל מ-DriversDetailPage.tsx ב-16/12/2026.

type ChartTab = 'km' | 'fuel' | 'cost';

const CHART_TABS: { key: ChartTab; label: string; icon: typeof TrendingUp; color: string }[] = [
  { key: 'km', label: 'ק״מ חודשי', icon: TrendingUp, color: '#007AFF' },
  { key: 'fuel', label: 'צריכת דלק', icon: Fuel, color: '#ff9500' },
  { key: 'cost', label: 'עלות תדלוק', icon: DollarSign, color: '#34c759' },
];

export interface DriverChartPoint {
  month: string; km: number; mileage: number; fuel: number; cost: number; reported: boolean; monthNum: number; year: string;
}

interface DriverChartsProps {
  vehicleId: number;
  chartData: DriverChartPoint[];
  hasFuelData: boolean;
  avg: number;
  avgFuel: number;
  avgCost: number;
}

export function DriverCharts({ vehicleId, chartData, hasFuelData, avg, avgFuel, avgCost }: DriverChartsProps) {
  const [chartTab, setChartTab] = useState<ChartTab>('km');
  if (chartData.length === 0) return null;
  return (
    <div className="rounded-2xl bg-white/30 border border-white/40 p-4">
      {/* Tab buttons */}
      <div className="flex items-center gap-2 mb-3">
        {CHART_TABS.map(tab => {
          if ((tab.key === 'fuel' || tab.key === 'cost') && !hasFuelData) return null;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setChartTab(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                chartTab === tab.key
                  ? 'text-white shadow-sm'
                  : 'bg-black/5 text-[#424245] hover:bg-black/[0.08]'
              }`}
              style={chartTab === tab.key ? { backgroundColor: tab.color } : undefined}
            >
              <Icon className="w-3 h-3" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* KM Chart */}
      {chartTab === 'km' && (
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
            <XAxis dataKey="month" tick={{ fill: '#86868b', fontSize: 9 }} />
            <YAxis tick={{ fill: '#86868b', fontSize: 9 }} width={40} />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload;
                return (
                  <div className="bg-white/90 backdrop-blur-xl border border-white/60 rounded-xl px-3 py-2 shadow-lg text-xs">
                    <p className="text-[#86868b]">{label}</p>
                    <p className="font-bold text-[#1d1d1f]">{Number(payload[0].value).toLocaleString()} ק״מ</p>
                    {d.mileage > 0 && <p className="text-[#86868b]">מד: {d.mileage.toLocaleString()}</p>}
                  </div>
                );
              }}
            />
            {avg > 0 && <ReferenceLine y={avg} stroke="#007AFF" strokeDasharray="3 3" />}
            <Bar dataKey="km" radius={[3, 3, 0, 0]}>
              {chartData.map((entry, i) => {
                const deviation = avg > 0 ? ((entry.km - avg) / avg) * 100 : 0;
                let fill = '#007AFF';
                if (deviation > 30) fill = '#ff9500';
                else if (deviation < -30) fill = '#5ac8fa';
                if (!entry.reported && entry.km > 0) fill = '#86868b';
                return <Cell key={i} fill={fill} fillOpacity={0.7} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}

      {/* Fuel Consumption Chart */}
      {chartTab === 'fuel' && (
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
            <XAxis dataKey="month" tick={{ fill: '#86868b', fontSize: 9 }} />
            <YAxis tick={{ fill: '#86868b', fontSize: 9 }} width={45} tickFormatter={v => `${v}L`} />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload;
                return (
                  <div className="bg-white/90 backdrop-blur-xl border border-white/60 rounded-xl px-3 py-2 shadow-lg text-xs">
                    <p className="text-[#86868b]">{label}</p>
                    <p className="font-bold text-[#ff9500]">{Number(d.fuel).toFixed(1)} ליטר</p>
                    {d.km > 0 && d.fuel > 0 && (
                      <p className="text-[#86868b]">{(d.km / d.fuel).toFixed(1)} ק״מ/ליטר</p>
                    )}
                  </div>
                );
              }}
            />
            {avgFuel > 0 && <ReferenceLine y={avgFuel} stroke="#ff9500" strokeDasharray="3 3" />}
            <Bar dataKey="fuel" radius={[3, 3, 0, 0]}>
              {chartData.map((entry, i) => {
                const deviation = avgFuel > 0 ? ((entry.fuel - avgFuel) / avgFuel) * 100 : 0;
                let fill = '#ff9500';
                if (deviation > 30) fill = '#ff3b30';
                else if (deviation < -30) fill = '#34c759';
                return <Cell key={i} fill={fill} fillOpacity={entry.fuel > 0 ? 0.7 : 0.15} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}

      {/* Cost Chart */}
      {chartTab === 'cost' && (
        <ResponsiveContainer width="100%" height={160}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id={`costGradient-${vehicleId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#34c759" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#34c759" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
            <XAxis dataKey="month" tick={{ fill: '#86868b', fontSize: 9 }} />
            <YAxis tick={{ fill: '#86868b', fontSize: 9 }} width={50} tickFormatter={v => `₪${v}`} />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload;
                return (
                  <div className="bg-white/90 backdrop-blur-xl border border-white/60 rounded-xl px-3 py-2 shadow-lg text-xs">
                    <p className="text-[#86868b]">{label}</p>
                    <p className="font-bold text-[#34c759]">{formatIls(Number(d.cost))}</p>
                    {d.fuel > 0 && (
                      <p className="text-[#86868b]">₪{(d.cost / d.fuel).toFixed(2)} / ליטר</p>
                    )}
                  </div>
                );
              }}
            />
            {avgCost > 0 && <ReferenceLine y={avgCost} stroke="#34c759" strokeDasharray="3 3" />}
            <Area
              type="monotone"
              dataKey="cost"
              stroke="#34c759"
              strokeWidth={2}
              fill={`url(#costGradient-${vehicleId})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
