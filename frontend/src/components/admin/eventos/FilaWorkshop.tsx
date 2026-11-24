"use client";

import { useState } from "react";
import { inputClass } from "@/app/registro/components/Field";
import { deleteWorkshopEvento, updateWorkshopEvento, type WorkshopEvento } from "@/lib/adminApi";
import { Button } from "@/components/admin/ui";
import { centavosAPesos, pesosACentavos } from "./helpers";

export function FilaWorkshop({
    eventoId,
    workshop,
    onCambio,
}: {
    eventoId: string;
    workshop: WorkshopEvento;
    onCambio: () => void;
}) {
    const [error, setError] = useState<string | null>(null);
    const [precio, setPrecio] = useState(centavosAPesos(workshop.precioIndividualMXNCentavos));

    const guardarPrecio = async () => {
        setError(null);
        const resultado = await updateWorkshopEvento(eventoId, workshop.id, {
            precioIndividualMXNCentavos: pesosACentavos(precio),
        });
        if (!resultado.ok) setError(resultado.error);
        onCambio();
    };

    const eliminar = async () => {
        setError(null);
        const resultado = await deleteWorkshopEvento(eventoId, workshop.id);
        if (!resultado.ok) setError(resultado.error);
        onCambio();
    };

    return (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-boss-border px-3 py-2 text-sm">
            <span className="text-white">
                {workshop.nombre}
                <span className="ml-2 text-xs text-boss-gray">
                    ({workshop.tipo === "BREAKING" ? "Breaking" : "Open Style"} #{workshop.numero} · {workshop.instructor})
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
                <Button variant="danger" onClick={eliminar} className="px-2 py-1">
                    Eliminar
                </Button>
            </span>
            {error && <span className="w-full text-xs font-medium text-red-400">{error}</span>}
        </div>
    );
}
