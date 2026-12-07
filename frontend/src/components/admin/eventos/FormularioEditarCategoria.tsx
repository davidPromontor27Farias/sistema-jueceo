
"use client";

import { useState, type FormEvent } from "react";
import { inputClass, Field } from "@/app/registro/components/Field";
import { updateCategoriaEvento, type CategoriaEvento, type TipoParticipacion } from "@/lib/adminApi";
import { Button } from "@/components/admin/ui";
import { TIPO_PARTICIPACION_LABEL } from "./constants";

export function FormularioEditarCategoria({
    eventoId,
    categoria,
    onGuardado,
    onCancelar,
}: {
    eventoId: string;
    categoria: CategoriaEvento;
    onGuardado: () => void;
    onCancelar: () => void;
}) {
    const [nombre, setNombre] = useState(categoria.nombre);
    const [comentario, setComentario] = useState(categoria.comentario ?? "");
    const [minEdad, setMinEdad] = useState(categoria.minEdad?.toString() ?? "");
    const [maxEdad, setMaxEdad] = useState(categoria.maxEdad?.toString() ?? "");
    const [sexoPermitido, setSexoPermitido] = useState<("MASCULINO" | "FEMENINO")[]>(categoria.sexoPermitido);
    const [tipoParticipacion, setTipoParticipacion] = useState<TipoParticipacion>(categoria.tipoParticipacion);
    const [usaPreseleccion, setUsaPreseleccion] = useState(categoria.usaPreseleccion);
    const [esOpenStyle, setEsOpenStyle] = useState(categoria.esOpenStyle);
    const [permiteAnticipo, setPermiteAnticipo] = useState(categoria.permiteAnticipo);
    const [error, setError] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);

    const toggleSexo = (sexo: "MASCULINO" | "FEMENINO") => {
        setSexoPermitido((actual) => (actual.includes(sexo) ? actual.filter((s) => s !== sexo) : [...actual, sexo]));
    };

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);
        setEnviando(true);

        const resultado = await updateCategoriaEvento(eventoId, categoria.id, {
            nombre,
            comentario: comentario || null,
            minEdad: minEdad ? Number(minEdad) : null,
            maxEdad: maxEdad ? Number(maxEdad) : null,
            sexoPermitido,
            tipoParticipacion,
            usaPreseleccion,
            esOpenStyle,
            permiteAnticipo,
        });
        setEnviando(false);

        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }

        onGuardado();
    };

    return (
        <form onSubmit={onSubmit} className="rounded-md border border-boss-red/40 bg-boss-red/5 p-3">
            <div className="flex flex-wrap items-end gap-2">
                <Field label="Nombre">
                    <input required value={nombre} onChange={(e) => setNombre(e.target.value)} className={`${inputClass} w-40`} />
                </Field>
                <Field label="Comentario (opcional)">
                    <input
                        value={comentario}
                        onChange={(e) => setComentario(e.target.value)}
                        placeholder='Ej. "Hasta 13 años"'
                        className={`${inputClass} w-48`}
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
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-4">
                <span className="text-xs font-semibold uppercase tracking-widest text-boss-gray">Sexo permitido</span>
                <label className="flex items-center gap-1.5 text-xs font-medium text-boss-gray">
                    <input
                        type="checkbox"
                        checked={sexoPermitido.includes("MASCULINO")}
                        onChange={() => toggleSexo("MASCULINO")}
                        className="h-3.5 w-3.5 accent-boss-red"
                    />
                    Masculino
                </label>
                <label className="flex items-center gap-1.5 text-xs font-medium text-boss-gray">
                    <input
                        type="checkbox"
                        checked={sexoPermitido.includes("FEMENINO")}
                        onChange={() => toggleSexo("FEMENINO")}
                        className="h-3.5 w-3.5 accent-boss-red"
                    />
                    Femenino
                </label>
                <span className="text-xs text-boss-gray">(ninguno marcado = sin restricción)</span>

                <label className="flex items-center gap-1.5 text-xs font-medium text-boss-gray">
                    <input
                        type="checkbox"
                        checked={usaPreseleccion}
                        onChange={(e) => setUsaPreseleccion(e.target.checked)}
                        className="h-3.5 w-3.5 accent-boss-red"
                    />
                    Compite
                </label>
                <label className="flex items-center gap-1.5 text-xs font-medium text-boss-gray">
                    <input
                        type="checkbox"
                        checked={esOpenStyle}
                        onChange={(e) => setEsOpenStyle(e.target.checked)}
                        className="h-3.5 w-3.5 accent-boss-red"
                    />
                    Open Style
                </label>
                <label className="flex items-center gap-1.5 text-xs font-medium text-boss-gray">
                    <input
                        type="checkbox"
                        checked={permiteAnticipo}
                        onChange={(e) => setPermiteAnticipo(e.target.checked)}
                        className="h-3.5 w-3.5 accent-boss-red"
                    />
                    Permite anticipo (pago en 3 partes)
                </label>
            </div>

            <div className="mt-3 flex gap-2">
                <Button type="submit" variant="primary" disabled={enviando} className="px-3 py-1.5">
                    {enviando ? "Guardando..." : "Guardar"}
                </Button>
                <Button onClick={onCancelar} className="px-3 py-1.5">
                    Cancelar
                </Button>
            </div>
            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
        </form>
    );
}
