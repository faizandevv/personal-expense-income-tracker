"use client";

import {
  Briefcase,
  Laptop,
  Building2,
  Utensils,
  Fuel,
  Server,
  Zap,
  Dumbbell,
  Cpu,
  Wallet,
  CreditCard,
  Banknote,
  Landmark,
  Tag,
  ShoppingBag,
  Heart,
  Home,
  Plane,
  Gift,
  ArrowLeftRight,
  type LucideIcon,
} from "lucide-react";

export const ICON_MAP: Record<string, LucideIcon> = {
  Briefcase,
  Laptop,
  Building2,
  Utensils,
  Fuel,
  Server,
  Zap,
  Dumbbell,
  Cpu,
  Wallet,
  CreditCard,
  Banknote,
  Landmark,
  Tag,
  ShoppingBag,
  Heart,
  Home,
  Plane,
  Gift,
  ArrowLeftRight,
};

export const AVAILABLE_ICONS = Object.keys(ICON_MAP).filter(
  (k) => k !== "ArrowLeftRight"
);

export function CategoryIcon({
  name,
  className = "h-4 w-4",
}: {
  name?: string;
  className?: string;
}) {
  const Icon = (name && ICON_MAP[name]) || Tag;
  return <Icon className={className} />;
}
