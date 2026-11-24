"use client";

import { useEffect, useState } from "react";
import { getJuecesCategoria, setJuecesCategoria, type JuezAsignable } from "@/lib/adminApi";
import { Alert, Badge, Button, Card, SectionTitle } from "@/components/admin/ui";

// Precarga de qué jueces del evento califican esta categoría (Preselección Y
// 1v1) — se puede configurar antes, durante o entre categorías, sin tocar el
// "activo" global de cada juez (ver JuezCategoria en schema.prisma). Vacío =
// comportamiento de siempre: todos los jueces activos del evento aplican.
export function PanelJueces({ categoriaId }: { categoriaId: string }) {
    const [jueces, setJueces] = useState<JuezAsignable[] | null>(null);
    const [hayAsignacion, setHayAsignacion] = useState(false);
    const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
    const [guardando, setGuardando] = useState(false);
    const [guardado, setGuardado] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setJueces(null);
        setGuardado(false);
        setError(null);
        getJuecesCategoria(categoriaId).then((resp) => {
            if (resp.ok) {
                setJueces(resp.data.jueces);
                setHayAsignacion(resp.data.hayAsignacion);
                setSeleccion(new Set(resp.data.jueces.filter((j) => j.asignado).map((j) => j.id)));
            } else {
                setError(resp.error);
            }
        });
    }, [categoriaId]);

    const alternar = (juezId: string) => {
        setGuardado(false);
        setSeleccion((prev) => {
            const next = new Set(prev);
            if (next.has(juezId)) next.delete(juezId);
            else next.add(juezId);
            return next;
        });
    };

    const guardar = async () => {
        setGuardando(true);
        setError(null);
        const resultado = await setJuecesCategoria(categoriaId, [...seleccion]);
        setGuardando(false);
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        setHayAsignacion(seleccion.size > 0);
        setGuardado(true);
    };

    if (jueces !== null && jueces.length === 0) return null;

    return (
        <Card className="mt-6">
            <SectionTitle>Jueces asignados a esta categoría</SectionTitle>
            <p className="mt-1.5 text-sm leading-relaxed text-boss-gray">
                {hayAsignacion
                    ? "Solo los jueces marcados ven y cuentan para esta categoría (Preselección y 1v1)."
                    : "Sin precarga todavía: todos los jueces activos del evento cuentan para esta categoría."}
            </p>

            {error && <div className="mt-2"><Alert>{error}</Alert></div>}
            {jueces === null && <p className="mt-2 text-boss-gray">Cargando...</p>}

            {jueces && (
                <>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {jueces.map((j) => {
                            const marcado = seleccion.has(j.id);
                            return (
                                <label
                                    key={j.id}
                                    className={[
                                        "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors",
                                        marcado ? "border-boss-red bg-boss-red/10 text-white" : "border-boss-border text-boss-gray",
                                        !j.activo ? "opacity-50" : "",
                                    ].join(" ")}
                                >
                                    <input
                                        type="checkbox"
                                        checked={marcado}
                                        onChange={() => alternar(j.id)}
                                        className="h-3.5 w-3.5 accent-boss-red"
                                    />
                                    {j.nombre}
                                    {!j.activo && <span className="text-xs">(inactivo)</span>}
                                </label>
                            );
                        })}
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                        <Button variant="primary" onClick={guardar} disabled={guardando} className="py-1.5 text-xs">
                            {guardando ? "Guardando..." : "Guardar"}
                        </Button>
                        {guardado && <Badge tone="green">Guardado</Badge>}
                    </div>
                </>
            )}
        </Card>
    );
}
