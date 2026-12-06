import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Enterprise SaaS button system for HexaShield.
 * Heights stay strictly within 36-42px (sm: 36px, md: 40px) with 6px radius,
 * flat fills, neutral #29323A hairlines, no gradients, and no glows.
 */
export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium",
    "rounded-[6px] select-none cursor-pointer",
    "transition-[background-color,border-color,color,opacity,transform] duration-150 ease-unslop",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F1F4F6]/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080A0C]",
    "disabled:opacity-45 disabled:pointer-events-none",
    "[&_svg]:w-4 [&_svg]:h-4 [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        primary:
          "hex-btn-shine bg-[#F1F4F6] text-[#080A0C] hover:bg-[#DDE2E8] active:bg-[#D0D0D0] active:translate-y-[0.5px]",
        secondary:
          "bg-[#181F25] text-[#F1F4F6] border border-[#29323A] hover:bg-[#191919] hover:border-[#444444] active:bg-[#0D1115] active:translate-y-[0.5px]",
        outlined:
          "bg-transparent text-[#F1F4F6] border border-[#29323A] hover:border-[#9AA5AE]/60 hover:text-[#9AA5AE] active:bg-[#181F25]/60 active:translate-y-[0.5px]",
        outlinedSilver:
          "bg-transparent text-[#9AA5AE] border border-[#29323A] hover:border-[#9AA5AE]/70 hover:bg-[#9AA5AE]/[0.06] active:bg-[#9AA5AE]/[0.1] active:translate-y-[0.5px]",
        tertiary:
          "bg-transparent border-0 text-[#9AA5AE] hover:text-[#F1F4F6] active:text-[#9AA5AE] rounded-[5px]",
        dangerOutlined:
          "bg-transparent text-[#E87570] border border-[#29323A] hover:border-[#E87570]/55 hover:bg-[#E87570]/[0.08] active:translate-y-[0.5px]",
      },
      size: {
        inline: "h-auto px-1.5 py-0.5 text-xs",
        sm: "h-9 px-3.5 text-xs",
        md: "h-10 px-4 text-sm",
        lg: "h-[42px] px-5 text-sm",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  }
);

export function buttonStyles({
  variant = "secondary",
  size = "md",
  className,
}: VariantProps<typeof buttonVariants> & { className?: string } = {}) {
  return cn(buttonVariants({ variant, size }), className);
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: "neutral" | "danger";
  boxed?: boolean;
}

/**
 * Compact 36px accessible icon control with 16px icon sizing and restrained hover/focus states.
 */
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, label, tone = "neutral", boxed = false, type = "button", children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex items-center justify-center w-9 h-9 rounded-[6px] shrink-0 cursor-pointer",
          "transition-[background-color,border-color,color,transform] duration-150 ease-unslop",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F1F4F6]/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080A0C]",
          "active:translate-y-[0.5px] disabled:opacity-45 disabled:pointer-events-none",
          "[&_svg]:w-4 [&_svg]:h-4",
          boxed
            ? "bg-[#181F25] border border-[#29323A] hover:bg-[#191919] hover:border-[#444444]"
            : "bg-transparent border border-transparent hover:bg-[#181F25] hover:border-[#29323A]",
          tone === "danger"
            ? "text-[#9AA5AE] hover:text-[#E87570] hover:border-[#E87570]/40"
            : "text-[#9AA5AE] hover:text-[#F1F4F6]",
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);
IconButton.displayName = "IconButton";

export const controlInputClass =
  "w-full h-10 px-3.5 rounded-[6px] bg-[#0D1115] border border-[#29323A] text-sm text-[#F1F4F6] placeholder:text-[#68747E] transition-[border-color,background-color] duration-150 ease-unslop hover:border-[#444444] focus:outline-none focus:border-[#9AA5AE] focus:ring-2 focus:ring-[#9AA5AE]/15";

export const controlSelectClass =
  "h-10 pl-3 pr-8 py-2 leading-5 appearance-none rounded-[6px] bg-[#0D1115] bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23858585' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")] bg-no-repeat bg-[right_0.65rem_center] border border-[#29323A] text-xs font-mono text-[#F1F4F6] transition-[border-color,background-color] duration-150 ease-unslop hover:border-[#444444] focus:outline-none focus:border-[#9AA5AE] focus:ring-2 focus:ring-[#9AA5AE]/15 cursor-pointer";

export const controlCheckboxClass =
  "w-4 h-4 rounded-[4px] border border-[#29323A] bg-[#0D1115] accent-[#9AA5AE] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9AA5AE]/70";
