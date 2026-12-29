"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ArrowLeftRight,
  BarChart3,
  Wallet,
  Settings,
  LogOut,
  Plus,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import type { UserRole } from "@/types";

interface AppShellProps {
  children: React.ReactNode;
  onQuickAdd?: () => void;
  userName?: string;
  userRole?: UserRole;
}

const BASE_NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/accounts", label: "Accounts", icon: Wallet },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  children,
  onQuickAdd,
  userName,
  userRole,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [resolvedRole, setResolvedRole] = useState<UserRole | undefined>(
    userRole
  );
  const [resolvedName, setResolvedName] = useState<string | undefined>(
    userName
  );

  useEffect(() => {
    if (userRole) {
      setResolvedRole(userRole);
    }
    if (userName) {
      setResolvedName(userName);
    }
    if (!userRole) {
      fetch("/api/auth/me")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.user) {
            setResolvedRole(data.user.role);
            if (!userName) setResolvedName(data.user.name);
          }
        })
        .catch(() => {});
    }
  }, [userRole, userName]);

  const navItems =
    resolvedRole === "super_admin"
      ? [
          ...BASE_NAV_ITEMS,
          { href: "/admin", label: "Admin Portal", icon: ShieldCheck },
        ]
      : BASE_NAV_ITEMS;

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#0b0b0b] text-gray-100 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-white/10 bg-gray-900/60 backdrop-blur-xl z-30">
        <div className="flex items-center gap-3 px-6 py-5 border-b border-white/10">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 shadow-lg shadow-blue-600/20">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-white">
              FinFlow
            </p>
            <p className="text-[11px] text-gray-400">Personal &amp; Business</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? "bg-gradient-to-r from-blue-600/20 to-purple-600/20 text-white border border-blue-500/30 shadow-sm"
                    : "text-gray-400 hover:bg-white/5 hover:text-gray-100 border border-transparent"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    active ? "text-blue-400" : "text-gray-400"
                  }`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          {resolvedName && (
            <div className="px-2">
              <p className="text-xs text-gray-500">
                {resolvedRole === "super_admin" ? "Super Admin" : "Signed in as"}
              </p>
              <p className="text-sm font-medium text-gray-200 truncate">
                {resolvedName}
              </p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-black/30 px-3.5 py-2 text-sm text-gray-300 hover:bg-rose-500/10 hover:text-rose-300 hover:border-rose-500/30 transition-all"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-[#0b0b0b]/90 backdrop-blur-xl px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-purple-600">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <span className="font-bold text-white tracking-tight">FinFlow</span>
        </div>
        <button
          onClick={handleLogout}
          className="rounded-lg border border-white/10 p-2 text-gray-400 hover:text-white"
          aria-label="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-24 md:pb-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </div>
      </main>

      {/* Floating Action Button */}
      {onQuickAdd && (
        <button
          onClick={onQuickAdd}
          className="fixed bottom-20 right-4 md:bottom-8 md:right-8 z-40 flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-purple-600 px-5 py-3.5 text-sm font-semibold text-white shadow-2xl shadow-blue-600/35 hover:from-blue-500 hover:to-purple-500 active:scale-95 transition-all"
        >
          <Plus className="h-5 w-5" />
          <span className="hidden sm:inline">Add Transaction</span>
        </button>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-white/10 bg-[#0b0b0b]/95 backdrop-blur-xl px-2 py-1.5">
        <div
          className={`grid gap-1 ${
            navItems.length === 6 ? "grid-cols-6" : "grid-cols-5"
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[10px] font-medium transition-colors ${
                  active ? "text-blue-400" : "text-gray-500 hover:text-gray-300"
                }`}
              >
                <Icon className="h-5 w-5 mb-0.5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
