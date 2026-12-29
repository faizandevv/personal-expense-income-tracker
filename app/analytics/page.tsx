"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { formatCurrency, MONTH_NAMES } from "@/lib/format";
import { CategoryIcon } from "@/components/CategoryIcon";
import type { AnalyticsResponse, UserDTO } from "@/types";

export default function AnalyticsPage() {
  const { showToast } = useToast();
  const [currentYear, setCurrentYear] = useState(2026);
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(12);

  useEffect(() => {
    const d = new Date();
    setCurrentYear(d.getFullYear());
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
  }, []);
  const [user, setUser] = useState<UserDTO | null>(null);
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const currency = user?.currency || "PKR";

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, analyticsRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/analytics?year=${year}&month=${month}`),
      ]);
      if (meRes.ok) setUser((await meRes.json()).user);
      if (analyticsRes.ok) setData(await analyticsRes.json());
    } catch {
      showToast("Failed to load analytics", "error");
    } finally {
      setLoading(false);
    }
  }, [year, month, showToast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const yearlyTotals = (data?.monthlyTrend || []).reduce(
    (acc, m) => ({
      income: acc.income + m.income,
      expense: acc.expense + m.expense,
      netSavings: acc.netSavings + m.netSavings,
    }),
    { income: 0, expense: 0, netSavings: 0 }
  );

  const yearlySavingsRate =
    yearlyTotals.income > 0
      ? Math.round((yearlyTotals.netSavings / yearlyTotals.income) * 1000) / 10
      : 0;

  return (
    <AppShell userName={user?.name}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Analytics &amp; Budgets
          </h1>
          <p className="text-sm text-gray-400">
            Server-side MongoDB aggregation for {year}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-xl border border-white/10 bg-gray-900/90 px-3 py-2 text-xs font-medium text-white focus:border-blue-500 focus:outline-none"
          >
            {MONTH_NAMES.map((mName, idx) => (
              <option key={mName} value={idx + 1}>
                {mName} (Budgets)
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-white/10 bg-gray-900/90 px-3 py-2 text-xs font-medium text-white focus:border-blue-500 focus:outline-none"
          >
            {[
              currentYear - 2,
              currentYear - 1,
              currentYear,
              currentYear + 1,
            ].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Personal vs Business Snapshot */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="rounded-2xl border border-blue-500/20 bg-gray-900/70 backdrop-blur-md p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-400 mb-3">
            Personal ({MONTH_NAMES[month - 1]} {year})
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-gray-400">Income</p>
              <p className="text-lg font-bold text-emerald-400">
                {formatCurrency(
                  data?.scopeBreakdown.personal.income || 0,
                  currency
                )}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Expenses</p>
              <p className="text-lg font-bold text-rose-400">
                {formatCurrency(
                  data?.scopeBreakdown.personal.expense || 0,
                  currency
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-purple-500/20 bg-gray-900/70 backdrop-blur-md p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-purple-400 mb-3">
            Business ({MONTH_NAMES[month - 1]} {year})
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-gray-400">Revenue</p>
              <p className="text-lg font-bold text-emerald-400">
                {formatCurrency(
                  data?.scopeBreakdown.business.income || 0,
                  currency
                )}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Expenses</p>
              <p className="text-lg font-bold text-rose-400">
                {formatCurrency(
                  data?.scopeBreakdown.business.expense || 0,
                  currency
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Category Budget vs Actual Progress Bars */}
      <div className="rounded-2xl border border-white/10 bg-gray-900/70 backdrop-blur-md p-5 mb-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-white">
            Monthly Budget vs. Actual ({MONTH_NAMES[month - 1]} {year})
          </h2>
          <p className="text-xs text-gray-400">
            Bars turn amber at 80% and red at 100% of your monthly cap
          </p>
        </div>

        {loading ? (
          <p className="text-sm text-gray-500">Loading budgets...</p>
        ) : (data?.budgetProgress || []).length === 0 ? (
          <p className="text-sm text-gray-500">
            No monthly budgets configured. Add budget caps to expense categories
            in Settings.
          </p>
        ) : (
          <div className="space-y-4">
            {data!.budgetProgress.map((item) => {
              const pct = item.percentage;
              const barWidth = Math.min(100, pct);
              const barColor =
                pct >= 100
                  ? "bg-rose-500"
                  : pct >= 80
                  ? "bg-amber-500"
                  : "bg-blue-500";
              const textColor =
                pct >= 100
                  ? "text-rose-400"
                  : pct >= 80
                  ? "text-amber-400"
                  : "text-gray-300";

              return (
                <div key={item.categoryId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-md"
                        style={{
                          backgroundColor: `${item.color}22`,
                          color: item.color,
                        }}
                      >
                        <CategoryIcon name={item.icon} className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-medium text-white">
                        {item.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400">
                        {formatCurrency(item.total, currency)} /{" "}
                        {formatCurrency(item.monthlyBudget || 0, currency)}
                      </span>
                      <span className={`font-semibold ${textColor}`}>
                        {pct}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-black/60 overflow-hidden border border-white/5">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Month-by-Month Summary Table */}
      <div className="rounded-2xl border border-white/10 bg-gray-900/70 backdrop-blur-md overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10">
          <h2 className="text-base font-semibold text-white">
            {year} Month-by-Month Summary
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-black/30 text-xs uppercase text-gray-400">
              <tr>
                <th className="px-5 py-3 font-medium">Month</th>
                <th className="px-5 py-3 font-medium text-right">Income</th>
                <th className="px-5 py-3 font-medium text-right">Expenses</th>
                <th className="px-5 py-3 font-medium text-right">
                  Net Savings
                </th>
                <th className="px-5 py-3 font-medium text-right">
                  Savings Rate
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(data?.monthlyTrend || []).map((row) => (
                <tr
                  key={row.month}
                  className={`hover:bg-white/[0.02] ${
                    row.month === month ? "bg-blue-600/10" : ""
                  }`}
                >
                  <td className="px-5 py-3 font-medium text-white">
                    {row.label} {year}
                  </td>
                  <td className="px-5 py-3 text-right text-emerald-400">
                    {formatCurrency(row.income, currency)}
                  </td>
                  <td className="px-5 py-3 text-right text-rose-400">
                    {formatCurrency(row.expense, currency)}
                  </td>
                  <td
                    className={`px-5 py-3 text-right font-medium ${
                      row.netSavings >= 0 ? "text-white" : "text-rose-400"
                    }`}
                  >
                    {formatCurrency(row.netSavings, currency)}
                  </td>
                  <td className="px-5 py-3 text-right text-gray-300">
                    {row.savingsRate}%
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-white/15 bg-black/40 font-semibold">
              <tr>
                <td className="px-5 py-3.5 text-white">Total ({year})</td>
                <td className="px-5 py-3.5 text-right text-emerald-400">
                  {formatCurrency(yearlyTotals.income, currency)}
                </td>
                <td className="px-5 py-3.5 text-right text-rose-400">
                  {formatCurrency(yearlyTotals.expense, currency)}
                </td>
                <td className="px-5 py-3.5 text-right text-white">
                  {formatCurrency(yearlyTotals.netSavings, currency)}
                </td>
                <td className="px-5 py-3.5 text-right text-blue-400">
                  {yearlySavingsRate}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
