"use client";

import { useState, type FormEvent } from "react";
import { inputClass, Field } from "@/app/registro/components/Field";
import { createCategoriaEvento, type TipoParticipacion } from "@/lib/adminApi";
import { Button } from "@/components/admin/ui";
import { TIPO_PARTICIPACION_LABEL } from "./constants";

export function FormularioNuevaCategoria({ eventoId, onCreada }: { eventoId: string; onCreada: () => void }) {
    const [nombre, setNombre] = useState("");
    const [minEdad, setMinEdad] = useState("");
    const [maxEdad, setMaxEdad] = useState("");
    const [tipoParticipacion, setTipoParticipacion] = useState<TipoParticipacion>("COMPETIDOR");
    const [esOpenStyle, setEsOpenStyle] = useState(false);
    const [permiteAnticipo, setPermiteAnticipo] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);
        setEnviando(true);

        const resultado = await createCategoriaEvento(eventoId, {
            nombre,
            minEdad: minEdad ? Number(minEdad) : null,
            maxEdad: maxEdad ? Number(maxEdad) : null,
            tipoParticipacion,
            esOpenStyle,
            permiteAnticipo,
        });
        setEnviando(false);

        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }

        setNombre("");
        setMinEdad("");
        setMaxEdad("");
        setTipoParticipacion("COMPETIDOR");
        setEsOpenStyle(false);
        setPermiteAnticipo(false);
        onCreada();
    };

    return (
        <form onSubmit={onSubmit} className="mt-4 flex flex-wrap items-end gap-2">
            <Field label="Nueva categoría">
                <input
                    required
                    placeholder="Nombre"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className={`${inputClass} w-40`}
                />
            </Field>
            <Field label="Edad mín.">
                <input
                    type="number"
                    value={minEdad}
                    onChange={(e) => setMinEdad(e.target.value)}
                    className={`${inputClass} w-24`}
                />
            </Field>
            <Field label="Edad máx.">
                <input
                    type="number"
                    value={maxEdad}
                    onChange={(e) => setMaxEdad(e.target.value)}
                    className={`${inputClass} w-24`}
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
                    checked={esOpenStyle}
                    onChange={(e) => setEsOpenStyle(e.target.checked)}
                    className="h-3.5 w-3.5 accent-boss-red"
                />
                Open Style
            </label>
            <label className="flex items-center gap-1.5 pb-2.5 text-xs font-medium text-boss-gray">
                <input
                    type="checkbox"
                    checked={permiteAnticipo}
                    onChange={(e) => setPermiteAnticipo(e.target.checked)}
                    className="h-3.5 w-3.5 accent-boss-red"
                />
                Permite anticipo (pago en 3 partes)
            </label>
            <Button type="submit" disabled={enviando}>
                {enviando ? "Agregando..." : "Agregar"}
            </Button>
            {error && <p className="w-full text-xs font-medium text-red-400">{error}</p>}
        </form>
    );
}
