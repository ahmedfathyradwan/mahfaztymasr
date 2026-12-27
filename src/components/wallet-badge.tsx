"use client";

import * as React from "react";
import { Smartphone, Wallet, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

export function WalletIcon({
  providerCode,
  color,
  secondaryColor,
  size = "md",
  className,
}: {
  providerCode: string;
  color: string;
  secondaryColor?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const isInstaPay = providerCode.toLowerCase().includes("instapay");
  const sizeClass =
    size === "sm"
      ? "h-7 w-7 rounded-lg"
      : size === "lg"
      ? "h-11 w-11 rounded-xl"
      : "h-9 w-9 rounded-lg";
  const iconClass = size === "sm" ? "h-3.5 w-3.5" : size === "lg" ? "h-5 w-5" : "h-4 w-4";

  const background = isInstaPay
    ? `linear-gradient(135deg, ${color || "#6C2BD9"} 0%, ${secondaryColor || "#FF7900"} 100%)`
    : color || "#3B82F6";

  const Icon = isInstaPay ? Zap : providerCode.includes("cash") ? Smartphone : Wallet;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center text-white shadow-xs",
        sizeClass,
        className
      )}
      style={{ background }}
    >
      <Icon className={iconClass} />
    </span>
  );
}
