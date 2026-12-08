"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#4F56DF] text-white hover:bg-[#4148C6] shadow-xs active:scale-[0.98]",
  secondary:
    "border border-[#E7E9ED] bg-white text-[#20262E] hover:bg-[#F1F3F5] active:scale-[0.98]",
  ghost:
    "text-[#747D89] hover:bg-[#F1F3F5] hover:text-[#20262E] active:scale-[0.98]",
  danger:
    "bg-[#E25C65] text-white hover:bg-[#D14953] shadow-xs active:scale-[0.98]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-2.5 text-xs gap-1.5 rounded-lg",
  md: "h-9 px-3.5 text-[13px] gap-2 rounded-xl",
};

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-medium transition-[background-color,color,border-color,transform] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F56DF] disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  tone?: "default" | "primary" | "success" | "danger";
  label: string;
  children: ReactNode;
}

export function IconButton({
  active = false,
  tone = "default",
  label,
  className = "",
  type = "button",
  children,
  ...props
}: IconButtonProps) {
  let toneClass =
    "text-[#747D89] hover:bg-[#F1F3F5] hover:text-[#20262E]";
  if (active && tone === "primary") {
    toneClass = "bg-[#4F56DF]/10 text-[#4F56DF]";
  } else if (active && tone === "success") {
    toneClass = "bg-[#20A46B] text-white hover:bg-[#1B8E5C]";
  } else if (tone === "danger") {
    toneClass = "bg-[#E25C65]/12 text-[#E25C65] hover:bg-[#E25C65]/20";
  } else if (active) {
    toneClass = "bg-[#F1F3F5] text-[#20262E]";
  }

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F56DF] active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50 ${toneClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
