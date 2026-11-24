"use client";

import { useState, type FormEvent } from "react";
import { inputClass, Field } from "@/app/registro/components/Field";
import { createEvento } from "@/lib/adminApi";
import { Alert, Button, Card, SectionTitle } from "@/components/admin/ui";

export function FormularioNuevoEvento({ onCreado }: { onCreado: () => void }) {
    const [nombre, setNombre] = useState("");
    const [slug, setSlug] = useState("");
    const [fechaInicio, setFechaInicio] = useState("");
    const [fechaFin, setFechaFin] = useState("");
    const [ubicacion, setUbicacion] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);
        setEnviando(true);

        // "Z" (UTC) a propósito, no la hora local del navegador: estas fechas
        // son solo informativas (ver nota en Evento del schema), así que se
        // tratan como fecha de calendario pura — sin esto, fechaInputValue
        // (que solo recorta los primeros 10 caracteres del ISO) podía mostrar
        // un día de diferencia según la zona horaria de quien las capturó.
        const resultado = await createEvento({
            nombre,
            slug,
            fechaInicio: new Date(`${fechaInicio}T00:00:00Z`).toISOString(),
            fechaFin: new Date(`${fechaFin}T23:59:59Z`).toISOString(),
            ubicacion: ubicacion || undefined,
        });
        setEnviando(false);

        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }

        setNombre("");
        setSlug("");
        setFechaInicio("");
        setFechaFin("");
        setUbicacion("");
        onCreado();
    };

    return (
        <form onSubmit={onSubmit} className="mt-6">
            <Card className="grid gap-4 sm:grid-cols-2">
            <SectionTitle className="sm:col-span-2">Nuevo evento</SectionTitle>

            {error && (
                <div className="sm:col-span-2">
                    <Alert>{error}</Alert>
                </div>
            )}

            <Field label="Nombre" hint='Ej. "The Boss — Marzo 2027"'>
                <input required value={nombre} onChange={(e) => setNombre(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Slug" hint='Prefijo del folio de competidor, ej. "BOSSMAR27"'>
                <input
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toUpperCase())}
                    className={inputClass}
                />
            </Field>
            <Field label="Fecha de inicio">
                <input
                    type="date"
                    required
                    value={fechaInicio}
                    onChange={(e) => setFechaInicio(e.target.value)}
                    className={inputClass}
                />
            </Field>
            <Field label="Fecha de fin">
                <input
                    type="date"
                    required
                    value={fechaFin}
                    onChange={(e) => setFechaFin(e.target.value)}
                    className={inputClass}
                />
            </Field>
            <Field label="Ubicación (opcional)">
                <input value={ubicacion} onChange={(e) => setUbicacion(e.target.value)} className={inputClass} />
            </Field>

            <Button type="submit" variant="primary" disabled={enviando} className="py-2.5 text-sm sm:col-span-2">
                {enviando ? "Creando..." : "Crear evento"}
            </Button>
            </Card>
        </form>
    );
}
