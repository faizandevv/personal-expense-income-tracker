"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, X, Save } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AVAILABLE_ICONS, CategoryIcon } from "@/components/CategoryIcon";
import { useToast } from "@/components/ToastProvider";
import { formatCurrency } from "@/lib/format";
import type { CategoryDTO, CategoryType, UserDTO } from "@/types";

const PRESET_COLORS = [
  "#3b82f6",
  "#8b5cf6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#06b6d4",
  "#ec4899",
  "#6366f1",
  "#a855f7",
  "#14b8a6",
];

export default function SettingsPage() {
  const { showToast } = useToast();
  const [user, setUser] = useState<UserDTO | null>(null);
  const [profileName, setProfileName] = useState("");
  const [currency, setCurrency] = useState("PKR");
  const [savingProfile, setSavingProfile] = useState(false);

  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryDTO | null>(null);
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<CategoryType>("expense");
  const [catColor, setCatColor] = useState("#3b82f6");
  const [catIcon, setCatIcon] = useState("Tag");
  const [catBudget, setCatBudget] = useState("");
  const [savingCat, setSavingCat] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, catRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/categories"),
      ]);
      if (meRes.ok) {
        const u = (await meRes.json()).user as UserDTO;
        setUser(u);
        setProfileName(u.name);
        setCurrency(u.currency);
      }
      if (catRes.ok) {
        setCategories((await catRes.json()).categories || []);
      }
    } catch {
      showToast("Failed to load settings", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: profileName, currency }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update profile");
      setUser(data.user);
      showToast("Profile settings saved", "success");
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Failed to save profile",
        "error"
      );
    } finally {
      setSavingProfile(false);
    }
  }

  function openNewCategory() {
    setEditingCat(null);
    setCatName("");
    setCatType("expense");
    setCatColor("#3b82f6");
    setCatIcon("Tag");
    setCatBudget("");
    setCatModalOpen(true);
  }

  function openEditCategory(cat: CategoryDTO) {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatType(cat.type);
    setCatColor(cat.color);
    setCatIcon(cat.icon);
    setCatBudget(cat.monthlyBudget ? String(cat.monthlyBudget) : "");
    setCatModalOpen(true);
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    setSavingCat(true);
    try {
      const url = editingCat
        ? `/api/categories/${editingCat._id}`
        : "/api/categories";
      const method = editingCat ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName,
          type: catType,
          color: catColor,
          icon: catIcon,
          monthlyBudget:
            catType === "expense" && catBudget !== ""
              ? Number(catBudget)
              : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save category");
      showToast(
        editingCat ? "Category updated" : "Category created",
        "success"
      );
      setCatModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Failed to save category",
        "error"
      );
    } finally {
      setSavingCat(false);
    }
  }

  async function handleDeleteCategory(id: string) {
    if (!confirm("Delete this category?")) return;
    try {
      const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete");
      showToast("Category deleted", "success");
      loadData();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete category",
        "error"
      );
    }
  }

  const incomeCategories = categories.filter((c) => c.type === "income");
  const expenseCategories = categories.filter((c) => c.type === "expense");

  return (
    <AppShell userName={user?.name}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white tracking-tight">
          Settings &amp; Categories
        </h1>
        <p className="text-sm text-gray-400">
          Configure your currency, profile, and custom income/expense categories
        </p>
      </div>

      {/* Profile & Currency */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-white/10 bg-gray-900/70 backdrop-blur-md p-5 mb-6"
      >
        <h2 className="text-base font-semibold text-white mb-4">
          Profile &amp; Preferences
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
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
              <option value="PKR">PKR (Pakistani Rupee)</option>
              <option value="USD">USD (US Dollar)</option>
              <option value="EUR">EUR (Euro)</option>
              <option value="GBP">GBP (British Pound)</option>
              <option value="AED">AED (UAE Dirham)</option>
              <option value="SAR">SAR (Saudi Riyal)</option>
            </select>
          </div>
          <div>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-blue-500 hover:to-purple-500 disabled:opacity-50 transition-all"
            >
              <Save className="h-4 w-4" />
              {savingProfile ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>
      </form>

      {/* Categories CRUD */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold text-white">
          Custom Categories
        </h2>
        <button
          onClick={openNewCategory}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/20"
        >
          <Plus className="h-4 w-4" />
          New Category
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading categories...</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <CategorySection
            title="Expense Categories"
            items={expenseCategories}
            currency={currency}
            onEdit={openEditCategory}
            onDelete={handleDeleteCategory}
          />
          <CategorySection
            title="Income Categories"
            items={incomeCategories}
            currency={currency}
            onEdit={openEditCategory}
            onDelete={handleDeleteCategory}
          />
        </div>
      )}

      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-gray-900/95 p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
              <h2 className="text-base font-semibold text-white">
                {editingCat ? "Edit Category" : "New Category"}
              </h2>
              <button
                onClick={() => setCatModalOpen(false)}
                className="rounded-lg p-1 text-gray-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/40 p-1 border border-white/10">
                {(["expense", "income"] as CategoryType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setCatType(t)}
                    className={`rounded-lg py-2 text-xs font-semibold capitalize ${
                      catType === t
                        ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white"
                        : "text-gray-400"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g., Hosting & Domains"
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              {catType === "expense" && (
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1.5">
                    Monthly Budget Cap ({currency}, optional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={catBudget}
                    onChange={(e) => setCatBudget(e.target.value)}
                    placeholder="Leave empty for no cap"
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Color
                </label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCatColor(c)}
                      className={`h-7 w-7 rounded-full border-2 transition-transform ${
                        catColor === c
                          ? "border-white scale-110"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Icon
                </label>
                <div className="grid grid-cols-6 gap-2 max-h-32 overflow-y-auto p-1">
                  {AVAILABLE_ICONS.map((iconName) => (
                    <button
                      key={iconName}
                      type="button"
                      onClick={() => setCatIcon(iconName)}
                      className={`flex items-center justify-center rounded-xl border p-2.5 transition-all ${
                        catIcon === iconName
                          ? "border-blue-500 bg-blue-600/20 text-white"
                          : "border-white/10 bg-black/40 text-gray-400 hover:text-white"
                      }`}
                    >
                      <CategoryIcon name={iconName} className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {savingCat ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function CategorySection({
  title,
  items,
  currency,
  onEdit,
  onDelete,
}: {
  title: string;
  items: CategoryDTO[];
  currency: string;
  onEdit: (c: CategoryDTO) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-gray-900/70 backdrop-blur-md overflow-hidden">
      <div className="px-5 py-3.5 border-b border-white/10">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
      </div>
      {items.length === 0 ? (
        <p className="p-6 text-center text-xs text-gray-500">
          No categories yet.
        </p>
      ) : (
        <div className="divide-y divide-white/5">
          {items.map((cat) => (
            <div
              key={cat._id}
              className="flex items-center justify-between px-5 py-3 hover:bg-white/[0.02]"
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10"
                  style={{
                    backgroundColor: `${cat.color}22`,
                    color: cat.color,
                  }}
                >
                  <CategoryIcon name={cat.icon} className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">{cat.name}</p>
                  {cat.type === "expense" && (
                    <p className="text-xs text-gray-400">
                      {cat.monthlyBudget
                        ? `Budget: ${formatCurrency(
                            cat.monthlyBudget,
                            currency
                          )}/mo`
                        : "No monthly budget cap"}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => onEdit(cat)}
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white"
                  aria-label="Edit category"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => onDelete(cat._id)}
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-500/15 hover:text-rose-400"
                  aria-label="Delete category"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
