"use client";

import { useEffect, useState } from "react";
import { getCategoriasEvento, type CategoriaEvento } from "@/lib/adminApi";
import { SectionTitle } from "@/components/admin/ui";
import { FilaCategoria } from "./FilaCategoria";
import { FormularioNuevaCategoria } from "./FormularioNuevaCategoria";

export function PanelCategorias({ eventoId }: { eventoId: string }) {
    const [categorias, setCategorias] = useState<CategoriaEvento[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const recargar = async () => {
        const resultado = await getCategoriasEvento(eventoId);
        if (resultado.ok) {
            setCategorias(resultado.data.categorias);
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
            <SectionTitle>Categorías</SectionTitle>

            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
            {categorias === null && <p className="mt-2 text-sm text-boss-gray">Cargando...</p>}

            <div className="mt-3 space-y-2">
                {categorias?.map((c) => (
                    <FilaCategoria key={c.id} eventoId={eventoId} categoria={c} onCambio={recargar} />
                ))}
            </div>

            <FormularioNuevaCategoria eventoId={eventoId} onCreada={recargar} />
        </div>
    );
}