"use client";

import { useState, type FormEvent } from "react";
import { inputClass, Field } from "@/app/registro/components/Field";
import { createAcademia } from "@/lib/adminApi";
import { Button } from "@/components/admin/ui";

export function FormularioNuevaAcademia({ onCreada }: { onCreada: () => void }) {
    const [nombre, setNombre] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);
        setEnviando(true);

        const resultado = await createAcademia(nombre);
        setEnviando(false);

        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }

        setNombre("");
        onCreada();
    };

    return (
        <form onSubmit={onSubmit} className="mt-4 flex flex-wrap items-end gap-2">
            <Field label="Nueva academia / crew">
                <input
                    required
                    placeholder="Nombre"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className={`${inputClass} w-64`}
                />
            </Field>
            <Button type="submit" disabled={enviando}>
                {enviando ? "Agregando..." : "Agregar"}
            </Button>
            {error && <p className="w-full text-xs font-medium text-red-400">{error}</p>}
        </form>
    );
}