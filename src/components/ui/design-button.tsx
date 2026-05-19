"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold text-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer",
  {
    variants: {
      variant: {
        // Primary: Teal - main CTAs, positive actions
        primary: "bg-[#0d9488] hover:bg-[#0f766e] text-white shadow-md hover:shadow-lg hover:-translate-y-0.5",
        
        // Secondary: Navy - secondary CTAs, navigation
        secondary: "bg-[#1e293b] hover:bg-[#152c4a] text-white shadow-md hover:shadow-lg hover:-translate-y-0.5",
        
        // Outline: Border only, transparent bg
        outline: "border-2 border-[#e2e8f0] text-[#1e293b] hover:border-[#0d9488] hover:text-[#0d9488] bg-white",
        
        // Ghost: No border, subtle hover
        ghost: "text-[#64748b] hover:text-[#1e293b] hover:bg-[#f8fafc]",
        
        // Danger: Red - destructive actions
        danger: "bg-[#dc2626] hover:bg-[#b91c1c] text-white shadow-md hover:shadow-lg",
        
        // Success: Green - confirmations
        success: "bg-[#059669] hover:bg-[#047857] text-white shadow-md hover:shadow-lg",
      },
      size: {
        sm: "h-9 px-4 py-2 text-xs",
        md: "h-11 px-5 py-2.5 text-sm",
        lg: "h-12 px-6 py-3 text-base",
        xl: "h-14 px-8 py-4 text-lg",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

interface ButtonProps extends VariantProps<typeof buttonVariants> {
  children: React.ReactNode;
  className?: string;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className,
  isLoading,
  leftIcon,
  rightIcon,
  onClick,
  type = "button",
  disabled,
}: ButtonProps) {
  return (
    <motion.button
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      type={type}
      onClick={onClick}
      disabled={disabled || isLoading}
      className={cn(buttonVariants({ variant, size }), className)}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <>
          {leftIcon && <span className="flex-shrink-0">{leftIcon}</span>}
          {children}
          {rightIcon && <span className="flex-shrink-0">{rightIcon}</span>}
        </>
      )}
    </motion.button>
  );
}

export { buttonVariants };