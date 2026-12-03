"use client";

import { useEffect, useRef, useState } from "react";
import { formatCurrencyBRL, type CategoryBreakdown } from "@/lib/finance-model";

/**
 * Smoothly animates currency values (in cents) whenever the target changes.
 */
export function AnimatedCurrency({
  cents,
  duration = 480,
  prefix = "",
}: {
  cents: number;
  duration?: number;
  prefix?: string;
}) {
  const [display, setDisplay] = useState(cents);
  const prevRef = useRef(cents);

  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = cents;
    if (from === cents) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || duration <= 0) {
      setDisplay(cents);
      return;
    }

    let raf = 0;
    const start = performance.now();
    const diff = cents - from;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + diff * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cents, duration]);

  return (
    <>
      {prefix}
      {formatCurrencyBRL(display)}
    </>
  );
}

/**
 * Crisp inline SVG icon per finance category.
 */
export function CategoryIcon({
  category,
  size = 16,
}: {
  category: string;
  size?: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (category) {
    case "moradia":
      return (
        <svg {...common}>
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5 9.5V20h14V9.5" />
          <path d="M9 20v-6h6v6" />
        </svg>
      );
    case "alimentacao":
      return (
        <svg {...common}>
          <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
          <path d="M7 2v20" />
          <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
        </svg>
      );
    case "transporte":
      return (
        <svg {...common}>
          <path d="M5 17h14v-5l-2-5H7l-2 5z" />
          <circle cx="7.5" cy="17.5" r="1.5" />
          <circle cx="16.5" cy="17.5" r="1.5" />
          <path d="M5 12h14" />
        </svg>
      );
    case "saude":
      return (
        <svg {...common}>
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        </svg>
      );
    case "lazer":
      return (
        <svg {...common}>
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case "educacao":
      return (
        <svg {...common}>
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      );
    case "assinaturas":
      return (
        <svg {...common}>
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      );
    case "compras":
      return (
        <svg {...common}>
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      );
    case "contas":
      return (
        <svg {...common}>
          <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
          <path d="M8 7h8M8 11h8M8 15h5" />
        </svg>
      );
    case "investimentos":
      return (
        <svg {...common}>
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </svg>
      );
    case "salario":
      return (
        <svg {...common}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M16 12h.01" />
          <path d="M2 10h20" />
        </svg>
      );
    case "freelance":
      return (
        <svg {...common}>
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
        </svg>
      );
    case "rendimentos":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M14.8 9A2 2 0 0 0 13 8h-2a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4h-2a2 2 0 0 1-1.8-1" />
          <path d="M12 6v2m0 8v2" />
        </svg>
      );
    case "vendas":
      return (
        <svg {...common}>
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
          <line x1="7" y1="7" x2="7.01" y2="7" />
        </svg>
      );
    case "reembolso":
      return (
        <svg {...common}>
          <polyline points="9 14 4 9 9 4" />
          <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      );
  }
}

/**
 * Interactive SVG Donut chart for expense breakdown by category.
 */
export function CategoryDonut({
  items,
  totalCents,
  activeCategory,
  onSelect,
}: {
  items: CategoryBreakdown[];
  totalCents: number;
  activeCategory: string | null;
  onSelect: (category: string | null) => void;
}) {
  const size = 148;
  const stroke = 18;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const segments = items.reduce<
    { item: CategoryBreakdown; length: number; offset: number }[]
  >((acc, item) => {
    const prevUsed = acc.reduce((s, x) => s + x.length, 0);
    const ratio = totalCents > 0 ? item.totalCents / totalCents : 0;
    const length = Math.max(0, ratio * circumference);
    acc.push({ item, length, offset: prevUsed });
    return acc;
  }, []);

  const activeItem = activeCategory
    ? items.find((i) => i.category === activeCategory)
    : null;

  return (
    <div className="relative flex h-[148px] w-[148px] shrink-0 items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        role="img"
        aria-label="Distribuição de despesas por categoria"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg)"
          strokeWidth={stroke}
        />
        {segments.map(({ item, length, offset }) => {
          const isSelected = activeCategory === item.category;
          const isDimmed = Boolean(activeCategory) && !isSelected;
          return (
            <circle
              key={item.category}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={item.color}
              strokeWidth={isSelected ? stroke + 3 : stroke}
              strokeDasharray={`${Math.max(2, length - 2)} ${circumference}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
              opacity={isDimmed ? 0.28 : 0.95}
              onClick={() => onSelect(isSelected ? null : item.category)}
              className="cursor-pointer transition-all duration-300"
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-mute">
          {activeItem ? activeItem.label : "Total"}
        </span>
        <span className="mt-0.5 font-display text-xs font-bold text-ink tabular-nums">
          {formatCurrencyBRL(activeItem ? activeItem.totalCents : totalCents)}
        </span>
        {activeItem && (
          <span className="text-[10px] font-semibold text-primary">
            {activeItem.percent}%
          </span>
        )}
      </div>
    </div>
  );
}
