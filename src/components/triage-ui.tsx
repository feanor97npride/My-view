// Small pieces and category helpers shared by the sections of the E-mails page.
import { CATEGORY_CHIP, CATEGORY_LABEL } from "@/lib/email-view";
import type { CustomCategory } from "@/lib/email-rules";
import { CUSTOM_TILE_STYLE } from "@/lib/tile-style";
import { filaOf } from "@/lib/triage";

export type Waiting = { threadId: string; to: string; toAddress: string; subject: string; dias: number; url: string };

export const fill = (c: string) => ({ background: `var(--k-${c})`, color: `var(--kt-${c})` });
export const label = (c: string) => CATEGORY_LABEL[c] ?? c;
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function Avatar({ name, cat, size = 40, customStyle }: { name: string; cat: string; size?: number; customStyle?: { background: string; color: string } }) {
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full font-display font-bold"
      style={{ width: size, height: size, fontSize: size / 2.6, ...(customStyle ?? fill(cat)) }}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded-md border border-line-strong px-1.5 py-0.5 text-[11px] font-medium text-mute">{children}</kbd>;
}

export const ExtLink = ({ href, className, style, children }: { href: string; className?: string; style?: React.CSSProperties; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={className} style={style}>
    {children}
    <span className="sr-only"> (abre no Gmail, em nova aba)</span>
  </a>
);

export const CARD = "rounded-[28px] border border-line p-6";
export const NEUTRAL = { background: "var(--card)" };

// Label, colors and queue of a category, taking the user's highlight categories into account.
export function categoryView(customList: CustomCategory[]) {
  const map = new Map(customList.map((c) => [c.id, c]));
  return {
    isCustom: (c: string) => map.has(c),
    queueOf: (c: string) => map.get(c)?.queue ?? filaOf(c),
    labelOf: (c: string) => map.get(c)?.label ?? label(c),
    chipOf: (c: string) => map.get(c)?.chip ?? CATEGORY_CHIP[c] ?? "chip-slate",
    tileFill: (c: string) => {
      const custom = map.get(c);
      if (custom) {
        const st = CUSTOM_TILE_STYLE[custom.chip] ?? CUSTOM_TILE_STYLE["chip-violet"];
        return { background: st.background, color: st.color };
      }
      return fill(c);
    },
  };
}
export type CategoryView = ReturnType<typeof categoryView>;
