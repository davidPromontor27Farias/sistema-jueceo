
"use client";

import { useEffect, useState } from "react";
import { getWorkshopsEvento, type WorkshopEvento } from "@/lib/adminApi";
import { SectionTitle } from "@/components/admin/ui";
import { FormularioNuevoWorkshop } from "./FormularioNuevoWorkshop";
import { FilaWorkshop } from "./FilaWorkshop";


export function PanelWorkshops({ eventoId }: { eventoId: string }) {
    const [workshops, setWorkshops] = useState<WorkshopEvento[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const recargar = async () => {
        const resultado = await getWorkshopsEvento(eventoId);
        if (resultado.ok) {
            setWorkshops(resultado.data.workshops);
            setError(null);
        } else {
            setError(resultado.error);
        }
    };

    useEffect(() => {
        // Carga inicial de datos externos (fetch al montar) — el patrón que
        // flagea esta regla, no una derivación de estado que debiera vivir
        // en el render.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        recargar();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [eventoId]);

    return (
        <div className="mt-4 rounded-md border border-boss-border bg-boss-black/40 p-4">
            <SectionTitle>Workshops</SectionTitle>
            <p className="mt-1 text-xs text-boss-gray">
                Hasta 3 por tipo (Breaking / Open Style) — el número define el bundle de 3 en el precio.
            </p>

            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
            {workshops === null && <p className="mt-2 text-sm text-boss-gray">Cargando...</p>}

            <div className="mt-3 space-y-2">
                {workshops?.map((w) => (
                    <FilaWorkshop key={w.id} eventoId={eventoId} workshop={w} onCambio={recargar} />
                ))}
            </div>

            <FormularioNuevoWorkshop eventoId={eventoId} onCreado={recargar} />
        </div>
    );
}
