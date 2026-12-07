"use client";

import { useState } from "react";
import { updateCategoriaEvento, type CategoriaEvento, type TipoParticipacion } from "@/lib/adminApi";
import { Button } from "@/components/admin/ui";
import { TIPO_PARTICIPACION_LABEL } from "./constants";
import { FormularioEditarCategoria } from "./FormularioEditarCategoria";

export function FilaCategoria({
    eventoId,
    categoria,
    onCambio,
}: {
    eventoId: string;
    categoria: CategoriaEvento;
    onCambio: () => void;
}) {
    const [error, setError] = useState<string | null>(null);
    const [editando, setEditando] = useState(false);

    const toggleUsaPreseleccion = async () => {
        setError(null);
        const resultado = await updateCategoriaEvento(eventoId, categoria.id, {
            usaPreseleccion: !categoria.usaPreseleccion,
        });
        if (!resultado.ok) setError(resultado.error);
        onCambio();
    };

    const toggleEsOpenStyle = async () => {
        setError(null);
        const resultado = await updateCategoriaEvento(eventoId, categoria.id, {
            esOpenStyle: !categoria.esOpenStyle,
        });
        if (!resultado.ok) setError(resultado.error);
        onCambio();
    };

    const togglePermiteAnticipo = async () => {
        setError(null);
        const resultado = await updateCategoriaEvento(eventoId, categoria.id, {
            permiteAnticipo: !categoria.permiteAnticipo,
        });
        if (!resultado.ok) setError(resultado.error);
        onCambio();
    };

    const cambiarTipoParticipacion = async (tipoParticipacion: TipoParticipacion) => {
        setError(null);
        const resultado = await updateCategoriaEvento(eventoId, categoria.id, { tipoParticipacion });
        if (!resultado.ok) setError(resultado.error);
        onCambio();
    };

    if (editando) {
        return (
            <FormularioEditarCategoria
                eventoId={eventoId}
                categoria={categoria}
                onGuardado={() => {
                    setEditando(false);
                    onCambio();
                }}
                onCancelar={() => setEditando(false)}
            />
        );
    }

    return (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-boss-border px-3 py-2 text-sm">
            <span className="text-white">
                {categoria.nombre}
                {(categoria.minEdad || categoria.maxEdad) && (
                    <span className="ml-2 text-xs text-boss-gray">
                        ({categoria.minEdad ?? "0"}
                        {categoria.maxEdad ? `–${categoria.maxEdad}` : "+"} años)
                    </span>
                )}
                {categoria.comentario && <span className="ml-2 text-xs text-boss-gray">— {categoria.comentario}</span>}
            </span>
            <span className="flex flex-wrap items-center gap-2">
                <span className="text-xs uppercase tracking-wide text-boss-gray">{categoria.estatus}</span>
                <select
                    value={categoria.tipoParticipacion}
                    onChange={(e) => cambiarTipoParticipacion(e.target.value as TipoParticipacion)}
                    className="rounded-md border border-boss-border bg-boss-black/40 px-2 py-1 text-xs text-white"
                >
                    {(["COMPETIDOR", "PUBLICO"] as const).map((tipo) => (
                        <option key={tipo} value={tipo}>
                            {TIPO_PARTICIPACION_LABEL[tipo]}
                        </option>
                    ))}
                </select>
                <label className="flex items-center gap-1.5 text-xs font-medium text-boss-gray">
                    <input
                        type="checkbox"
                        checked={categoria.usaPreseleccion}
                        onChange={toggleUsaPreseleccion}
                        className="h-3.5 w-3.5 accent-boss-red"
                    />
                    Compite
                </label>
                <label className="flex items-center gap-1.5 text-xs font-medium text-boss-gray">
                    <input
                        type="checkbox"
                        checked={categoria.esOpenStyle}
                        onChange={toggleEsOpenStyle}
                        className="h-3.5 w-3.5 accent-boss-red"
                    />
                    Open Style
                </label>
                <label className="flex items-center gap-1.5 text-xs font-medium text-boss-gray">
                    <input
                        type="checkbox"
                        checked={categoria.permiteAnticipo}
                        onChange={togglePermiteAnticipo}
                        className="h-3.5 w-3.5 accent-boss-red"
                    />
                    Anticipo
                </label>
                <Button onClick={() => setEditando(true)} className="px-2 py-1">
                    Editar
                </Button>
            </span>
            {error && <span className="w-full text-xs font-medium text-red-400">{error}</span>}
        </div>
    );
}