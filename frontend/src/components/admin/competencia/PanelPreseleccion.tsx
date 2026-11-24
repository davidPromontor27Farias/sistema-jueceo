"use client";

import { useEffect, useState } from "react";
import {
    generarTopBracket,
    getResultadosPreseleccionStaff,
    type EstatusCompetencia,
    type ParticipanteEmpatado,
    type ResultadoPreseleccionItem,
} from "@/lib/adminApi";
import { Alert, Button, Card, SectionTitle } from "@/components/admin/ui";
import { RosterEscenario } from "./RosterEscenario";

// Ranking combinado en vivo de la fase de Preselección: cada juez puntúa
// individualmente a cada competidor pagado DENTRO DE SU PROPIO ESCENARIO (ver
// admin/jueceo y Preselección Paralela Multiescenario) — acá el admin ve un
// sub-panel de turno por cada escenario activo, más el ranking combinado de
// toda la categoría, y cuando todos ya calificaron corta el Top N automático
// (potencia de 2 más grande que no exceda el total calificado) con un clic.
// Si hay un empate exacto en la frontera de corte, el backend ya lanza solo
// la ronda extra de repechaje — no hay ninguna selección manual que hacer
// acá, solo informar quiénes van a repetir presentación.
export function PanelPreseleccion({
    categoriaId,
    categoriaNombre,
    estatus,
}: {
    categoriaId: string;
    categoriaNombre: string;
    estatus: EstatusCompetencia;
}) {
    const [resultados, setResultados] = useState<ResultadoPreseleccionItem[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [generando, setGenerando] = useState(false);
    const [empatados, setEmpatados] = useState<ParticipanteEmpatado[] | null>(null);

    useEffect(() => {
        let cancelado = false;
        const poll = async () => {
            const resResultados = await getResultadosPreseleccionStaff(categoriaId);
            if (cancelado) return;
            if (resResultados.ok) {
                setResultados(resResultados.data.resultados);
                setError(null);
            } else {
                setError(resResultados.error);
            }
        };
        poll();
        const id = setInterval(poll, 4000);
        return () => {
            cancelado = true;
            clearInterval(id);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [categoriaId]);

    const ordenados = [...(resultados ?? [])].sort((a, b) => (b.puntajeTotal ?? -1) - (a.puntajeTotal ?? -1));
    const faltanPorCalificar = ordenados.filter((p) => !p.completo);
    const listoParaGenerar = resultados !== null && resultados.length >= 4 && faltanPorCalificar.length === 0;

    // Roster por escenario (en vez de un panel de turno/tarima): agrupa el
    // mismo ranking que ya se trae arriba por escenarioNombre, para mostrar
    // quién presenta en cada uno y quién ya tiene su calificación completa.
    const gruposPorEscenario = new Map<string, ResultadoPreseleccionItem[]>();
    for (const r of ordenados) {
        const clave = r.escenarioNombre ?? "Sin escenario";
        if (!gruposPorEscenario.has(clave)) gruposPorEscenario.set(clave, []);
        gruposPorEscenario.get(clave)!.push(r);
    }

    const generar = async () => {
        setGenerando(true);
        setError(null);
        setEmpatados(null);
        const resultado = await generarTopBracket(categoriaId);
        setGenerando(false);

        if (resultado.ok) return;
        if (resultado.motivo === "REPECHAJE_DESEMPATE") {
            setEmpatados(resultado.empatados);
            return;
        }
        setError(resultado.error);
    };

        return (
        <Card className="mt-6">
            <SectionTitle>
                {estatus === "REPECHAJE_DESEMPATE" ? "Repechaje de desempate — " : "Preselección — "}
                {categoriaNombre}
            </SectionTitle>
            <p className="mt-2 text-sm leading-relaxed text-boss-gray">
                {estatus === "REPECHAJE_DESEMPATE"
                    ? "Hay un empate exacto en la frontera del corte. Los competidores empatados se consolidan en un solo escenario (los demás se deshabilitan para esta ronda) y se vuelven a presentar — los jueces de ese escenario los recalifican desde su propio listado, en el orden que prefieran. Se resuelve solo en cuanto terminen."
                    : "Cada juez puntúa individualmente a cada competidor pagado, dentro de su propio escenario, desde su propio listado (sin tarima ni turno compartido). El corte automático toma la potencia de 2 más grande (4/8/16/32/64) que no exceda el total calificado, con seeding: mejor puntaje contra peor puntaje."}
            </p>

            {error && <div className="mt-3"><Alert>{error}</Alert></div>}

            {resultados === null && <p className="mt-4 text-boss-gray">Cargando...</p>}
            {resultados !== null && resultados.length === 0 && (
                <p className="mt-4 text-boss-gray">No hay competidores con pago confirmado en esta categoría.</p>
            )}

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {[...gruposPorEscenario.entries()].map(([nombre, lista]) => (
                    <RosterEscenario key={nombre} escenarioNombre={nombre} participantes={lista} />
                ))}
            </div>

            {resultados !== null && (
                <div className="mt-6 space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-widest text-boss-gray">Ranking combinado</p>
                    {ordenados.length === 0 && (
                        <p className="text-boss-gray">No hay competidores con pago confirmado en esta categoría.</p>
                    )}
                    {ordenados.map((p, i) => (
                        <div
                            key={p.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-boss-border px-3 py-2 text-sm"
                        >
                            <span className="text-white">
                                <span className="mr-2 text-boss-gray">#{i + 1}</span>
                                {p.nombreArtistico || `${p.nombres} ${p.apellidos}`}
                                <span className="ml-2 text-xs text-boss-gray">({p.escenarioNombre ?? "sin escenario"})</span>
                                {p.numeroDesempate > 0 && (
                                    <span className="ml-2 rounded-full bg-yellow-500/15 px-2 py-0.5 text-[11px] normal-case text-yellow-400">
                                        Repechaje {p.numeroDesempate}
                                    </span>
                                )}
                            </span>
                            <span className={p.completo ? "text-boss-green" : "text-boss-gray"}>
                                {p.puntajeTotal ?? "—"} pts · {p.calificacionesRecibidas}/{p.calificacionesEsperadas} calificaciones
                            </span>
                        </div>
                    ))}
                </div>
            )}

            {empatados && (
                <div className="mt-5 rounded-md border border-yellow-500/40 bg-yellow-950/20 p-4">
                    <p className="text-sm font-medium text-yellow-300">
                        Empate exacto en la frontera de corte — se lanzó automáticamente una ronda extra para:
                    </p>
                    <ul className="mt-2 list-disc pl-5 text-sm text-white">
                        {empatados.map((e) => (
                            <li key={e.id}>
                                {e.nombre} — {e.puntajeTotal} pts
                            </li>
                        ))}
                    </ul>
                    <p className="mt-2 text-xs text-boss-gray">
                        Se resuelve solo en cuanto los jueces de su escenario los recalifiquen — no hace falta que hagas
                        nada más aquí.
                    </p>
                </div>
            )}

            <Button
                variant="primary"
                onClick={generar}
                disabled={generando || !listoParaGenerar}
                className="mt-5 w-full py-3 font-display text-lg tracking-wider"
            >
                {generando
                    ? "Generando..."
                    : faltanPorCalificar.length > 0
                      ? `Faltan ${faltanPorCalificar.length} por calificar`
                      : "Generar Top Bracket"}
            </Button>
        </Card>
    );
}

