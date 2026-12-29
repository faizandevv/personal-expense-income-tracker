"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Users,
  ShieldCheck,
  UserCheck,
  UserX,
  Plus,
  Pencil,
  Trash2,
  X,
  Activity,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { formatShortDate } from "@/lib/format";
import type { AdminUserDTO, UserDTO } from "@/types";

export default function AdminPortalPage() {
  const { showToast } = useToast();
  const [me, setMe] = useState<UserDTO | null>(null);
  const [users, setUsers] = useState<AdminUserDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUserDTO | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [currency, setCurrency] = useState("PKR");
  const [createStarterCategories, setCreateStarterCategories] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, usersRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/admin/users"),
      ]);
      if (meRes.ok) setMe((await meRes.json()).user);
      if (usersRes.ok) {
        setUsers((await usersRes.json()).users || []);
      } else {
        const err = await usersRes.json();
        showToast(err.error || "Access denied", "error");
      }
    } catch {
      showToast("Failed to load accounts", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setName("");
    setEmail("");
    setPassword("");
    setCurrency("PKR");
    setCreateStarterCategories(true);
    setModalOpen(true);
  }

  function openEdit(u: AdminUserDTO) {
    setEditing(u);
    setName(u.name);
    setEmail(u.email);
    setPassword("");
    setCurrency(u.currency);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing
        ? `/api/admin/users/${editing._id}`
        : "/api/admin/users";
      const method = editing ? "PATCH" : "POST";

      const payload = editing
        ? {
            name,
            email,
            currency,
            ...(password.trim() ? { password } : {}),
          }
        : {
            name,
            email,
            password,
            currency,
            createStarterCategories,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save account");

      showToast(
        editing
          ? "Account updated"
          : "Isolated tenant account created",
        "success"
      );
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Failed to save account",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(u: AdminUserDTO) {
    try {
      const res = await fetch(`/api/admin/users/${u._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update status");
      showToast(
        u.isActive ? "Account suspended" : "Account activated",
        "success"
      );
      loadData();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Failed to update status",
        "error"
      );
    }
  }

  async function handleDelete(u: AdminUserDTO) {
    if (
      !confirm(
        `Permanently delete "${u.name}" (${u.email}) and ALL their isolated wallets, categories, and transactions?`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/users/${u._id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete");
      showToast("Account and isolated data deleted", "success");
      loadData();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete account",
        "error"
      );
    }
  }

  const tenantUsers = users.filter((u) => u.role !== "super_admin");
  const activeCount = users.filter((u) => u.isActive).length;
  const totalTxCount = users.reduce((s, u) => s + (u.transactionCount || 0), 0);

  return (
    <AppShell userName={me?.name} userRole={me?.role}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-purple-400" />
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Super Admin Console
            </h1>
          </div>
          <p className="text-sm text-gray-400">
            Create and manage isolated SaaS tenant accounts
          </p>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:from-blue-500 hover:to-purple-500 transition-all self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Create Account
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="rounded-2xl border border-blue-500/20 bg-gray-900/70 backdrop-blur-md p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-400">Tenant Accounts</span>
            <Users className="h-4 w-4 text-blue-400" />
          </div>
          <p className="text-2xl font-bold text-white">{tenantUsers.length}</p>
          <p className="text-xs text-gray-500 mt-1">
            Isolated user workspaces
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-500/20 bg-gray-900/70 backdrop-blur-md p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-400">Active Accounts</span>
            <UserCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-white">{activeCount}</p>
          <p className="text-xs text-gray-500 mt-1">
            Out of {users.length} total accounts
          </p>
        </div>

        <div className="rounded-2xl border border-purple-500/20 bg-gray-900/70 backdrop-blur-md p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-400">Platform Activity</span>
            <Activity className="h-4 w-4 text-purple-400" />
          </div>
          <p className="text-2xl font-bold text-white">{totalTxCount}</p>
          <p className="text-xs text-gray-500 mt-1">
            Total isolated transactions
          </p>
        </div>
      </div>

      {/* Accounts Table */}
      <div className="rounded-2xl border border-white/10 bg-gray-900/70 backdrop-blur-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-black/30 text-xs uppercase text-gray-400">
              <tr>
                <th className="px-5 py-3.5 font-medium">Account</th>
                <th className="px-5 py-3.5 font-medium">Role</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium">Currency</th>
                <th className="px-5 py-3.5 font-medium text-right">Wallets</th>
                <th className="px-5 py-3.5 font-medium text-right">
                  Transactions
                </th>
                <th className="px-5 py-3.5 font-medium">Created</th>
                <th className="px-5 py-3.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-10 text-center text-gray-500"
                  >
                    Loading accounts...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-10 text-center text-gray-500"
                  >
                    No accounts found.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u._id === me?._id;
                  return (
                    <tr
                      key={u._id}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-white">{u.name}</p>
                        <p className="text-xs text-gray-400">{u.email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            u.role === "super_admin"
                              ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                              : "bg-blue-500/15 text-blue-300 border border-blue-500/30"
                          }`}
                        >
                          {u.role === "super_admin" ? "Super Admin" : "Tenant"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            u.isActive
                              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                          }`}
                        >
                          {u.isActive ? "Active" : "Suspended"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-gray-300">
                        {u.currency}
                      </td>
                      <td className="px-5 py-3.5 text-right text-gray-300">
                        {u.accountCount}
                      </td>
                      <td className="px-5 py-3.5 text-right text-gray-300">
                        {u.transactionCount}
                      </td>
                      <td className="px-5 py-3.5 text-gray-400 whitespace-nowrap">
                        {formatShortDate(u.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={() => openEdit(u)}
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white"
                          title="Edit / Reset Password"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {!isSelf && (
                          <>
                            <button
                              onClick={() => toggleStatus(u)}
                              className="rounded-lg p-1.5 text-gray-400 hover:bg-amber-500/15 hover:text-amber-300"
                              title={
                                u.isActive
                                  ? "Suspend Account"
                                  : "Activate Account"
                              }
                            >
                              {u.isActive ? (
                                <UserX className="h-3.5 w-3.5" />
                              ) : (
                                <UserCheck className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => handleDelete(u)}
                              className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-500/15 hover:text-rose-400"
                              title="Delete Account"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-gray-900/95 p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
              <h2 className="text-base font-semibold text-white">
                {editing ? "Edit Account" : "Create Tenant Account"}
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
                  Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Client or User Name"
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@company.com"
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  {editing
                    ? "New Password (leave blank to keep current)"
                    : "Password (min 6 characters)"}
                </label>
                <input
                  type="password"
                  required={!editing}
                  minLength={editing ? undefined : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Default Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/60 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="PKR">PKR</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                  <option value="AED">AED</option>
                  <option value="SAR">SAR</option>
                </select>
              </div>

              {!editing && (
                <label className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createStarterCategories}
                    onChange={(e) =>
                      setCreateStarterCategories(e.target.checked)
                    }
                    className="h-4 w-4 rounded border-gray-600 bg-gray-800 text-blue-600"
                  />
                  <span className="text-xs text-gray-300">
                    Initialize starter income &amp; expense categories
                  </span>
                </label>
              )}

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
                  {saving
                    ? "Saving..."
                    : editing
                    ? "Save Changes"
                    : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
