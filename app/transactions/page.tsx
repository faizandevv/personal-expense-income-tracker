"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Download,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ArrowLeftRight,
  Repeat,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { TransactionModal } from "@/components/TransactionModal";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useToast } from "@/components/ToastProvider";
import { formatCurrency, formatShortDate, toInputDate } from "@/lib/format";
import type {
  AccountDTO,
  CategoryDTO,
  PopulatedRef,
  TransactionDTO,
  UserDTO,
} from "@/types";

type DatePreset = "all" | "today" | "week" | "month" | "year" | "custom";

function getPresetDates(preset: DatePreset): { start: string; end: string } {
  if (preset === "all" || preset === "custom") {
    return { start: "", end: "" };
  }
  const now = new Date();
  if (preset === "today") {
    const today = toInputDate(now);
    return { start: today, end: today };
  }
  if (preset === "week") {
    const d = new Date(now);
    d.setDate(d.getDate() - d.getDay());
    return { start: toInputDate(d), end: toInputDate(now) };
  }
  if (preset === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start: toInputDate(start), end: toInputDate(now) };
  }
  if (preset === "year") {
    const start = new Date(now.getFullYear(), 0, 1);
    return { start: toInputDate(start), end: toInputDate(now) };
  }
  return { start: "", end: "" };
}

export default function TransactionsPage() {
  const { showToast } = useToast();
  const [user, setUser] = useState<UserDTO | null>(null);
  const [accounts, setAccounts] = useState<AccountDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [transactions, setTransactions] = useState<TransactionDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [scope, setScope] = useState("all");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [preset, setPreset] = useState<DatePreset>("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionDTO | null>(null);

  const currency = user?.currency || "PKR";

  const dateRange = useMemo(() => {
    if (preset === "custom") {
      return { start: customStart, end: customEnd };
    }
    return getPresetDates(preset);
  }, [preset, customStart, customEnd]);

  const buildQueryString = useCallback(
    (extra?: Record<string, string>) => {
      const params = new URLSearchParams();
      if (type !== "all") params.set("type", type);
      if (scope !== "all") params.set("scope", scope);
      if (accountId) params.set("accountId", accountId);
      if (categoryId) params.set("categoryId", categoryId);
      if (search.trim()) params.set("search", search.trim());
      if (dateRange.start) params.set("startDate", dateRange.start);
      if (dateRange.end) params.set("endDate", dateRange.end);
      params.set("page", String(page));
      params.set("limit", "15");
      if (extra) {
        Object.entries(extra).forEach(([k, v]) => params.set(k, v));
      }
      return params.toString();
    },
    [type, scope, accountId, categoryId, search, dateRange, page]
  );

  const loadMeta = useCallback(async () => {
    const [meRes, accRes, catRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/accounts"),
      fetch("/api/categories"),
    ]);
    if (meRes.ok) setUser((await meRes.json()).user);
    if (accRes.ok) setAccounts((await accRes.json()).accounts || []);
    if (catRes.ok) setCategories((await catRes.json()).categories || []);
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/transactions?${buildQueryString()}`);
      if (!res.ok) throw new Error("Failed to load transactions");
      const data = await res.json();
      setTransactions(data.transactions || []);
      setTotalPages(data.pagination?.totalPages || 1);
      setTotalCount(data.pagination?.total || 0);
    } catch {
      showToast("Failed to load transactions", "error");
    } finally {
      setLoading(false);
    }
  }, [buildQueryString, showToast]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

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
      loadTransactions();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete",
        "error"
      );
    }
  }

  function handleExportCsv() {
    const qs = buildQueryString({ export: "csv" });
    window.location.href = `/api/transactions?${qs}`;
  }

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
            Transactions
          </h1>
          <p className="text-sm text-gray-400">
            {totalCount} matching record{totalCount === 1 ? "" : "s"}
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-gray-900/90 px-4 py-2.5 text-xs font-semibold text-white hover:border-blue-500/40 hover:bg-blue-600/10 transition-all self-start sm:self-auto"
        >
          <Download className="h-4 w-4 text-blue-400" />
          Export CSV
        </button>
      </div>

      {/* Filters Panel */}
      <div className="rounded-2xl border border-white/10 bg-gray-900/70 backdrop-blur-md p-4 mb-6 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search */}
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-gray-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search notes..."
              className="w-full rounded-xl border border-white/10 bg-black/50 pl-10 pr-4 py-2 text-sm text-white placeholder-gray-600 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <select
            value={type}
            onChange={(e) => {
              setPage(1);
              setType(e.target.value);
            }}
            className="rounded-xl border border-white/10 bg-black/60 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
            <option value="transfer">Transfer</option>
          </select>

          <select
            value={scope}
            onChange={(e) => {
              setPage(1);
              setScope(e.target.value);
            }}
            className="rounded-xl border border-white/10 bg-black/60 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Scopes</option>
            <option value="personal">Personal</option>
            <option value="business">Business</option>
          </select>

          <select
            value={accountId}
            onChange={(e) => {
              setPage(1);
              setAccountId(e.target.value);
            }}
            className="rounded-xl border border-white/10 bg-black/60 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Accounts</option>
            {accounts.map((a) => (
              <option key={a._id} value={a._id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <select
            value={categoryId}
            onChange={(e) => {
              setPage(1);
              setCategoryId(e.target.value);
            }}
            className="rounded-xl border border-white/10 bg-black/60 px-3 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} ({c.type})
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1">
            {(
              [
                ["all", "All Time"],
                ["today", "Today"],
                ["week", "This Week"],
                ["month", "This Month"],
                ["year", "This Year"],
                ["custom", "Custom"],
              ] as [DatePreset, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => {
                  setPage(1);
                  setPreset(key);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  preset === key
                    ? "bg-blue-600 text-white"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {preset === "custom" && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => {
                  setPage(1);
                  setCustomStart(e.target.value);
                }}
                className="rounded-xl border border-white/10 bg-black/60 px-2.5 py-1.5 text-xs text-white"
              />
              <span className="text-xs text-gray-500">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => {
                  setPage(1);
                  setCustomEnd(e.target.value);
                }}
                className="rounded-xl border border-white/10 bg-black/60 px-2.5 py-1.5 text-xs text-white"
              />
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-white/10 bg-gray-900/70 backdrop-blur-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-black/30 text-xs uppercase text-gray-400">
              <tr>
                <th className="px-5 py-3.5 font-medium">Category / Transfer</th>
                <th className="px-5 py-3.5 font-medium">Account</th>
                <th className="px-5 py-3.5 font-medium">Scope</th>
                <th className="px-5 py-3.5 font-medium">Date</th>
                <th className="px-5 py-3.5 font-medium">Note</th>
                <th className="px-5 py-3.5 font-medium text-right">Amount</th>
                <th className="px-5 py-3.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-gray-500"
                  >
                    Loading transactions...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-gray-500"
                  >
                    No transactions match your filters.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => {
                  const cat = tx.categoryId as PopulatedRef | null;
                  const acc = tx.accountId as PopulatedRef | null;
                  const toAcc = tx.toAccountId as PopulatedRef | null;
                  const isTransfer = tx.type === "transfer";

                  return (
                    <tr
                      key={tx._id}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10"
                            style={{
                              backgroundColor: isTransfer
                                ? "rgba(59,130,246,0.15)"
                                : `${cat?.color || "#3b82f6"}22`,
                              color: isTransfer
                                ? "#60a5fa"
                                : cat?.color || "#60a5fa",
                            }}
                          >
                            {isTransfer ? (
                              <ArrowLeftRight className="h-4 w-4" />
                            ) : (
                              <CategoryIcon
                                name={cat?.icon}
                                className="h-4 w-4"
                              />
                            )}
                          </div>
                          <span className="font-medium text-white">
                            {isTransfer
                              ? "Transfer"
                              : cat?.name || "Uncategorized"}
                          </span>
                          {tx.isRecurring && (
                            <Repeat
                              className="h-3.5 w-3.5 text-purple-400"
                              aria-label="Recurring"
                            />
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-gray-300">
                        {isTransfer
                          ? `${acc?.name || "?"} → ${toAcc?.name || "?"}`
                          : acc?.name || "-"}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                            tx.scope === "business"
                              ? "bg-purple-500/15 text-purple-300 border border-purple-500/30"
                              : "bg-blue-500/15 text-blue-300 border border-blue-500/30"
                          }`}
                        >
                          {tx.scope}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-gray-400 whitespace-nowrap">
                        {formatShortDate(tx.date)}
                      </td>
                      <td className="px-5 py-3.5 text-gray-400 max-w-xs truncate">
                        {tx.note || "—"}
                      </td>
                      <td
                        className={`px-5 py-3.5 text-right font-semibold whitespace-nowrap ${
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
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={() => {
                            setEditingTx(tx);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white transition-colors"
                          aria-label="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(tx._id)}
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                          aria-label="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 text-xs text-gray-400">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 hover:bg-white/5 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 hover:bg-white/5 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <TransactionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadTransactions}
        accounts={accounts}
        categories={categories}
        initialData={editingTx}
      />
    </AppShell>
  );
}
