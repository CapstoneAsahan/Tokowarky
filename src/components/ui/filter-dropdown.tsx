"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FilterOption {
  value: string;
  label: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
  dotClassName?: string;
  iconClassName?: string;
}

interface FilterDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
  ariaLabel: string;
  defaultValue?: string;
  className?: string;
}

export function FilterDropdown({
  value,
  onChange,
  options,
  ariaLabel,
  defaultValue = "",
  className,
}: FilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected =
    options.find((opt) => opt.value === value) ?? options[0];
  const isFiltered = value !== defaultValue;

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const SelectedIcon = selected?.icon;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={cn(
          "flex h-11 w-full min-w-[152px] items-center justify-between gap-2.5 rounded-xl border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          open
            ? "border-primary bg-card text-heading ring-2 ring-focus/15"
            : isFiltered
            ? "border-primary/40 bg-primary-subtle/60 text-primary hover:bg-primary-subtle"
            : "border-input bg-card text-body hover:bg-hover-surface hover:text-heading"
        )}
      >
        <span className="flex items-center gap-2 truncate">
          {selected?.dotClassName ? (
            <span
              className={cn(
                "h-2 w-2 shrink-0 rounded-full",
                selected.dotClassName
              )}
            />
          ) : SelectedIcon ? (
            <SelectedIcon
              className={cn(
                "h-4 w-4 shrink-0",
                isFiltered ? "text-primary" : selected.iconClassName ?? "text-muted-foreground"
              )}
            />
          ) : null}
          <span className="truncate">{selected?.label}</span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 transition-transform duration-150",
            open ? "rotate-180 text-primary" : "text-muted-foreground"
          )}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 top-full z-40 mt-1.5 min-w-[172px] overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-lg shadow-slate-900/10"
        >
          {options.map((opt) => {
            const active = opt.value === value;
            const OptIcon = opt.icon;
            return (
              <button
                key={opt.value || "__all__"}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors",
                  active
                    ? "bg-primary-subtle text-primary font-semibold"
                    : "text-body hover:bg-hover-surface hover:text-heading"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {opt.dotClassName ? (
                    <span
                      className={cn(
                        "h-2.5 w-2.5 shrink-0 rounded-full",
                        opt.dotClassName
                      )}
                    />
                  ) : OptIcon ? (
                    <OptIcon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active
                          ? "text-primary"
                          : opt.iconClassName ?? "text-muted-foreground"
                      )}
                    />
                  ) : null}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{opt.label}</p>
                    {opt.description && (
                      <p className="truncate text-[11px] font-normal text-muted-foreground">
                        {opt.description}
                      </p>
                    )}
                  </div>
                </div>
                {active && <Check className="h-4 w-4 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
