// src/components/dashboard/WeeklyCashflowChart.tsx
"use client";

import React, { useState } from "react";
import { BarChart3 } from "lucide-react";
import { GlassCard } from "@/components/ui";
import type { ChartPoint } from "@/data/initial-mock-data";
import { formatRupiah } from "@/lib/format";

interface WeeklyCashflowChartProps {
  title: string;
  subtitle: string;
  data: ChartPoint[];
  showNetProfit?: boolean;
}

export function WeeklyCashflowChart({
  title,
  subtitle,
  data,
  showNetProfit = true,
}: WeeklyCashflowChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const maxValue = Math.max(
    1,
    ...data.map((d) => (showNetProfit ? Math.max(d.sales, d.netProfit) : d.sales))
  );

  const totalWeeklySales = data.reduce((sum, d) => sum + d.sales, 0);
  const totalWeeklyProfit = data.reduce((sum, d) => sum + d.netProfit, 0);

  return (
    <GlassCard variant="card" className="flex flex-col justify-between p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-sulo-navy/10 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sulo-navy/10 text-sulo-navy">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-sulo-navy">{title}</h2>
            <p className="text-xs text-sulo-navy/60">{subtitle}</p>
          </div>
        </div>

        {/* Legenda & Ringkasan Mingguan */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-sulo-navy" />
            <span className="text-sulo-navy/70">Omzet:</span>
            <span className="tabular-currency font-extrabold text-sulo-navy">
              {formatRupiah(totalWeeklySales)}
            </span>
          </div>

          {showNetProfit && (
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-gradient-to-t from-sulo-flame to-sulo-amber" />
              <span className="text-sulo-navy/70">Laba Bersih:</span>
              <span className="tabular-currency font-extrabold text-sulo-flame">
                {formatRupiah(totalWeeklyProfit)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Area Grafik Batang */}
      <div className="mt-6 grid grid-cols-7 items-end gap-2 sm:gap-4 pt-6">
        {data.map((point, idx) => {
          const salesHeightPct = Math.max(8, Math.round((point.sales / maxValue) * 100));
          const profitHeightPct = Math.max(6, Math.round((point.netProfit / maxValue) * 100));
          const isHovered = hoveredIndex === idx;

          return (
            <div
              key={point.label}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
              className="group relative flex flex-col items-center"
            >
              {/* Tooltip Hover */}
              {isHovered && (
                <div className="pointer-events-none absolute -top-14 z-20 w-40 rounded-xl border border-sulo-navy/15 bg-sulo-navy px-2.5 py-1.5 text-[10px] text-white shadow-lg">
                  <p className="font-bold text-sulo-amber">{point.label} — Ringkasan</p>
                  <p className="tabular-currency mt-0.5">
                    Omzet: {formatRupiah(point.sales)}
                  </p>
                  {showNetProfit && (
                    <p className="tabular-currency text-orange-200">
                      Laba: {formatRupiah(point.netProfit)}
                    </p>
                  )}
                </div>
              )}

              {/* Pasangan Batang */}
              <div className="flex h-44 w-full items-end justify-center gap-1 sm:gap-1.5">
                <div
                  style={{ height: `${salesHeightPct}%` }}
                  className="w-full max-w-[18px] rounded-t-lg bg-sulo-navy transition-all duration-300 group-hover:bg-sulo-navy/85"
                />
                {showNetProfit && (
                  <div
                    style={{ height: `${profitHeightPct}%` }}
                    className="w-full max-w-[18px] rounded-t-lg bg-gradient-to-t from-sulo-flame via-sulo-tangerine to-sulo-amber transition-all duration-300 group-hover:brightness-110"
                  />
                )}
              </div>

              <span className="mt-2.5 text-[11px] font-bold text-sulo-navy/75">
                {point.label}
              </span>
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}