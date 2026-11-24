"use client";

import { useEffect, useMemo, useState } from "react";
import { RequireRol } from "../layout";
import { inputClass } from "@/app/registro/components/Field";
import { getWorkshops, type WorkshopComprador } from "@/lib/adminApi";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { normalizar, nombreCompleto } from "@/components/admin/workshops/helpers";
import { FilaComprador } from "@/components/admin/workshops/FilaComprador";

export default function AdminWorkshopsPage() {
    return (
        <RequireRol roles={["SUPER_ADMIN", "STAFF_ACCESO"]}>
            <WorkshopsContenido />
        </RequireRol>
    );
}

function WorkshopsContenido() {
    const [workshops, setWorkshops] = useState<WorkshopComprador[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busqueda, setBusqueda] = useState("");

    useEffect(() => {
        let cancelado = false;
        const cargar = () => {
            getWorkshops().then((resultado) => {
                if (cancelado) return;
                if (resultado.ok) {
                    setWorkshops(resultado.data.workshops);
                    setError(null);
                } else {
                    setError(resultado.error);
                }
            });
        };
        cargar();
        const id = setInterval(cargar, 15000);
        return () => {
            cancelado = true;
            clearInterval(id);
        };
    }, []);

    const filtrados = useMemo(() => {
        if (!workshops) return [];
        const q = normalizar(busqueda.trim());
        if (!q) return workshops;
        return workshops.filter(
            (w) => normalizar(nombreCompleto(w)).includes(q) || normalizar(w.nombreArtistico).includes(q),
        );
    }, [workshops, busqueda]);

    return (
        <div>
            <PageHeader
                title="Workshops"
                description="Quién compró al menos un Workshop (Breaking u Open Style) — competidores y público en general."
            />

            <input
                type="text"
                placeholder="Buscar por nombre..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className={`${inputClass} mt-5`}
            />

            {error && <p className="mt-4 text-sm font-medium text-red-400">{error}</p>}
            {workshops === null && !error && <p className="mt-4 text-boss-gray">Cargando...</p>}

            {workshops !== null && (
                <>
                    <p className="mt-4 text-xs uppercase tracking-widest text-boss-gray">
                        {filtrados.length} de {workshops.length} compradores
                    </p>

                    {filtrados.length === 0 ? (
                        <div className="mt-6">
                            <EmptyState>
                                {workshops.length === 0 ? "Nadie ha comprado workshops todavía." : "Sin resultados para esa búsqueda."}
                            </EmptyState>
                        </div>
                    ) : (
                        <div className="mt-3 space-y-2">
                            {filtrados.map((w) => (
                                <FilaComprador key={w.id} w={w} />
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
