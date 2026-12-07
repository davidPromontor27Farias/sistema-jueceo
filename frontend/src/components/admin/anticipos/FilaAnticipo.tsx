"use client";

import { useState } from "react";
import {
    generarLinkCuota,
    marcarCuotaPagada,
    type Anticipo,
    type CuotaAnticipo,
} from "@/lib/adminApi";
import { formatearMXN } from "@/config/catalog";
import { Badge, Button, Card } from "@/components/admin/ui";

const METODO_LABEL: Record<NonNullable<CuotaAnticipo["metodoPago"]>, string> = {
    STRIPE: "Stripe",
    MANUAL: "Manual",
};

export function FilaAnticipo({ anticipo, onCambio }: { anticipo: Anticipo; onCambio: () => void }) {
    return (
        <Card className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <p className="font-medium text-white">
                        {anticipo.nombres} {anticipo.apellidos}
                    </p>
                    <p className="mt-0.5 text-sm text-boss-gray">{anticipo.correo}</p>
                    <p className="mt-0.5 text-sm text-boss-gray">Tel: {anticipo.telefono}</p>
                    <p className="mt-1 text-xs text-boss-gray">
                        {anticipo.categoriaNombre} · Competidor:{" "}
                        <span className="text-white">{anticipo.competidorId ?? "Pendiente"}</span>
                    </p>
                </div>
                <p className="text-right">
                    <span className="block text-xs uppercase tracking-widest text-boss-gray">Total</span>
                    <span className="font-display text-lg text-boss-red">{formatearMXN(anticipo.totalMXNCentavos)}</span>
                </p>
            </div>

            <div className="mt-4 space-y-2">
                {anticipo.cuotas.map((cuota) => (
                    <FilaCuota key={cuota.numero} registrationId={anticipo.registrationId} cuota={cuota} onCambio={onCambio} />
                ))}
            </div>
        </Card>
    );
}

function FilaCuota({
    registrationId,
    cuota,
    onCambio,
}: {
    registrationId: string;
    cuota: CuotaAnticipo;
    onCambio: () => void;
}) {
    const [error, setError] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);
    const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
    const [copiado, setCopiado] = useState(false);

    const generarLink = async () => {
        setError(null);
        setEnviando(true);
        const resultado = await generarLinkCuota(registrationId, cuota.numero);
        setEnviando(false);
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        setCheckoutUrl(resultado.data.checkoutUrl);
        setCopiado(false);
    };

    const copiarLink = async () => {
        if (!checkoutUrl) return;
        try {
            await navigator.clipboard.writeText(checkoutUrl);
            setCopiado(true);
        } catch {
            setCopiado(false);
        }
    };

    const marcarPagada = async () => {
        const notas = window.prompt("Nota opcional (ej. referencia de la transferencia):") ?? undefined;
        setError(null);
        setEnviando(true);
        const resultado = await marcarCuotaPagada(registrationId, cuota.numero, notas || undefined);
        setEnviando(false);
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        onCambio();
    };

    const pagada = cuota.estatus === "PAGADO";

    return (
        <div className="rounded-md border border-boss-border px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2">
                    <span className="font-medium text-white">Cuota {cuota.numero}</span>
                    <span className="text-boss-gray">{formatearMXN(cuota.montoMXNCentavos)}</span>
                    {pagada ? <Badge tone="green">Pagada</Badge> : <Badge tone="amber">Pendiente</Badge>}
                    {pagada && cuota.metodoPago && <Badge tone="neutral">{METODO_LABEL[cuota.metodoPago]}</Badge>}
                </span>
                {pagada ? (
                    <span className="text-xs text-boss-gray">
                        {cuota.pagadoEn ? `Pagada el ${new Date(cuota.pagadoEn).toLocaleDateString("es-MX")}` : ""}
                    </span>
                ) : (
                    <span className="flex items-center gap-2">
                        <Button onClick={generarLink} disabled={enviando} className="px-2 py-1">
                            Generar link de pago
                        </Button>
                        <Button onClick={marcarPagada} disabled={enviando} className="px-2 py-1">
                            Marcar como pagada
                        </Button>
                    </span>
                )}
            </div>

            {checkoutUrl && (
                <div className="mt-2 flex items-center gap-2">
                    <input
                        readOnly
                        value={checkoutUrl}
                        onFocus={(e) => e.currentTarget.select()}
                        className="flex-1 rounded-md border border-boss-border bg-boss-black/40 px-2 py-1 text-xs text-boss-gray"
                    />
                    <Button onClick={copiarLink} className="px-2 py-1">
                        {copiado ? "Copiado" : "Copiar"}
                    </Button>
                </div>
            )}

            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
        </div>
    );
}
