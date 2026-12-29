"use client";

import React, { useEffect, useState } from "react";
import { X, Repeat, ArrowRightLeft } from "lucide-react";
import type {
  AccountDTO,
  CategoryDTO,
  TransactionDTO,
  TransactionScope,
  TransactionType,
} from "@/types";
import { toInputDate } from "@/lib/format";
import { useToast } from "@/components/ToastProvider";

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  accounts: AccountDTO[];
  categories: CategoryDTO[];
  initialData?: TransactionDTO | null;
}

export function TransactionModal({
  isOpen,
  onClose,
  onSaved,
  accounts,
  categories,
  initialData,
}: TransactionModalProps) {
  const { showToast } = useToast();
  const [type, setType] = useState<TransactionType>("expense");
  const [scope, setScope] = useState<TransactionScope>("personal");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const filteredCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    if (!isOpen) return;

    if (initialData) {
      setType(initialData.type);
      setScope(initialData.scope);
      setAmount(String(initialData.amount));
      setAccountId(
        typeof initialData.accountId === "string"
          ? initialData.accountId
          : initialData.accountId?._id || ""
      );
      setToAccountId(
        typeof initialData.toAccountId === "string"
          ? initialData.toAccountId
          : initialData.toAccountId?._id || ""
      );
      setCategoryId(
        typeof initialData.categoryId === "string"
          ? initialData.categoryId
          : initialData.categoryId?._id || ""
      );
      setDate(toInputDate(initialData.date));
      setNote(initialData.note || "");
      setIsRecurring(Boolean(initialData.isRecurring));
    } else {
      setType("expense");
      setScope("personal");
      setAmount("");
      setAccountId(accounts[0]?._id || "");
      setToAccountId(accounts[1]?._id || "");
      const defaultCat = categories.find((c) => c.type === "expense");
      setCategoryId(defaultCat?._id || "");
      setDate(toInputDate());
      setNote("");
      setIsRecurring(false);
    }
  }, [isOpen, initialData, accounts, categories]);

  useEffect(() => {
    if (type !== "transfer") {
      const matching = categories.filter((c) => c.type === type);
      if (matching.length > 0 && !matching.some((c) => c._id === categoryId)) {
        setCategoryId(matching[0]._id);
      }
    }
  }, [type, categories, categoryId]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) {
      showToast("Please enter an amount greater than 0", "error");
      return;
    }
    if (!accountId) {
      showToast("Please select an account", "error");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        type,
        scope,
        amount: Number(amount),
        accountId,
        toAccountId: type === "transfer" ? toAccountId : null,
        categoryId: type === "transfer" ? null : categoryId,
        date,
        note,
        isRecurring,
      };

      const url = initialData
        ? `/api/transactions/${initialData._id}`
        : "/api/transactions";
      const method = initialData ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save transaction");
      }

      showToast(
        initialData ? "Transaction updated" : "Transaction recorded",
        "success"
      );
      onSaved();
      onClose();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to save transaction";
      showToast(message, "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-white/10 bg-gray-900/95 backdrop-blur-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="text-base font-semibold text-white">
            {initialData ? "Edit Transaction" : "Quick Add Transaction"}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white transition-colors"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Type Tabs */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-black/40 p-1 border border-white/5">
            {(["expense", "income", "transfer"] as TransactionType[]).map(
              (t) => {
                const active = type === t;
                const activeClass =
                  t === "expense"
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                    : t === "income"
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                    : "bg-blue-500/20 text-blue-300 border-blue-500/40";
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`rounded-lg py-2 text-xs font-semibold capitalize border transition-all ${
                      active
                        ? activeClass
                        : "border-transparent text-gray-400 hover:text-gray-200"
                    }`}
                  >
                    {t}
                  </button>
                );
              }
            )}
          </div>

          {/* Scope Toggle + Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">
                Amount
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-base font-semibold text-white placeholder-gray-600 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">
                Scope
              </label>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-black/40 p-1 border border-white/10">
                {(["personal", "business"] as TransactionScope[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScope(s)}
                    className={`rounded-lg py-2 text-xs font-medium capitalize transition-all ${
                      scope === s
                        ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow"
                        : "text-gray-400 hover:text-gray-200"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Account & ToAccount / Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">
                {type === "transfer" ? "From Account" : "Account / Wallet"}
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/60 px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                {accounts.map((acc) => (
                  <option key={acc._id} value={acc._id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            {type === "transfer" ? (
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  To Account
                </label>
                <div className="relative">
                  <select
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/60 px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  >
                    {accounts
                      .filter((a) => a._id !== accountId)
                      .map((acc) => (
                        <option key={acc._id} value={acc._id}>
                          {acc.name}
                        </option>
                      ))}
                  </select>
                  <ArrowRightLeft className="pointer-events-none absolute right-8 top-3 h-4 w-4 text-blue-400" />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/60 px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                >
                  {filteredCategories.map((cat) => (
                    <option key={cat._id} value={cat._id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Date & Recurring */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/60 px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 cursor-pointer hover:border-white/20 transition-colors">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-4 w-4 rounded border-gray-600 bg-gray-800 text-blue-600 focus:ring-blue-500"
              />
              <Repeat className="h-4 w-4 text-purple-400" />
              <span className="text-sm text-gray-200">Recurring</span>
            </label>
          </div>

          {/* Note */}
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">
              Note (optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., AWS hosting invoice, Client milestone, Lunch..."
              maxLength={300}
              className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-gray-600 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-gray-300 hover:bg-white/5 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 hover:from-blue-500 hover:to-purple-500 disabled:opacity-50 transition-all"
            >
              {submitting
                ? "Saving..."
                : initialData
                ? "Save Changes"
                : "Add Transaction"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
