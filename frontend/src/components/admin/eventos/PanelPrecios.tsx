"use client";

import { useState, type FormEvent } from "react";
import { inputClass, Field } from "@/app/registro/components/Field";
import { updateEvento, type Evento } from "@/lib/adminApi";
import { Button, SectionTitle } from "@/components/admin/ui";
import { centavosAPesos, fechaInputValue, pesosACentavos } from "./helpers";

// Precios de bundle/addon y ventana de preventa de ESTE evento — ya los lee
// calcularPrecioTotalEvento (backend) / calcularPrecioTotalCatalogo
// (frontend) desde Sub-fase B; esto es lo único que faltaba para poder
// escribirlos sin tocar la base de datos a mano.
export function PanelPrecios({ evento, onCambio }: { evento: Evento; onCambio: () => void }) {
    const [precioBundle3, setPrecioBundle3] = useState(
        evento.precioWorkshopBundle3MXNCentavos != null ? centavosAPesos(evento.precioWorkshopBundle3MXNCentavos) : "",
    );
    const [precioOpenStyleAddon, setPrecioOpenStyleAddon] = useState(
        evento.precioOpenStyleAddonMXNCentavos != null ? centavosAPesos(evento.precioOpenStyleAddonMXNCentavos) : "",
    );
    const [preventaFechaInicio, setPreventaFechaInicio] = useState(
        evento.preventaFechaInicio ? fechaInputValue(evento.preventaFechaInicio) : "",
    );
    const [preventaFechaFin, setPreventaFechaFin] = useState(
        evento.preventaFechaFin ? fechaInputValue(evento.preventaFechaFin) : "",
    );
    const [preventaCupoMaximo, setPreventaCupoMaximo] = useState(evento.preventaCupoMaximo?.toString() ?? "");
    const [preventaPorcentaje, setPreventaPorcentaje] = useState(
        evento.preventaPorcentajeDescuento != null ? Math.round(evento.preventaPorcentajeDescuento * 100).toString() : "",
    );
    const [error, setError] = useState<string | null>(null);
    const [guardando, setGuardando] = useState(false);
    const [guardado, setGuardado] = useState(false);

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);
        setGuardado(false);
        setGuardando(true);

        // Mismo criterio que FormularioNuevoEvento: "Z" (UTC) a propósito,
        // estas fechas son solo informativas/de corte, no horas exactas.
        const resultado = await updateEvento(evento.id, {
            precioWorkshopBundle3MXNCentavos: precioBundle3 ? pesosACentavos(precioBundle3) : null,
            precioOpenStyleAddonMXNCentavos: precioOpenStyleAddon ? pesosACentavos(precioOpenStyleAddon) : null,
            preventaFechaInicio: preventaFechaInicio ? new Date(`${preventaFechaInicio}T00:00:00Z`).toISOString() : null,
            preventaFechaFin: preventaFechaFin ? new Date(`${preventaFechaFin}T23:59:59Z`).toISOString() : null,
            preventaCupoMaximo: preventaCupoMaximo ? Number(preventaCupoMaximo) : null,
            preventaPorcentajeDescuento: preventaPorcentaje ? Number(preventaPorcentaje) / 100 : null,
        });
        setGuardando(false);

        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }

        setGuardado(true);
        onCambio();
    };

    return (
        <form onSubmit={onSubmit} className="mt-4 rounded-md border border-boss-border bg-boss-black/40 p-4">
            <SectionTitle>Precios y preventa</SectionTitle>
            <p className="mt-1 text-xs text-boss-gray">
                Si se dejan vacíos, el registro no ofrece descuento por bundle de 3 workshops, el addon de Open Style
                cuesta $0, y no hay preventa activa para este evento.
            </p>

            <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <Field label="Precio bundle 3 workshops (MXN)" hint="Precio fijo al elegir 3 workshops del mismo tipo">
                    <input
                        type="number"
                        step="0.01"
                        value={precioBundle3}
                        onChange={(e) => setPrecioBundle3(e.target.value)}
                        className={inputClass}
                    />
                </Field>
                <Field label="Precio addon Open Style (MXN)" hint='Costo de "¿Quieres competir en Open Style 1 vs 1?"'>
                    <input
                        type="number"
                        step="0.01"
                        value={precioOpenStyleAddon}
                        onChange={(e) => setPrecioOpenStyleAddon(e.target.value)}
                        className={inputClass}
                    />
                </Field>
                <Field label="Preventa — fecha inicio">
                    <input
                        type="date"
                        value={preventaFechaInicio}
                        onChange={(e) => setPreventaFechaInicio(e.target.value)}
                        className={inputClass}
                    />
                </Field>
                <Field label="Preventa — fecha fin">
                    <input
                        type="date"
                        value={preventaFechaFin}
                        onChange={(e) => setPreventaFechaFin(e.target.value)}
                        className={inputClass}
                    />
                </Field>
                <Field label="Preventa — cupo máximo" hint="Primeros N registros PAGADOS de este evento">
                    <input
                        type="number"
                        value={preventaCupoMaximo}
                        onChange={(e) => setPreventaCupoMaximo(e.target.value)}
                        className={inputClass}
                    />
                </Field>
                <Field label="Preventa — % de descuento" hint="Sobre paquetes marcados 'Elegible preventa', ej. 20">
                    <input
                        type="number"
                        min={0}
                        max={100}
                        value={preventaPorcentaje}
                        onChange={(e) => setPreventaPorcentaje(e.target.value)}
                        className={inputClass}
                    />
                </Field>
            </div>

            <div className="mt-4 flex items-center gap-3">
                <Button type="submit" variant="primary" disabled={guardando} className="px-4 py-2">
                    {guardando ? "Guardando..." : "Guardar"}
                </Button>
                {guardado && <span className="text-xs font-medium text-boss-green">Guardado</span>}
            </div>
            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
        </form>
    );
}
