
"use client";

import { useEffect, useState } from "react";
import { getAcademiasAdmin, type AcademiaConocida } from "@/lib/adminApi";
import { SectionTitle } from "@/components/admin/ui";
import { FormularioNuevaAcademia } from "./FormularioNuevaAcademia";
import { FilaAcademia } from "./FilaAcademia";


// Academias/crews: lista GLOBAL (no por evento, ver AcademiaConocida en el
// backend) — vive aquí como un tab más solo por conveniencia de navegación,
// no porque dependa de qué evento esté expandido; el mismo listado aparece
// igual sin importar cuál evento se abra.
export function PanelAcademias() {
    const [academias, setAcademias] = useState<AcademiaConocida[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const recargar = async () => {
        const resultado = await getAcademiasAdmin();
        if (resultado.ok) {
            setAcademias(resultado.data.academias);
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
    }, []);

    return (
        <div className="mt-4 rounded-md border border-boss-border bg-boss-black/40 p-4">
            <SectionTitle>Academias / Crews</SectionTitle>
            <p className="mt-1 text-xs text-boss-gray">
                Picklist de &quot;Academia / Crew&quot; en el formulario de registro — es una sola lista global, igual
                en todos los eventos.
            </p>

            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
            {academias === null && <p className="mt-2 text-sm text-boss-gray">Cargando...</p>}
            {academias?.length === 0 && <p className="mt-2 text-sm text-boss-gray">No hay academias registradas todavía.</p>}

            <div className="mt-3 flex flex-wrap gap-2">
                {academias?.map((academia) => (
                    <FilaAcademia key={academia.id} academia={academia} onEliminada={recargar} />
                ))}
            </div>

            <FormularioNuevaAcademia onCreada={recargar} />
        </div>
    );
}