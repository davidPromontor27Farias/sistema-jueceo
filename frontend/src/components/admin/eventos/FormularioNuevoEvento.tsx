"use client";

import { useState, type FormEvent } from "react";
import { inputClass, Field } from "@/app/registro/components/Field";
import { createEvento, duplicarEvento } from "@/lib/adminApi";
import { Alert, Button, Card, SectionTitle } from "@/components/admin/ui";

export function FormularioNuevoEvento({
    onCreado,
    modo = "crear",
    eventoOrigenId,
}: {
    onCreado: () => void;
    // "duplicar": mismos campos, pero clona categorías/paquetes/workshops y
    // precios de preventa del evento `eventoOrigenId` hacia el nuevo (ver
    // POST /api/eventos/:id/duplicar) en vez de crear uno vacío.
    modo?: "crear" | "duplicar";
    eventoOrigenId?: string;
}) {
    const [nombre, setNombre] = useState("");
    const [slug, setSlug] = useState("");
    const [fechaInicio, setFechaInicio] = useState("");
    const [fechaFin, setFechaFin] = useState("");
    const [ubicacion, setUbicacion] = useState("");
    const [esPrueba, setEsPrueba] = useState(false);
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
        const datos = {
            nombre,
            slug,
            fechaInicio: new Date(`${fechaInicio}T00:00:00Z`).toISOString(),
            fechaFin: new Date(`${fechaFin}T23:59:59Z`).toISOString(),
            ubicacion: ubicacion || undefined,
            // En modo "duplicar" no se pide de nuevo: el backend ya copia
            // esPrueba del evento original (ver POST /:id/duplicar).
            ...(modo === "duplicar" ? {} : { esPrueba }),
        };
        const resultado =
            modo === "duplicar" && eventoOrigenId ? await duplicarEvento(eventoOrigenId, datos) : await createEvento(datos);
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
        setEsPrueba(false);
        onCreado();
    };

    return (
        <form onSubmit={onSubmit} className={modo === "duplicar" ? "" : "mt-6"}>
            <Card className="grid gap-4 sm:grid-cols-2">
            <SectionTitle className="sm:col-span-2">{modo === "duplicar" ? "Duplicar evento" : "Nuevo evento"}</SectionTitle>

            {modo === "duplicar" && (
                <p className="text-xs leading-relaxed text-boss-gray sm:col-span-2">
                    Se copiarán las categorías, paquetes, workshops y precios de preventa del evento original hacia
                    este nuevo evento (en Borrador). Los registros y competidores reales NO se copian.
                </p>
            )}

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

            {modo !== "duplicar" && (
                <label className="flex items-center gap-1.5 text-xs font-medium text-boss-gray sm:col-span-2">
                    <input
                        type="checkbox"
                        checked={esPrueba}
                        onChange={(e) => setEsPrueba(e.target.checked)}
                        className="h-3.5 w-3.5 accent-boss-red"
                    />
                    Evento de prueba (no requiere pagos de Stripe, los registros se confirman solos)
                </label>
            )}

            <Button type="submit" variant="primary" disabled={enviando} className="py-2.5 text-sm sm:col-span-2">
                {enviando
                    ? modo === "duplicar"
                        ? "Duplicando..."
                        : "Creando..."
                    : modo === "duplicar"
                      ? "Duplicar evento"
                      : "Crear evento"}
            </Button>
            </Card>
        </form>
    );
}
