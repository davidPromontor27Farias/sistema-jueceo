
"use client";

import { useState, type FormEvent } from "react";
import { inputClass, Field } from "@/app/registro/components/Field";
import { createPaqueteEvento, type TipoParticipacion } from "@/lib/adminApi";
import { Button } from "@/components/admin/ui";
import { TIPO_PARTICIPACION_LABEL } from "./constants";
import { pesosACentavos } from "./helpers";

export function FormularioNuevoPaquete({ eventoId, onCreado }: { eventoId: string; onCreado: () => void }) {
    const [nombre, setNombre] = useState("");
    const [descripcion, setDescripcion] = useState("");
    const [precio, setPrecio] = useState("");
    const [tipoParticipacion, setTipoParticipacion] = useState<TipoParticipacion>("COMPETIDOR");
    const [incluyeWorkshops, setIncluyeWorkshops] = useState(false);
    const [esSoloWorkshops, setEsSoloWorkshops] = useState(false);
    const [elegiblePreventa, setElegiblePreventa] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);
        setEnviando(true);

        const resultado = await createPaqueteEvento(eventoId, {
            nombre,
            descripcion: descripcion || undefined,
            tipoParticipacion,
            precioMXNCentavos: pesosACentavos(precio || "0"),
            incluyeWorkshops,
            esSoloWorkshops,
            elegiblePreventa,
        });
        setEnviando(false);

        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }

        setNombre("");
        setDescripcion("");
        setPrecio("");
        setTipoParticipacion("COMPETIDOR");
        setIncluyeWorkshops(false);
        setEsSoloWorkshops(false);
        setElegiblePreventa(false);
        onCreado();
    };

    return (
        <form onSubmit={onSubmit} className="mt-4 flex flex-wrap items-end gap-2">
            <Field label="Nuevo paquete">
                <input
                    required
                    placeholder="Nombre"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className={`${inputClass} w-40`}
                />
            </Field>
            <Field label="Descripción">
                <input
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    className={`${inputClass} w-48`}
                />
            </Field>
            <Field label="Precio MXN">
                <input
                    type="number"
                    step="0.01"
                    required
                    value={precio}
                    onChange={(e) => setPrecio(e.target.value)}
                    className={`${inputClass} w-28`}
                />
            </Field>
            <Field label="Tipo">
                <select
                    value={tipoParticipacion}
                    onChange={(e) => setTipoParticipacion(e.target.value as TipoParticipacion)}
                    className={`${inputClass} w-32`}
                >
                    {(["COMPETIDOR", "PUBLICO"] as const).map((tipo) => (
                        <option key={tipo} value={tipo}>
                            {TIPO_PARTICIPACION_LABEL[tipo]}
                        </option>
                    ))}
                </select>
            </Field>
            <label className="flex items-center gap-1.5 pb-2.5 text-xs font-medium text-boss-gray">
                <input
                    type="checkbox"
                    checked={incluyeWorkshops}
                    onChange={(e) => setIncluyeWorkshops(e.target.checked)}
                    className="h-3.5 w-3.5 accent-boss-red"
                />
                Incluye workshops
            </label>
            <label className="flex items-center gap-1.5 pb-2.5 text-xs font-medium text-boss-gray">
                <input
                    type="checkbox"
                    checked={esSoloWorkshops}
                    onChange={(e) => setEsSoloWorkshops(e.target.checked)}
                    className="h-3.5 w-3.5 accent-boss-red"
                />
                Solo workshops
            </label>
            <label className="flex items-center gap-1.5 pb-2.5 text-xs font-medium text-boss-gray">
                <input
                    type="checkbox"
                    checked={elegiblePreventa}
                    onChange={(e) => setElegiblePreventa(e.target.checked)}
                    className="h-3.5 w-3.5 accent-boss-red"
                />
                Elegible preventa
            </label>
            <Button type="submit" disabled={enviando}>
                {enviando ? "Agregando..." : "Agregar"}
            </Button>
            {error && <p className="w-full text-xs font-medium text-red-400">{error}</p>}
        </form>
    );
}