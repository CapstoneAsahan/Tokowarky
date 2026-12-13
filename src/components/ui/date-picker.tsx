"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const DAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function formatIso(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseIso(value: string): { year: number; month: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  return { year: y, month: m - 1, day: d };
}

function formatDisplay(value: string): string {
  const parsed = parseIso(value);
  if (!parsed) return "";
  return `${String(parsed.day).padStart(2, "0")} ${SHORT_MONTHS[parsed.month]} ${parsed.year}`;
}

function getTodayJakartaIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel: string;
  min?: string;
  max?: string;
}

export function DatePicker({
  value,
  onChange,
  placeholder = "Pilih tanggal",
  ariaLabel,
  min,
  max,
}: DatePickerProps) {
  const todayIso = useMemo(() => getTodayJakartaIso(), []);
  const initialDate = parseIso(value) ?? parseIso(todayIso)!;

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);
  const containerRef = useRef<HTMLDivElement>(null);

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

  function handleToggle() {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const target = parseIso(value) ?? parseIso(todayIso)!;
        setViewYear(target.year);
        setViewMonth(target.month);
      }
      return next;
    });
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun..6=Sat
    const mondayOffset = (firstDay + 6) % 7; // 0=Mon..6=Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ iso: string; day: number } | null> = [];

    for (let i = 0; i < mondayOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: formatIso(viewYear, viewMonth, d), day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const displayLabel = formatDisplay(value);

  return (
    <div ref={containerRef} className="relative w-full">
      <div
        className={cn(
          "flex h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 text-sm transition-colors",
          open
            ? "border-primary bg-card ring-2 ring-focus/15"
            : value
            ? "border-primary/40 bg-primary-subtle/50 text-heading"
            : "border-input bg-card hover:bg-hover-surface/60"
        )}
      >
        <button
          type="button"
          onClick={handleToggle}
          aria-label={ariaLabel}
          aria-expanded={open}
          className="flex flex-1 items-center gap-2.5 text-left min-w-0 focus-visible:outline-none"
        >
          <Calendar
            className={cn(
              "h-4 w-4 shrink-0",
              value || open ? "text-primary" : "text-muted-foreground"
            )}
          />
          <span
            className={cn(
              "truncate tabular-nums",
              value
                ? "font-medium text-heading"
                : "text-muted-foreground font-normal"
            )}
          >
            {displayLabel || placeholder}
          </span>
        </button>

        {value && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            aria-label="Hapus tanggal"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-hover-surface hover:text-heading"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 top-full z-40 mt-1.5 w-[280px] rounded-2xl border border-border bg-card p-3 shadow-lg shadow-slate-900/10">
          {/* Month / Year Navigation */}
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Bulan sebelumnya"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-hover-surface hover:text-heading"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-heading">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Bulan berikutnya"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-hover-surface hover:text-heading"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Day Headers */}
          <div className="mb-1 grid grid-cols-7 text-center">
            {DAY_HEADERS.map((d) => (
              <span
                key={d}
                className="py-1 text-[11px] font-medium text-muted-foreground"
              >
                {d}
              </span>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-0.5">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <span key={`empty-${idx}`} className="h-8 w-8" />;
              }
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayIso;
              const disabled =
                (Boolean(min) && cell.iso < min!) ||
                (Boolean(max) && cell.iso > max!);

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                  }}
                  className={cn(
                    "mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-colors",
                    isSelected
                      ? "bg-primary text-primary-foreground font-semibold shadow-subtle"
                      : isToday
                      ? "border border-primary/40 bg-primary-subtle text-primary font-semibold"
                      : "text-body hover:bg-hover-surface hover:text-heading",
                    disabled && "opacity-30 pointer-events-none"
                  )}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Footer shortcuts */}
          <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-hover-surface hover:text-heading"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
              }}
              className="rounded-lg bg-primary-subtle px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
            >
              Hari Ini
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
