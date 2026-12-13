"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  hideCloseButton?: boolean;
}

export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidthClass = "max-w-2xl",
  hideCloseButton = false,
}: BottomSheetProps) {
  const [dragY, setDragY] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const startYRef = useRef(0);
  const startTimeRef = useRef(0);

  const handleClose = useCallback(() => {
    setDragY(0);
    setExpanded(false);
    setIsDragging(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [open, handleClose]);

  if (!open) return null;

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    startYRef.current = e.clientY;
    startTimeRef.current = Date.now();
    setIsDragging(true);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging) return;
    const delta = e.clientY - startYRef.current;
    // Allow dragging down freely, and dragging up smoothly with slight resistance
    if (delta >= 0) {
      setDragY(delta);
    } else {
      setDragY(Math.max(-140, delta * 0.45));
    }
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    const delta = e.clientY - startYRef.current;
    const elapsed = Math.max(1, Date.now() - startTimeRef.current);
    const velocity = delta / elapsed; // px per ms

    setIsDragging(false);

    // Dragged down past threshold or fast swipe down -> close (or collapse if expanded)
    if (delta > 110 || velocity > 0.55) {
      if (expanded && delta < 220 && velocity < 0.85) {
        setExpanded(false);
        setDragY(0);
      } else {
        handleClose();
      }
      return;
    }

    // Dragged up past threshold -> expand sheet taller
    if (delta < -60) {
      setExpanded(true);
    }

    setDragY(0);
  }

  const backdropOpacity = Math.max(0.1, 0.4 - Math.max(0, dragY) / 700);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center animate-in fade-in duration-150"
      style={{ backgroundColor: `rgba(2, 6, 23, ${backdropOpacity})` }}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        style={{
          transform: `translateY(${Math.max(0, dragY)}px)`,
          transition: isDragging
            ? "none"
            : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), max-height 220ms ease",
        }}
        className={cn(
          "w-full rounded-t-[28px] border-t border-x border-slate-200 bg-white shadow-2xl shadow-slate-950/20 flex flex-col",
          expanded ? "max-h-[94vh] min-h-[75vh]" : "max-h-[84vh]",
          maxWidthClass
        )}
      >
        {/* Interactive Drag Handle (pull up to expand, pull down to close) */}
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="flex flex-col items-center justify-center pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none select-none"
          title="Tarik ke atas untuk memperbesar, tarik ke bawah untuk menutup"
        >
          <div
            className={cn(
              "h-1.5 w-14 rounded-full transition-colors",
              isDragging ? "bg-primary" : "bg-slate-300 hover:bg-slate-400"
            )}
          />
        </div>

        {/* Header (also draggable for easy swipe-down) */}
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="flex items-start justify-between gap-3 md:gap-4 border-b border-slate-100 px-4 md:px-6 pb-3.5 md:pb-4 pt-1 cursor-grab active:cursor-grabbing touch-none select-none"
        >
          <div className="min-w-0">
            <h2 className="font-display text-base md:text-lg font-semibold text-slate-900">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-xs md:text-sm text-slate-500">
                {description}
              </p>
            )}
          </div>
          {!hideCloseButton && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleClose}
              className="shrink-0 rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              aria-label="Tutup panel"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto px-4 md:px-6 py-4 md:py-5 flex-1">
          {children}
        </div>

        {/* Sticky footer */}
        {footer && (
          <div className="border-t border-slate-100 bg-slate-50/70 px-4 md:px-6 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] md:py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
