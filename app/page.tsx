"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Wallet,
  Pencil,
  Trash2,
  ArrowRight,
  ArrowLeftRight,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { TransactionModal } from "@/components/TransactionModal";
import { DashboardCharts } from "@/components/DashboardCharts";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useToast } from "@/components/ToastProvider";
import { formatCurrency, formatShortDate, MONTH_NAMES } from "@/lib/format";
import type {
  AccountDTO,
  AnalyticsResponse,
  CategoryDTO,
  PopulatedRef,
  TransactionDTO,
  UserDTO,
} from "@/types";

export default function DashboardPage() {
  const { showToast } = useToast();
  const [currentYear, setCurrentYear] = useState(2026);
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(12);
  const [scope, setScope] = useState<"all" | "personal" | "business">("all");

  useEffect(() => {
    const d = new Date();
    setCurrentYear(d.getFullYear());
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
  }, []);

  const [user, setUser] = useState<UserDTO | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [accounts, setAccounts] = useState<AccountDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [recentTx, setRecentTx] = useState<TransactionDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionDTO | null>(null);

  const currency = user?.currency || "PKR";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, analyticsRes, accRes, catRes, txRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/analytics?year=${year}&month=${month}&scope=${scope}`),
        fetch("/api/accounts"),
        fetch("/api/categories"),
        fetch(
          `/api/transactions?limit=10${
            scope !== "all" ? `&scope=${scope}` : ""
          }`
        ),
      ]);

      if (meRes.ok) {
        const meData = await meRes.json();
        setUser(meData.user);
      }
      if (analyticsRes.ok) {
        setAnalytics(await analyticsRes.json());
      }
      if (accRes.ok) {
        const accData = await accRes.json();
        setAccounts(accData.accounts || []);
      }
      if (catRes.ok) {
        const catData = await catRes.json();
        setCategories(catData.categories || []);
      }
      if (txRes.ok) {
        const txData = await txRes.json();
        setRecentTx(txData.transactions || []);
      }
    } catch {
      showToast("Failed to load dashboard data", "error");
    } finally {
      setLoading(false);
    }
  }, [year, month, scope, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleDelete(id: string) {
    if (!confirm("Delete this transaction? Account balances will be reverted.")) {
      return;
    }
    try {
      const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete");
      }
      showToast("Transaction deleted", "success");
      loadData();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete transaction",
        "error"
      );
    }
  }

  const kpis = analytics?.kpis ?? {
    totalIncome: 0,
    totalExpense: 0,
    netSavings: 0,
    totalBalance: 0,
  };

  return (
    <AppShell
      userName={user?.name}
      onQuickAdd={() => {
        setEditingTx(null);
        setModalOpen(true);
      }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Overview
          </h1>
          <p className="text-sm text-gray-400">
            Track your personal &amp; business cashflow in real time
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-white/10 bg-gray-900/80 p-1">
            {(["all", "personal", "business"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setScope(s)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-all ${
                  scope === s
                    ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-xl border border-white/10 bg-gray-900/90 px-3 py-2 text-xs font-medium text-white focus:border-blue-500 focus:outline-none"
          >
            {MONTH_NAMES.map((mName, idx) => (
              <option key={mName} value={idx + 1}>
                {mName}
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

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <KpiCard
          title="Total Income"
          value={formatCurrency(kpis.totalIncome, currency)}
          subtitle={`${MONTH_NAMES[month - 1]} ${year}`}
          icon={<TrendingUp className="h-5 w-5 text-emerald-400" />}
          accent="from-emerald-500/20 to-emerald-500/5 border-emerald-500/20"
          loading={loading}
        />
        <KpiCard
          title="Total Expenses"
          value={formatCurrency(kpis.totalExpense, currency)}
          subtitle={`${MONTH_NAMES[month - 1]} ${year}`}
          icon={<TrendingDown className="h-5 w-5 text-rose-400" />}
          accent="from-rose-500/20 to-rose-500/5 border-rose-500/20"
          loading={loading}
        />
        <KpiCard
          title="Net Savings"
          value={formatCurrency(kpis.netSavings, currency)}
          subtitle={
            kpis.totalIncome > 0
              ? `${Math.round(
                  (kpis.netSavings / kpis.totalIncome) * 100
                )}% savings rate`
              : "No income this month"
          }
          icon={<PiggyBank className="h-5 w-5 text-purple-400" />}
          accent="from-purple-500/20 to-purple-500/5 border-purple-500/20"
          loading={loading}
        />
        <KpiCard
          title="Total Balance"
          value={formatCurrency(kpis.totalBalance, currency)}
          subtitle={`Across ${accounts.length} wallet${
            accounts.length === 1 ? "" : "s"
          }`}
          icon={<Wallet className="h-5 w-5 text-blue-400" />}
          accent="from-blue-500/20 to-blue-500/5 border-blue-500/20"
          loading={loading}
        />
      </div>

      <div className="mb-6">
        <DashboardCharts
          monthlyTrend={analytics?.monthlyTrend || []}
          categoryBreakdown={analytics?.categoryBreakdown || []}
          currency={currency}
        />
      </div>

      <div className="rounded-2xl border border-white/10 bg-gray-900/70 backdrop-blur-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Recent Transactions
            </h3>
            <p className="text-xs text-gray-400">Latest 10 entries</p>
          </div>
          <Link
            href="/transactions"
            className="flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors"
          >
            View All
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentTx.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            No transactions yet. Click{" "}
            <button
              onClick={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
              className="text-blue-400 hover:underline"
            >
              + Add Transaction
            </button>{" "}
            to log your first entry.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {recentTx.map((tx) => {
              const cat = tx.categoryId as PopulatedRef | null;
              const acc = tx.accountId as PopulatedRef | null;
              const toAcc = tx.toAccountId as PopulatedRef | null;
              const isTransfer = tx.type === "transfer";

              return (
                <div
                  key={tx._id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10"
                      style={{
                        backgroundColor: isTransfer
                          ? "rgba(59,130,246,0.15)"
                          : `${cat?.color || "#3b82f6"}22`,
                        color: isTransfer ? "#60a5fa" : cat?.color || "#60a5fa",
                      }}
                    >
                      {isTransfer ? (
                        <ArrowLeftRight className="h-4 w-4" />
                      ) : (
                        <CategoryIcon name={cat?.icon} className="h-4 w-4" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-white truncate">
                          {isTransfer
                            ? `${acc?.name || "Account"} → ${
                                toAcc?.name || "Account"
                              }`
                            : cat?.name || "Uncategorized"}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                            tx.scope === "business"
                              ? "bg-purple-500/15 text-purple-300 border border-purple-500/30"
                              : "bg-blue-500/15 text-blue-300 border border-blue-500/30"
                          }`}
                        >
                          {tx.scope}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 truncate">
                        {formatShortDate(tx.date)} • {acc?.name || "Wallet"}
                        {tx.note ? ` — ${tx.note}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-sm font-semibold ${
                        tx.type === "income"
                          ? "text-emerald-400"
                          : tx.type === "expense"
                          ? "text-rose-400"
                          : "text-blue-400"
                      }`}
                    >
                      {tx.type === "income"
                        ? "+"
                        : tx.type === "expense"
                        ? "-"
                        : ""}
                      {formatCurrency(tx.amount, currency)}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditingTx(tx);
                          setModalOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white transition-colors"
                        aria-label="Edit transaction"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(tx._id)}
                        className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                        aria-label="Delete transaction"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <TransactionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadData}
        accounts={accounts}
        categories={categories}
        initialData={editingTx}
      />
    </AppShell>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
  accent,
  loading,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  accent: string;
  loading: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border bg-gradient-to-br ${accent} bg-gray-900/70 backdrop-blur-md p-5 transition-all hover:border-white/20`}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-gray-400">{title}</span>
        <div className="rounded-xl bg-black/40 p-2 border border-white/10">
          {icon}
        </div>
      </div>
      {loading ? (
        <div className="h-7 w-28 animate-pulse rounded-lg bg-white/10 mb-1" />
      ) : (
        <p className="text-2xl font-bold text-white tracking-tight">{value}</p>
      )}
      <p className="text-xs text-gray-400 mt-1">{subtitle}</p>
    </div>
  );
}
