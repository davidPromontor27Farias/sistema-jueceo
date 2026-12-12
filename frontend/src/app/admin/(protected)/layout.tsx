"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AdminSessionProvider, useAdminSession } from "../AdminSessionContext";
import type { RolAdmin } from "@/lib/adminApi";
import { Button } from "@/components/admin/ui";

const NAV_ITEMS: { href: string; label: string; abrev: string; icon: string; roles: RolAdmin[] }[] = [
    { href: "/admin", label: "Panel", abrev: "PN", icon: "panel", roles: ["SUPER_ADMIN", "STAFF_ACCESO", "STAFF_JUECEO", "JUEZ"] },
    { href: "/admin/eventos", label: "Eventos", abrev: "EV", icon: "eventos", roles: ["SUPER_ADMIN"] },
    { href: "/admin/usuarios", label: "Usuarios", abrev: "US", icon: "usuarios", roles: ["SUPER_ADMIN"] },
    { href: "/admin/escenarios", label: "Escenarios", abrev: "ES", icon: "escenarios", roles: ["SUPER_ADMIN"] },
    { href: "/admin/pantallas", label: "Pantallas", abrev: "PT", icon: "pantallas", roles: ["SUPER_ADMIN"] },
    { href: "/admin/anticipos", label: "Anticipos", abrev: "AN", icon: "anticipos", roles: ["SUPER_ADMIN"] },
    { href: "/admin/competencia", label: "Competencia", abrev: "CP", icon: "competencia", roles: ["SUPER_ADMIN", "STAFF_JUECEO"] },
    { href: "/admin/jueceo", label: "Jueceo", abrev: "JZ", icon: "jueceo", roles: ["JUEZ"] },
    { href: "/admin/acceso", label: "Acceso", abrev: "AC", icon: "acceso", roles: ["SUPER_ADMIN", "STAFF_ACCESO"] },
    { href: "/admin/workshops", label: "Workshops", abrev: "WK", icon: "workshops", roles: ["SUPER_ADMIN", "STAFF_ACCESO"] },
];

function NavIcon({ name }: { name: string }) {
    switch (name) {
        case "panel":
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
            );
        case "eventos":
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
            );
        case "usuarios":
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
            );
        case "escenarios":
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 1 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                </svg>
            );
        case "pantallas":
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                    <line x1="8" y1="21" x2="16" y2="21" />
                    <line x1="12" y1="17" x2="12" y2="21" />
                </svg>
            );
        case "anticipos":
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="1" x2="12" y2="23" />
                    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
            );
        case "competencia":
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="8" r="7" />
                    <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
                </svg>
            );
        case "jueceo":
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
            );
        case "acceso":
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
            );
        case "workshops":
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                </svg>
            );
        default:
            return null;
    }
}

const ROL_LABEL: Record<RolAdmin, string> = {
    SUPER_ADMIN: "Admin total",
    STAFF_ACCESO: "Staff de acceso",
    STAFF_JUECEO: "Staff de jueceo",
    JUEZ: "Juez",
};

export default function AdminProtectedLayout({ children }: { children: React.ReactNode }) {
    return (
        <AdminSessionProvider>
            <AdminChrome>{children}</AdminChrome>
        </AdminSessionProvider>
    );
}

function AdminChrome({ children }: { children: React.ReactNode }) {
    const { admin, cargando, cerrarSesion } = useAdminSession();
    const pathname = usePathname();
    const [colapsado, setColapsado] = useState(false);

    if (cargando || !admin) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-boss-black">
                <p className="text-boss-gray">Cargando sesión...</p>
            </main>
        );
    }

    const itemsVisibles = NAV_ITEMS.filter((item) => item.roles.includes(admin.rol));

    return (
        <div className="flex h-screen flex-col overflow-hidden bg-boss-black">
            <div className="min-h-0 flex-1 overflow-hidden">
            <aside
                className={[
                    "fixed inset-y-0 left-0 z-30 flex h-full shrink-0 flex-col overflow-y-auto border-r border-boss-border bg-boss-panel transition-[width] duration-200",
                    colapsado ? "w-16" : "w-60",
                    !colapsado ? "shadow-2xl" : "",
                ].join(" ")}
            >
                <div className="flex h-14 shrink-0 items-center justify-between border-b border-boss-border px-3">
                    {!colapsado && (
                        <span className="truncate font-display text-sm uppercase tracking-widest text-white">
                            THE BOSS
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={() => setColapsado((v) => !v)}
                        aria-label={colapsado ? "Expandir navegación" : "Contraer navegación"}
                        title={colapsado ? "Expandir" : "Contraer"}
                        className="ml-auto rounded-md p-1.5 text-boss-gray transition-colors hover:bg-boss-black hover:text-white"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path
                                d={colapsado ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        </svg>
                    </button>
                </div>

                <nav className="flex-1 space-y-1 overflow-y-auto p-2">
                    {itemsVisibles.map((item) => {
                        const activo = pathname === item.href;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                title={item.label}
                                className={[
                                    "relative flex items-center rounded-md px-3 py-2.5 text-sm font-semibold uppercase tracking-wide transition-colors duration-150",
                                    colapsado ? "justify-center" : "",
                                    activo
                                        ? "bg-boss-red text-white shadow-[0_0_0_1px_rgba(226,9,26,0.3)]"
                                        : "text-boss-gray hover:bg-white/[0.04] hover:text-white",
                                ].join(" ")}
                            >
                                {colapsado ? <NavIcon name={item.icon} /> : item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="shrink-0 border-t border-boss-border p-3">
                    {!colapsado && (
                        <div className="mb-3 truncate text-sm">
                            <p className="truncate font-medium text-white">{admin.nombre}</p>
                            <p className="text-xs uppercase tracking-widest text-boss-gray">{ROL_LABEL[admin.rol]}</p>
                        </div>
                    )}
                    <Button
                        variant="secondary"
                        onClick={cerrarSesion}
                        title="Salir"
                        className={colapsado ? "w-full px-0" : "w-full"}
                    >
                        {colapsado ? "⏻" : "Salir"}
                    </Button>
                </div>
            </aside>

            <main className="ml-16 h-full w-full overflow-y-auto px-4 py-8 md:px-8">
                <div className="mx-auto max-w-5xl">{children}</div>
            </main>
            </div>
        </div>
    );
}

// Envuelve el contenido de una página con una verificación de rol adicional
// del lado cliente (el backend ya lo exige en cada endpoint; esto solo evita
// mostrar un formulario que de todas formas fallará al enviarse).
export function RequireRol({
    roles,
    children,
}: {
    roles: RolAdmin[];
    children: React.ReactNode;
}) {
    const { admin } = useAdminSession();
    if (!admin || !roles.includes(admin.rol)) {
        return <p className="text-boss-gray">No tienes permiso para ver esta sección.</p>;
    }
    return children;
}
