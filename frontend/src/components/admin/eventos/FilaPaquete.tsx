"use client";

import { useState } from "react";
import { inputClass } from "@/app/registro/components/Field";
import { updatePaqueteEvento, type PaqueteEvento } from "@/lib/adminApi";
import { TIPO_PARTICIPACION_LABEL } from "./constants";

export function FilaPaquete({
    eventoId,
    paquete,
    onCambio,
}: {
    eventoId: string;
    paquete: PaqueteEvento;
    onCambio: () => void;
}) {
    const [error, setError] = useState<string | null>(null);
    const [precio, setPrecio] = useState((paquete.precioMXNCentavos / 100).toFixed(2));

    const guardarPrecio = async () => {
        setError(null);
        const resultado = await updatePaqueteEvento(eventoId, paquete.id, {
            precioMXNCentavos: Math.round(Number(precio) * 100),
        });
        if (!resultado.ok) setError(resultado.error);
        onCambio();
    };

    const toggleActivo = async () => {
        setError(null);
        const resultado = await updatePaqueteEvento(eventoId, paquete.id, { activo: !paquete.activo });
        if (!resultado.ok) setError(resultado.error);
        onCambio();
    };

    return (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-boss-border px-3 py-2 text-sm">
            <span className="text-white">
                {paquete.nombre}
                <span className="ml-2 text-xs text-boss-gray">
                    ({TIPO_PARTICIPACION_LABEL[paquete.tipoParticipacion]}
                    {paquete.incluyeWorkshops ? " · incluye workshops" : ""}
                    {paquete.esSoloWorkshops ? " · solo workshops" : ""}
                    {paquete.elegiblePreventa ? " · preventa" : ""})
                </span>
            </span>
            <span className="flex items-center gap-2">
                <span className="text-xs text-boss-gray">$</span>
                <input
                    type="number"
                    step="0.01"
                    value={precio}
                    onChange={(e) => setPrecio(e.target.value)}
                    onBlur={guardarPrecio}
                    className={`${inputClass} w-24 py-1 text-xs`}
                />
                <span className="text-xs text-boss-gray">MXN</span>
                <label className="flex items-center gap-1.5 text-xs font-medium text-boss-gray">
                    <input
                        type="checkbox"
                        checked={paquete.activo}
                        onChange={toggleActivo}
                        className="h-3.5 w-3.5 accent-boss-red"
                    />
                    Activo
                </label>
            </span>
            {error && <span className="w-full text-xs font-medium text-red-400">{error}</span>}
        </div>
    );
}