import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "destructive";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary: "bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover active:bg-primary-active",
      secondary:
        "bg-secondary text-secondary-foreground hover:bg-hover-surface active:bg-slate-200",
      outline: "border border-border bg-card text-body hover:bg-hover-surface active:bg-slate-100",
      ghost: "text-body hover:bg-hover-surface hover:text-heading active:bg-slate-100",
      destructive: "bg-danger text-white shadow-sm hover:bg-danger-foreground active:bg-red-800",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "min-h-11 px-3 text-xs rounded-md",
      md: "min-h-11 px-4 text-sm rounded-md",
      lg: "min-h-11 px-5 text-sm font-semibold rounded-md",
      icon: "h-11 w-11 rounded-md p-0",
    };

    return (
      <button
        ref={ref}
        aria-busy={loading || undefined}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center gap-2 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:pointer-events-none disabled:bg-disabled disabled:text-disabled-foreground disabled:shadow-none",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {loading && (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          />
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export function Badge({
  children,
  variant = "default",
  className,
}: {
  children: React.ReactNode;
  variant?: "default" | "success" | "warning" | "danger" | "info" | "outline";
  className?: string;
}) {
  const styles = {
    default: "bg-secondary text-secondary-foreground",
    success: "border border-success/20 bg-success-subtle text-success-foreground",
    warning: "border border-warning/25 bg-warning-subtle text-warning-foreground",
    danger: "border border-danger/20 bg-danger-subtle text-danger-foreground",
    info: "border border-primary/15 bg-primary-subtle text-primary-active",
    outline: "border border-border bg-card text-muted-foreground",
  };
  return (
    <span
      className={cn(
      "inline-flex min-h-6 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-11 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-heading placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-focus/20 aria-invalid:border-danger aria-invalid:focus:ring-danger/20 disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-foreground",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("mb-1.5 block text-xs font-medium text-body", className)}
      {...props}
    />
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-card border border-border bg-card shadow-subtle",
        className
      )}
    >
      {children}
    </div>
  );
}
