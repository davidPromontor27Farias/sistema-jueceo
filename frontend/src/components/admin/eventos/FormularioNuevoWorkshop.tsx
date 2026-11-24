"use client";

import { useState, type FormEvent } from "react";
import { inputClass, Field } from "@/app/registro/components/Field";
import { createWorkshopEvento, type TipoWorkshop } from "@/lib/adminApi";
import { Button } from "@/components/admin/ui";
import { pesosACentavos } from "./helpers";

export function FormularioNuevoWorkshop({ eventoId, onCreado }: { eventoId: string; onCreado: () => void }) {
    const [tipo, setTipo] = useState<TipoWorkshop>("BREAKING");
    const [numero, setNumero] = useState("1");
    const [nombre, setNombre] = useState("");
    const [instructor, setInstructor] = useState("");
    const [precio, setPrecio] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);
        setEnviando(true);

        const resultado = await createWorkshopEvento(eventoId, {
            tipo,
            numero: Number(numero),
            nombre,
            instructor,
            precioIndividualMXNCentavos: pesosACentavos(precio || "0"),
        });
        setEnviando(false);

        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }

        setNumero("1");
        setNombre("");
        setInstructor("");
        setPrecio("");
        onCreado();
    };

    return (
        <form onSubmit={onSubmit} className="mt-4 flex flex-wrap items-end gap-2">
            <Field label="Tipo">
                <select
                    value={tipo}
                    onChange={(e) => setTipo(e.target.value as TipoWorkshop)}
                    className={`${inputClass} w-32`}
                >
                    <option value="BREAKING">Breaking</option>
                    <option value="OPEN_STYLE">Open Style</option>
                </select>
            </Field>
            <Field label="N° (1–3)">
                <input
                    type="number"
                    min={1}
                    max={3}
                    required
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    className={`${inputClass} w-20`}
                />
            </Field>
            <Field label="Nombre">
                <input
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className={`${inputClass} w-48`}
                />
            </Field>
            <Field label="Instructor">
                <input
                    required
                    value={instructor}
                    onChange={(e) => setInstructor(e.target.value)}
                    className={`${inputClass} w-40`}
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
            <Button type="submit" disabled={enviando}>
                {enviando ? "Agregando..." : "Agregar"}
            </Button>
            {error && <p className="w-full text-xs font-medium text-red-400">{error}</p>}
        </form>
    );
}