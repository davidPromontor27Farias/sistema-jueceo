"use client";

import { useState, type FormEvent } from "react";
import { inputClass, Field } from "@/app/registro/components/Field";
import { createEscenario } from "@/lib/adminApi";
import { Alert, Button, Card, SectionTitle } from "@/components/admin/ui";

export function FormularioNuevoEscenario({ eventoId, onCreado }: { eventoId: string; onCreado: () => void }) {
    const [nombre, setNombre] = useState("");
    const [orden, setOrden] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);
        setEnviando(true);

        const resultado = await createEscenario({ eventoId, nombre, orden });
        setEnviando(false);

        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }

        setNombre("");
        setOrden(0);
        onCreado();
    };

    return (
        <form onSubmit={onSubmit} className="mt-6">
            <Card className="grid gap-4 sm:grid-cols-2">
                <SectionTitle className="sm:col-span-2">Nuevo escenario</SectionTitle>

                {error && (
                    <div className="sm:col-span-2">
                        <Alert>{error}</Alert>
                    </div>
                )}

                <Field label="Nombre">
                    <input
                        required
                        placeholder="Escenario A"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        className={inputClass}
                    />
                </Field>
                <Field label="Orden" hint="Desempata el reparto de sobrantes y el orden en pantalla">
                    <input
                        type="number"
                        value={orden}
                        onChange={(e) => setOrden(Number(e.target.value))}
                        className={inputClass}
                    />
                </Field>

                <Button type="submit" variant="primary" disabled={enviando} className="py-2.5 text-sm sm:col-span-2">
                    {enviando ? "Creando..." : "Crear escenario"}
                </Button>
            </Card>
        </form>
    );
}
