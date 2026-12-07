"use client";

import { useEffect, useState } from "react";
import { getCategoriasEvento, type CategoriaEvento } from "@/lib/adminApi";
import { Alert, SectionTitle } from "@/components/admin/ui";
import { PanelJueces } from "@/components/admin/competencia/PanelJueces";

// Mismo panel de asignación de jueces que antes solo vivía en
// /admin/competencia (ver PanelJueces), ahora accesible desde la
// configuración del evento en /admin/eventos — así el admin lo ve mientras
// arma el evento, no hasta que llega a Competencia. Lista las categorías del
// evento (mismo fetch que PanelCategorias) y deja expandir cada una para
// asignarle jueces.
export function PanelJuecesPorCategoria({ eventoId }: { eventoId: string }) {
    const [categorias, setCategorias] = useState<CategoriaEvento[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [categoriaAbiertaId, setCategoriaAbiertaId] = useState<string | null>(null);

    useEffect(() => {
        // Carga inicial de datos externos (fetch al montar) — el patrón que
        // flagea esta regla, no una derivación de estado que debiera vivir
        // en el render.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        getCategoriasEvento(eventoId).then((resultado) => {
            if (resultado.ok) {
                setCategorias(resultado.data.categorias);
                setError(null);
            } else {
                setError(resultado.error);
            }
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [eventoId]);

    return (
        <div className="mt-4 rounded-md border border-boss-border bg-boss-black/40 p-4">
            <SectionTitle>Jueces por categoría</SectionTitle>
            <p className="mt-1.5 text-sm leading-relaxed text-boss-gray">
                Precarga qué jueces del evento califican cada categoría (Preselección y 1v1). Sin precarga, cuentan
                todos los jueces activos del evento.
            </p>

            {error && <div className="mt-2"><Alert>{error}</Alert></div>}
            {categorias === null && <p className="mt-2 text-sm text-boss-gray">Cargando...</p>}
            {categorias?.length === 0 && (
                <p className="mt-2 text-sm text-boss-gray">Este evento todavía no tiene categorías.</p>
            )}

            <div className="mt-3 space-y-2">
                {categorias?.map((categoria) => {
                    const abierta = categoriaAbiertaId === categoria.id;
                    return (
                        <div key={categoria.id} className="rounded-md border border-boss-border">
                            <button
                                type="button"
                                onClick={() => setCategoriaAbiertaId(abierta ? null : categoria.id)}
                                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-medium text-white transition-colors hover:text-boss-red"
                            >
                                {categoria.nombre}
                                <span className="text-xs uppercase tracking-wide text-boss-gray">
                                    {abierta ? "Ocultar" : "Asignar jueces"}
                                </span>
                            </button>
                            {abierta && (
                                <div className="px-3 pb-3">
                                    <PanelJueces categoriaId={categoria.id} />
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
