"use client";

import { useEffect, useState } from "react";
import { useAdminSession } from "@/app/admin/AdminSessionContext";
import { useSecuenciaBatalla } from "@/app/pantalla/SecuenciaBatalla";
import {
    getBatallasEnCurso,
    getEnfrentamientos,
    updateEnfrentamiento,
    type Enfrentamiento,
    type EnfrentamientoEnCurso,
    type EstatusEnfrentamiento,
} from "@/lib/adminApi";
import { Alert, Badge, Card, SectionTitle } from "@/components/admin/ui";
import { BotonPausa } from "./BotonPausa";
import { BotonCortarTurno } from "./BotonCortarTurno";
import { BotonCompetidor } from "./BotonCompetidor";
import { nombreOMostrar } from "./helpers";
import { BotonFinalizarBaile } from "./BotonFinalizarBaile";

const ESTATUS_ENFRENTAMIENTO_LABEL: Record<EstatusEnfrentamiento, string> = {
    PENDIENTE: "Pendiente",
    EN_CURSO: "En curso",
    FINALIZADO: "Finalizado",
};

export function PanelEnfrentamientos({ categoriaId, categoriaNombre }: { categoriaId: string; categoriaNombre: string }) {
    const { admin } = useAdminSession();
    // Cortar turno y Finalizar rondas de baile son solo del admin general —
    // STAFF_JUECEO entra a este panel pero no puede tocar las presentaciones.
    const esSuperAdmin = admin?.rol === "SUPER_ADMIN";
    const [enfrentamientos, setEnfrentamientos] = useState<Enfrentamiento[] | null>(null);
    const [enCurso, setEnCurso] = useState<EnfrentamientoEnCurso[]>([]);
    const [error, setError] = useState<string | null>(null);

    const cargar = async () => {
        const [resEnfrentamientos, resEnCurso] = await Promise.all([getEnfrentamientos(categoriaId), getBatallasEnCurso()]);
        if (resEnfrentamientos.ok) {
            setEnfrentamientos(resEnfrentamientos.data.enfrentamientos);
        } else {
            setError(resEnfrentamientos.error);
        }
        if (resEnCurso.ok) {
            setEnCurso(resEnCurso.data.enfrentamientos);
        }
    };

    // Se sondea cada 3s (no solo al montar) para que el cronómetro de
    // "cortar turno" avance en vivo y detecte el corte apenas se registre —
    // ver la sección de recorte en BotonCortarTurno / useSecuenciaBatalla.
    useEffect(() => {
        let cancelado = false;
        const poll = async () => {
            const [resEnfrentamientos, resEnCurso] = await Promise.all([
                getEnfrentamientos(categoriaId),
                getBatallasEnCurso(),
            ]);
            if (cancelado) return;
            if (resEnfrentamientos.ok) {
                setEnfrentamientos(resEnfrentamientos.data.enfrentamientos);
            } else {
                setError(resEnfrentamientos.error);
            }
            if (resEnCurso.ok) {
                setEnCurso(resEnCurso.data.enfrentamientos);
            }
        };
        poll();
        const id = setInterval(poll, 3000);
        return () => {
            cancelado = true;
            clearInterval(id);
        };
    }, [categoriaId]);

    const progresoPorId = new Map(enCurso.map((e) => [e.id, e]));

    // Mismo cronómetro que ve la pantalla pública para la batalla en curso de
    // esta categoría: permite mostrar el botón de "cortar turno" justo en la
    // tarjeta del enfrentamiento, sin tener que ir a Control de pantallas.
    const secuencia = useSecuenciaBatalla(enfrentamientos ?? []);

    const marcarGanador = async (enfrentamientoId: string, ganadorId: string) => {
        const resultado = await updateEnfrentamiento(enfrentamientoId, { ganadorId, estatus: "FINALIZADO" });
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        cargar();
    };

    const iniciarBatalla = async (enfrentamientoId: string) => {
        const resultado = await updateEnfrentamiento(enfrentamientoId, { estatus: "EN_CURSO" });
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        cargar();
    };

    const rondas = Array.from(new Set((enfrentamientos ?? []).map((e) => e.rondaNumero))).sort((a, b) => a - b);

    return (
        <Card className="mt-6">
            <SectionTitle>Enfrentamientos — {categoriaNombre}</SectionTitle>

            {error && <div className="mt-2"><Alert>{error}</Alert></div>}

            <div className="mt-5 space-y-6">
                {enfrentamientos === null && <p className="text-boss-gray">Cargando...</p>}
                {enfrentamientos?.length === 0 && (
                    <p className="text-boss-gray">
                        Todavía no hay enfrentamientos para esta categoría — cambia su estatus a &quot;En curso&quot; arriba
                        para generar el bracket.
                    </p>
                )}
                {rondas.map((numeroRonda) => {
                    const deEstaRonda = (enfrentamientos ?? []).filter((e) => e.rondaNumero === numeroRonda);
                    const nombre = deEstaRonda[0]?.ronda ?? `Ronda ${numeroRonda}`;
                    return (
                        <div key={numeroRonda}>
                            <h3 className="mb-2 font-display text-sm uppercase tracking-widest text-boss-red">{nombre}</h3>
                            <div className="space-y-3">
                                {deEstaRonda.map((enf) => {
                                    const esBye = !enf.competidorB && !!enf.ganador;
                                    const progreso = progresoPorId.get(enf.id);
                                    const puedeIniciar = enf.estatus === "PENDIENTE" && !esBye;

                                    return (
                                        <div key={enf.id} className="rounded-md border border-boss-border p-3.5 transition-colors">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <p className="text-sm font-semibold uppercase tracking-wide text-boss-gray">
                                                    {ESTATUS_ENFRENTAMIENTO_LABEL[enf.estatus]}
                                                    {enf.numeroDesempate > 0 && (
                                                        <span className="ml-2 rounded-full bg-yellow-500/15 px-2 py-0.5 text-[11px] normal-case text-yellow-400">
                                                            Ronda de desempate {enf.numeroDesempate}
                                                        </span>
                                                    )}
                                                    {enf.pausadoEn && (
                                                        <span className="ml-2 normal-case">
                                                            <Badge tone="amber">⏸ Pausado</Badge>
                                                        </span>
                                                    )}
                                                    {progreso && (
                                                        <span className="ml-2 normal-case text-boss-gray">
                                                            · {progreso.calificacionesRecibidas} de {progreso.juecesActivos} jueces
                                                            calificaron
                                                        </span>
                                                    )}
                                                </p>
                                                {puedeIniciar && (
                                                    <button
                                                        type="button"
                                                        onClick={() => iniciarBatalla(enf.id)}
                                                        className="rounded-md border border-boss-red px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-boss-red transition-all duration-150 hover:bg-boss-red hover:text-white active:scale-[0.97]"
                                                    >
                                                        Iniciar batalla
                                                    </button>
                                                )}
                                                {esSuperAdmin && enf.estatus === "EN_CURSO" && (
                                                    <span className="flex items-center gap-2">
                                                        <BotonPausa enfrentamiento={enf} onCambio={cargar} />
                                                        <BotonFinalizarBaile enfrentamiento={enf} onFinalizado={cargar} />
                                                    </span>
                                                )}
                                            </div>

                                            <div className="mt-2 flex flex-wrap items-center gap-3">
                                                <span className="text-sm text-white">
                                                    {nombreOMostrar(enf.competidorA)}
                                                    {enf.ganador?.id === enf.competidorA?.id && " 🏆"}
                                                </span>
                                                {esBye ? (
                                                    <span className="text-sm text-boss-gray">BYE — pase directo</span>
                                                ) : (
                                                    <>
                                                        <span className="text-boss-gray">vs</span>
                                                        <span className="text-sm text-white">
                                                            {nombreOMostrar(enf.competidorB)}
                                                            {enf.ganador?.id === enf.competidorB?.id && " 🏆"}
                                                        </span>
                                                    </>
                                                )}
                                            </div>

                                            {esSuperAdmin && secuencia.enfrentamiento?.id === enf.id && (
                                                <BotonCortarTurno
                                                    fase={secuencia.fase}
                                                    segundosRestantes={secuencia.segundosRestantes}
                                                    enfrentamiento={enf}
                                                />
                                            )}

                                            {!esBye && enf.estatus !== "FINALIZADO" && (
                                                <details className="mt-3">
                                                    <summary className="cursor-pointer text-xs uppercase tracking-wide text-boss-gray hover:text-boss-red">
                                                        Respaldo manual (forzar resultado sin esperar a los jueces)
                                                    </summary>
                                                    <div className="mt-2 flex flex-wrap items-center gap-3">
                                                        <BotonCompetidor
                                                            competidor={enf.competidorA}
                                                            esGanador={enf.ganador?.id === enf.competidorA?.id}
                                                            onElegir={() => enf.competidorA && marcarGanador(enf.id, enf.competidorA.id)}
                                                        />
                                                        <span className="text-boss-gray">vs</span>
                                                        <BotonCompetidor
                                                            competidor={enf.competidorB}
                                                            esGanador={enf.ganador?.id === enf.competidorB?.id}
                                                            onElegir={() => enf.competidorB && marcarGanador(enf.id, enf.competidorB.id)}
                                                        />
                                                    </div>
                                                </details>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}
