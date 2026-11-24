"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

// Kit visual compartido del panel admin. Mismos tokens de marca que ya
// existían (boss-*), solo consolidados para que botones, tarjetas, tabs y
// badges se vean iguales en todas las páginas en vez de clases sueltas
// repetidas con pequeñas inconsistencias.

export function PageHeader({
    title,
    description,
    actions,
}: {
    title: string;
    description?: ReactNode;
    actions?: ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
                <h1 className="font-display text-2xl uppercase tracking-wide text-white">{title}</h1>
                {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-boss-gray">{description}</p>}
            </div>
            {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
    );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
    // Tailwind emits utilities of the same property in a fixed internal order
    // (e.g. .p-4 before .p-5) regardless of the order classes appear in the
    // `class` attribute, so a caller passing `className="p-4"` would silently
    // lose to this component's own default `p-5` — same specificity, later
    // rule in the generated stylesheet wins. Drop the default whenever the
    // caller supplies its own padding so the override actually takes effect.
    const hasPaddingOverride = /(^|\s)p-(\d|\[)/.test(className);
    const base = hasPaddingOverride
        ? "rounded-lg border border-boss-border bg-boss-panel/60"
        : "rounded-lg border border-boss-border bg-boss-panel/60 p-5";
    return <div className={`${base} ${className}`}>{children}</div>;
}

export function SectionTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
    return (
        <h2 className={`flex items-center gap-2 font-display text-sm uppercase tracking-widest text-white ${className}`}>
            <span className="h-3 w-[3px] shrink-0 bg-boss-red" />
            {children}
        </h2>
    );
}

const BUTTON_VARIANTS = {
    primary: "bg-boss-red text-white hover:bg-boss-red-dark disabled:bg-boss-red/40 disabled:text-white/60",
    secondary:
        "border border-boss-border text-white hover:border-boss-red hover:text-boss-red disabled:opacity-40 disabled:hover:border-boss-border disabled:hover:text-white",
    ghost: "text-boss-gray hover:text-white disabled:opacity-40",
    danger: "border border-red-500/40 text-red-300 hover:bg-red-950/40 disabled:opacity-40",
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;

export function Button({
    variant = "secondary",
    className = "",
    children,
    ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
    return (
        <button
            type={props.type ?? "button"}
            className={[
                "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold uppercase tracking-wide transition-all duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:active:scale-100",
                BUTTON_VARIANTS[variant],
                className,
            ].join(" ")}
            {...props}
        >
            {children}
        </button>
    );
}

const BADGE_TONES = {
    neutral: "bg-boss-border text-boss-gray",
    red: "bg-boss-red/15 text-boss-red",
    green: "bg-emerald-500/15 text-emerald-400",
    blue: "bg-boss-blue/15 text-boss-blue",
    amber: "bg-amber-500/15 text-amber-400",
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
    return (
        <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${BADGE_TONES[tone]}`}>
            {children}
        </span>
    );
}

export function TabBar({ children, className = "" }: { children: ReactNode; className?: string }) {
    return <div className={`flex flex-wrap gap-1 border-b border-boss-border ${className}`}>{children}</div>;
}

export function TabButton({
    active,
    onClick,
    children,
}: {
    active: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`relative px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wide transition-colors ${
                active ? "text-white" : "text-boss-gray hover:text-white"
            }`}
        >
            {children}
            <span
                className={`absolute inset-x-3 -bottom-px h-[2px] rounded-full bg-boss-red transition-opacity duration-150 ${
                    active ? "opacity-100" : "opacity-0"
                }`}
            />
        </button>
    );
}

export function EmptyState({ children }: { children: ReactNode }) {
    return (
        <p className="rounded-md border border-dashed border-boss-border p-6 text-center text-sm text-boss-gray">{children}</p>
    );
}

const ALERT_TONES = {
    red: "border-red-500/40 bg-red-950/40 text-red-300",
    green: "border-emerald-500/40 bg-emerald-950/40 text-emerald-300",
    amber: "border-amber-500/40 bg-amber-950/40 text-amber-300",
} as const;

export function Alert({ tone = "red", children }: { tone?: keyof typeof ALERT_TONES; children: ReactNode }) {
    return <p className={`rounded-md border p-3 text-sm font-medium ${ALERT_TONES[tone]}`}>{children}</p>;
}
