// src/components/ui/FlameButton.tsx
"use client";

import React from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";

export type ButtonVariant = "primary" | "navy" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

interface FlameButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children: React.ReactNode;
}

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-xs rounded-xl gap-1.5",
  md: "h-11 px-5 text-sm rounded-2xl gap-2",
  lg: "h-12 px-6 text-base rounded-2xl gap-2.5",
};

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    "bg-flame-gradient text-white font-semibold shadow-flame-cta hover:bg-flame-gradient-hover",
  navy:
    "bg-navy-glass text-white font-semibold shadow-glass-card hover:bg-sulo-navy",
  secondary:
    "bg-white/85 text-sulo-navy font-semibold border border-sulo-navy/15 backdrop-blur-md hover:bg-white hover:border-sulo-tangerine/50",
  ghost:
    "bg-transparent text-sulo-navy/80 font-medium hover:bg-sulo-navy/5 hover:text-sulo-navy",
  danger:
    "bg-sulo-flame/12 text-sulo-flame font-semibold border border-sulo-flame/30 hover:bg-sulo-flame hover:text-white",
};

export function FlameButton({
  variant = "primary",
  size = "md",
  isLoading = false,
  leftIcon,
  rightIcon,
  className = "",
  disabled,
  children,
  ...props
}: FlameButtonProps) {
  const prefersReducedMotion = useReducedMotion();
  const isDisabled = disabled || isLoading;
  const allowMotion = !isDisabled && !prefersReducedMotion;

  return (
    <motion.button
      whileHover={allowMotion ? { scale: 1.015, y: -1 } : undefined}
      whileTap={allowMotion ? { scale: 0.975 } : undefined}
      transition={{ type: "spring", stiffness: 420, damping: 26 }}
      disabled={isDisabled}
      className={`group relative inline-flex select-none items-center justify-center overflow-hidden transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sulo-flame focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 ${SIZE_STYLES[size]} ${VARIANT_STYLES[variant]} ${className}`}
      {...props}
    >
      {variant === "primary" && allowMotion && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full"
        />
      )}

      {isLoading ? (
        <span
          aria-hidden="true"
          className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}

      <span className="relative z-10 tracking-tight">{children}</span>

      {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </motion.button>
  );
}