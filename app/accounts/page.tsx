"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Wallet,
  Landmark,
  CreditCard,
  Banknote,
  Plus,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { formatCurrency } from "@/lib/format";
import type { AccountDTO, AccountType, UserDTO } from "@/types";

const ACCOUNT_TYPE_ICON: Record<AccountType, React.ReactNode> = {
  cash: <Banknote className="h-5 w-5 text-emerald-400" />,
  bank: <Landmark className="h-5 w-5 text-blue-400" />,
  wallet: <Wallet className="h-5 w-5 text-purple-400" />,
  card: <CreditCard className="h-5 w-5 text-amber-400" />,
};

export default function AccountsPage() {
  const { showToast } = useToast();
  const [user, setUser] = useState<UserDTO | null>(null);
  const [accounts, setAccounts] = useState<AccountDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AccountDTO | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("bank");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [saving, setSaving] = useState(false);

  const currency = user?.currency || "PKR";

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, accRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/accounts"),
      ]);
      if (meRes.ok) setUser((await meRes.json()).user);
      if (accRes.ok) setAccounts((await accRes.json()).accounts || []);
    } catch {
      showToast("Failed to load accounts", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  function openNew() {
    setEditing(null);
    setName("");
    setType("bank");
    setOpeningBalance("0");
    setModalOpen(true);
  }

  function openEdit(acc: AccountDTO) {
    setEditing(acc);
    setName(acc.name);
    setType(acc.type);
    setOpeningBalance(String(acc.openingBalance));
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/accounts/${editing._id}` : "/api/accounts";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          type,
          openingBalance: Number(openingBalance),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save account");
      showToast(editing ? "Account updated" : "Account created", "success");
      setModalOpen(false);
      loadAccounts();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Failed to save account",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this account?")) return;
    try {
      const res = await fetch(`/api/accounts/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete");
      showToast("Account deleted", "success");
      loadAccounts();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete account",
        "error"
      );
    }
  }

  const totalBalance = accounts.reduce((s, a) => s + a.currentBalance, 0);

  return (
    <AppShell userName={user?.name}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Accounts &amp; Wallets
          </h1>
          <p className="text-sm text-gray-400">
            Total liquidity:{" "}
            <span className="font-semibold text-white">
              {formatCurrency(totalBalance, currency)}
            </span>
          </p>
        </div>

        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:from-blue-500 hover:to-purple-500 transition-all self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Add Wallet
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-2xl border border-white/10 bg-gray-900/60"
            />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-gray-900/70 p-10 text-center text-sm text-gray-500">
          No accounts yet. Click &ldquo;Add Wallet&rdquo; to create your first
          wallet or bank account.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {accounts.map((acc) => (
            <div
              key={acc._id}
              className="rounded-2xl border border-white/10 bg-gray-900/70 backdrop-blur-md p-5 flex flex-col justify-between hover:border-white/20 transition-all"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/50 border border-white/10">
                    {ACCOUNT_TYPE_ICON[acc.type]}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      {acc.name}
                    </h3>
                    <p className="text-xs text-gray-400 capitalize">
                      {acc.type}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEdit(acc)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white"
                    aria-label="Edit account"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(acc._id)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-500/15 hover:text-rose-400"
                    aria-label="Delete account"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-white/5 flex items-end justify-between">
                <div>
                  <p className="text-[11px] text-gray-500">Current Balance</p>
                  <p className="text-xl font-bold text-white">
                    {formatCurrency(acc.currentBalance, currency)}
                  </p>
                </div>
                <p className="text-[11px] text-gray-500">
                  Opening: {formatCurrency(acc.openingBalance, currency)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-gray-900/95 p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
              <h2 className="text-base font-semibold text-white">
                {editing ? "Edit Account" : "New Account / Wallet"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-gray-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Account Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Meezan Bank, Cash, Easypaisa"
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Account Type
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as AccountType)}
                  className="w-full rounded-xl border border-white/10 bg-black/60 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                  <option value="wallet">Mobile Wallet (Easypaisa/JazzCash)</option>
                  <option value="card">Card</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Opening Balance ({currency})
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
