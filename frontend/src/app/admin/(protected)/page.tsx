"use client";

import Link from "next/link";
import { useAdminSession } from "../AdminSessionContext";
import type { RolAdmin } from "@/lib/adminApi";
import { PageHeader } from "@/components/admin/ui";

const TARJETAS: { href: string; titulo: string; descripcion: string; roles: RolAdmin[] }[] = [
    {
        href: "/admin/usuarios",
        titulo: "Usuarios",
        descripcion: "Crea y administra las cuentas de staff de acceso y de jueceo.",
        roles: ["SUPER_ADMIN"],
    },
    {
        href: "/admin/pantallas",
        titulo: "Pantallas",
        descripcion: "Controla qué se proyecta en las pantallas del evento.",
        roles: ["SUPER_ADMIN"],
    },
    {
        href: "/admin/competencia",
        titulo: "Competencia",
        descripcion: "Arranca categorías y captura enfrentamientos/resultados.",
        roles: ["SUPER_ADMIN", "STAFF_JUECEO"],
    },
    {
        href: "/admin/acceso",
        titulo: "Acceso",
        descripcion: "Escanea el QR de los boletos en la entrada.",
        roles: ["SUPER_ADMIN", "STAFF_ACCESO"],
    },
    {
        href: "/admin/anticipos",
        titulo: "Anticipos",
        descripcion: "Da seguimiento a los pagos en 3 cuotas de los competidores.",
        roles: ["SUPER_ADMIN"],
    },
];

export default function AdminDashboardPage() {
    const { admin } = useAdminSession();
    if (!admin) return null;

    const tarjetasVisibles = TARJETAS.filter((tarjeta) => tarjeta.roles.includes(admin.rol));

    return (
        <div>
            <PageHeader title="Panel de administración" description={`Bienvenido, ${admin.nombre}.`} />

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {tarjetasVisibles.map((tarjeta) => (
                    <Link
                        key={tarjeta.href}
                        href={tarjeta.href}
                        className="group rounded-lg border border-boss-border bg-boss-panel/60 p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-boss-red hover:bg-boss-panel"
                    >
                        <h2 className="font-display text-lg uppercase tracking-wide text-white transition-colors group-hover:text-boss-red">
                            {tarjeta.titulo}
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-boss-gray">{tarjeta.descripcion}</p>
                    </Link>
                ))}
            </div>
        </div>
    );
}
