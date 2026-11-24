"use client";

import { useEffect, useState } from "react";
import { getPaquetesEvento, type PaqueteEvento } from "@/lib/adminApi";
import { SectionTitle } from "@/components/admin/ui";
import { FormularioNuevoPaquete } from "./FormularioNuevoPaquete";
import { FilaPaquete } from "./FilaPaquete";


export function PanelPaquetes({ eventoId }: { eventoId: string }) {
    const [paquetes, setPaquetes] = useState<PaqueteEvento[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const recargar = async () => {
        const resultado = await getPaquetesEvento(eventoId);
        if (resultado.ok) {
            setPaquetes(resultado.data.paquetes);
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
            <SectionTitle>Paquetes</SectionTitle>
            <p className="mt-1 text-xs text-boss-gray">
                Precios y paquetes que ve el público en <span className="text-white">/registro</span>.
            </p>

            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
            {paquetes === null && <p className="mt-2 text-sm text-boss-gray">Cargando...</p>}

            <div className="mt-3 space-y-2">
                {paquetes?.map((p) => (
                    <FilaPaquete key={p.id} eventoId={eventoId} paquete={p} onCambio={recargar} />
                ))}
            </div>

            <FormularioNuevoPaquete eventoId={eventoId} onCreado={recargar} />
        </div>
    );
}
