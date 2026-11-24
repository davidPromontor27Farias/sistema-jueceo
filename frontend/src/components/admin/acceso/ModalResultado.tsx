"use client";

import { useState } from "react";
import Image from "next/image";
import { bloquearAcceso, type AccessVerifyResult } from "@/lib/adminApi";
import type { EstadoAcceso } from "@/config/catalog";
import { Alert, Badge } from "@/components/admin/ui";
import { BadgeEstadoAcceso } from "./BadgeEstadoAcceso";

const TIPO_EVENTO_ENCABEZADO: Record<string, string> = {
    ENTRADA: "Entrada registrada",
    SALIDA_TEMPORAL: "Salida temporal registrada",
    REINGRESO: "Reingreso registrado",
};

export function ModalResultado({
    resultado,
    qrToken,
    onCerrar,
    onCambioBloqueo,
}: {
    resultado: AccessVerifyResult;
    qrToken: string;
    onCerrar: () => void;
    onCambioBloqueo: () => void;
}) {
    const [procesandoBloqueo, setProcesandoBloqueo] = useState(false);
    const [errorBloqueo, setErrorBloqueo] = useState<string | null>(null);
    const [estadoLocal, setEstadoLocal] = useState<{ estadoAcceso: EstadoAcceso; estadoAccesoLabel: string } | null>(
        "estadoAcceso" in resultado ? { estadoAcceso: resultado.estadoAcceso, estadoAccesoLabel: resultado.estadoAccesoLabel } : null,
    );

    const esOk = resultado.ok;
    const esBloqueado = !resultado.ok && resultado.motivo === "BLOQUEADO";
    const esConflicto = !resultado.ok && resultado.motivo === "CONFLICTO";
    const nombre = "nombreArtistico" in resultado ? resultado.nombreArtistico || `${resultado.nombres} ${resultado.apellidos}` : undefined;
    const fotoUrl = "fotoUrl" in resultado ? resultado.fotoUrl : undefined;
    const categoriaLabel = "categoriaLabel" in resultado ? resultado.categoriaLabel : undefined;
    const tipoBoleto = "tipoBoleto" in resultado ? resultado.tipoBoleto : undefined;
    const competidorId = "competidorId" in resultado ? resultado.competidorId : undefined;
    const paqueteBaseLabel = "paqueteBaseLabel" in resultado ? resultado.paqueteBaseLabel : undefined;
    const academiaCrew = "academiaCrew" in resultado ? resultado.academiaCrew : undefined;
    const workshopsSeleccionados = "workshopsSeleccionados" in resultado ? resultado.workshopsSeleccionados : undefined;
    const workshopsOpenStyleSeleccionados =
        "workshopsOpenStyleSeleccionados" in resultado ? resultado.workshopsOpenStyleSeleccionados : undefined;
    const agregarOpenStyle = "agregarOpenStyle" in resultado ? resultado.agregarOpenStyle : undefined;
    const posibleDuplicado = resultado.ok && resultado.posibleDuplicado;
    const segundosDesdeUltimoEvento = resultado.ok ? resultado.segundosDesdeUltimoEvento : undefined;

    const encabezado = esOk
        ? (TIPO_EVENTO_ENCABEZADO[resultado.tipoEvento] ?? "Acceso registrado")
        : esBloqueado
          ? "QR bloqueado"
          : esConflicto
            ? "Intenta de nuevo"
            : "QR inválido";
    const colorEncabezado = esOk
        ? "border-boss-green/50 bg-boss-green/10 text-boss-green"
        : "border-boss-red/50 bg-boss-red/10 text-boss-red";

    async function alternarBloqueo(bloquear: boolean) {
        if (!qrToken) return;
        setProcesandoBloqueo(true);
        setErrorBloqueo(null);
        const respuesta = await bloquearAcceso(qrToken, bloquear);
        setProcesandoBloqueo(false);
        if (!respuesta.ok) {
            setErrorBloqueo(respuesta.error);
            return;
        }
        setEstadoLocal({ estadoAcceso: respuesta.data.estadoAcceso, estadoAccesoLabel: respuesta.data.estadoAccesoLabel });
        onCambioBloqueo();
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
            onClick={onCerrar}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm overflow-hidden rounded-2xl border border-boss-border bg-boss-panel shadow-2xl"
            >
                <div className={`border-b p-4 text-center font-display text-2xl uppercase tracking-widest ${colorEncabezado}`}>
                    {encabezado}
                </div>

                <div className="flex flex-col items-center gap-3 p-6 text-center">
                    {fotoUrl ? (
                        <Image
                            src={fotoUrl}
                            alt={nombre || "Foto"}
                            width={160}
                            height={160}
                            unoptimized
                            className="h-40 w-40 rounded-full border-2 border-boss-border object-cover"
                        />
                    ) : (
                        <div className="flex h-40 w-40 items-center justify-center rounded-full border-2 border-boss-border bg-boss-black text-boss-gray">
                            Sin foto
                        </div>
                    )}

                    {nombre && <p className="font-display text-2xl uppercase text-white">{nombre}</p>}

                    {posibleDuplicado && (
                        <div className="w-full rounded-md border-2 border-boss-red bg-boss-red/20 p-3 text-sm font-bold uppercase tracking-wide text-boss-red">
                            ⚠ Posible duplicado
                            {typeof segundosDesdeUltimoEvento === "number" && (
                                <span className="block font-normal normal-case tracking-normal">
                                    Este QR se escaneó hace {segundosDesdeUltimoEvento}s. Verifica identidad.
                                </span>
                            )}
                        </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
                        {estadoLocal && <BadgeEstadoAcceso estado={estadoLocal.estadoAcceso} label={estadoLocal.estadoAccesoLabel} />}
                        {categoriaLabel && <Badge>{categoriaLabel}</Badge>}
                        {tipoBoleto && <Badge>{tipoBoleto}</Badge>}
                        {competidorId && <Badge tone="green">{competidorId}</Badge>}
                    </div>

                    {(paqueteBaseLabel ||
                        academiaCrew ||
                        agregarOpenStyle ||
                        (workshopsSeleccionados && workshopsSeleccionados.length > 0) ||
                        (workshopsOpenStyleSeleccionados && workshopsOpenStyleSeleccionados.length > 0)) && (
                        <div className="w-full space-y-1.5 rounded-md border border-boss-border bg-boss-black/40 p-3 text-left text-sm">
                            {paqueteBaseLabel && (
                                <p>
                                    <span className="text-boss-gray">Paquete: </span>
                                    <span className="text-white">{paqueteBaseLabel}</span>
                                </p>
                            )}
                            {academiaCrew && (
                                <p>
                                    <span className="text-boss-gray">Academia/Crew: </span>
                                    <span className="text-white">{academiaCrew}</span>
                                </p>
                            )}
                            {workshopsSeleccionados && workshopsSeleccionados.length > 0 && (
                                <p>
                                    <span className="text-boss-gray">Workshops: </span>
                                    <span className="text-white">{workshopsSeleccionados.join(", ")}</span>
                                </p>
                            )}
                            {workshopsOpenStyleSeleccionados && workshopsOpenStyleSeleccionados.length > 0 && (
                                <p>
                                    <span className="text-boss-gray">Workshops Open Style: </span>
                                    <span className="text-white">{workshopsOpenStyleSeleccionados.join(", ")}</span>
                                </p>
                            )}
                            {agregarOpenStyle && (
                                <p className="text-boss-green">+ Open Style 1 vs 1</p>
                            )}
                        </div>
                    )}

                    {!esOk && !esBloqueado && !esConflicto && (
                        <p className="text-sm text-boss-gray">Este código no corresponde a un boleto pagado.</p>
                    )}

                    {errorBloqueo && <Alert>{errorBloqueo}</Alert>}
                </div>

                {estadoLocal && qrToken && (
                    <button
                        type="button"
                        disabled={procesandoBloqueo}
                        onClick={() => alternarBloqueo(estadoLocal.estadoAcceso !== "BLOQUEADO")}
                        className={`w-full border-t border-boss-border py-3 text-sm font-semibold uppercase tracking-wide transition-colors disabled:opacity-50 ${
                            estadoLocal.estadoAcceso === "BLOQUEADO"
                                ? "text-boss-green hover:text-boss-green"
                                : "text-boss-red hover:text-boss-red"
                        }`}
                    >
                        {procesandoBloqueo
                            ? "Procesando..."
                            : estadoLocal.estadoAcceso === "BLOQUEADO"
                              ? "Desbloquear este QR"
                              : "Bloquear este QR"}
                    </button>
                )}

                <button
                    type="button"
                    onClick={onCerrar}
                    className="w-full border-t border-boss-border py-3 text-sm font-semibold uppercase tracking-wide text-boss-gray transition-colors hover:text-white"
                >
                    Cerrar
                </button>
            </div>
        </div>
    );
}