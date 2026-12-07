"use client";

import { useEffect, useState } from "react";
import { RequireRol } from "../layout";
import {
    generarBracket,
    getCategoriasEstado,
    getEventoActivo,
    getPantallaEstado,
    iniciarPreseleccion,
    patchCategoriaDosRondas,
    patchCategoriaEstado,
    patchPantallaEstado,
    type CategoriaEstado,
    type EstatusCompetencia,
    type Evento,
    type PantallaEstado,
} from "@/lib/adminApi";
import { Alert, Badge, Button, PageHeader } from "@/components/admin/ui";
import { PanelPreseleccion } from "@/components/admin/competencia/PanelPreseleccion";
import { PanelEnfrentamientos } from "@/components/admin/competencia/PanelEnfrentamientos";
import { EventoActivoBanner } from "@/components/admin/EventoActivoBanner";

const ESTATUS_CATEGORIA_LABEL: Record<EstatusCompetencia, string> = {
    NO_INICIADA: "No iniciada",
    PRESELECCION: "Preselección",
    REPECHAJE_DESEMPATE: "Repechaje (desempate)",
    EN_CURSO: "En curso",
    FINALIZADA: "Finalizada",
};
// Destinos que el admin puede elegir a mano en el selector de abajo.
// PRESELECCION se arranca con su propio botón ("Iniciar preselección", reparte
// a los competidores por escenario) y REPECHAJE_DESEMPATE lo controla el
// sistema solo ante un empate en la frontera de corte — ninguno de los dos es
// un destino manual válido (el backend los rechaza).
const ESTATUS_CATEGORIA_OPCIONES: EstatusCompetencia[] = ["NO_INICIADA", "EN_CURSO", "FINALIZADA"];

export default function AdminCompetenciaPage() {
    return (
        <RequireRol roles={["SUPER_ADMIN", "STAFF_JUECEO"]}>
            <CompetenciaContenido />
        </RequireRol>
    );
}

function CompetenciaContenido() {
    const [categorias, setCategorias] = useState<CategoriaEstado[] | null>(null);
    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<string | null>(null);
    const [pantallaEstado, setPantallaEstado] = useState<PantallaEstado | null>(null);
    const [eventoActivo, setEventoActivo] = useState<Evento | null>(null);
    const [error, setError] = useState<string | null>(null);

    const cargarCategorias = async () => {
        const resultado = await getCategoriasEstado();
        if (resultado.ok) {
            setCategorias(resultado.data.categorias);
            setError(null);
        } else {
            setError(resultado.error);
        }
    };

    // Poll (no solo carga inicial): así el panel se autocorrige solo si el
    // estatus de una categoría cambia "por detrás" de este componente — ej.
    // al generar el Top Bracket desde PanelPreseleccion, que ya deja la
    // categoría en EN_CURSO en el backend — sin esto, el admin se quedaba
    // viendo el panel de Preselección (con el botón ya inútil, la categoría
    // ya no acepta otro bracket) hasta refrescar la página a mano.
    useEffect(() => {
        let cancelado = false;
        const poll = async () => {
            const resultado = await getCategoriasEstado();
            if (cancelado) return;
            if (resultado.ok) {
                setCategorias(resultado.data.categorias);
                setError(null);
            } else {
                setError(resultado.error);
            }
        };
        poll();
        const id = setInterval(poll, 4000);
        return () => {
            cancelado = true;
            clearInterval(id);
        };
    }, []);

    // Solo para mostrar en el banner "Viendo evento: ..." — getCategoriasEstado
    // ya resuelve internamente sobre el evento activo del lado del backend,
    // esto es puramente informativo para el admin.
    useEffect(() => {
        let cancelado = false;
        getEventoActivo().then((resultado) => {
            if (cancelado || !resultado.ok) return;
            setEventoActivo(resultado.data.evento);
        });
        return () => {
            cancelado = true;
        };
    }, []);

    useEffect(() => {
        let cancelado = false;
        getPantallaEstado().then((resPantalla) => {
            if (cancelado) return;
            if (resPantalla.ok) {
                setPantallaEstado(resPantalla.data.estado);
                setCategoriaSeleccionada((actual) => actual ?? resPantalla.data.estado.categoriaEnfocadaId);
            }
        });
        return () => {
            cancelado = true;
        };
    }, []);

    // Al pasar una categoría a "En curso" por primera vez, se genera el
    // bracket solo (sorteo con los competidores pagados) — ya no hace falta
    // el botón aparte de "Generar bracket". Si la categoría ya tenía un
    // bracket (ej. se estaba reanudando después de pasarla a "No iniciada"),
    // generarBracket responde con el error de "ya existen enfrentamientos" y
    // ahí solo se actualiza el estatus normal, sin tocar el bracket existente.
    const cambiarEstatus = async (categoriaId: string, estatus: EstatusCompetencia) => {
        setError(null);

        if (estatus === "EN_CURSO") {
            const resultadoBracket = await generarBracket(categoriaId);
            if (resultadoBracket.ok) {
                cargarCategorias();
                return;
            }
            if (!resultadoBracket.error.includes("Ya existen enfrentamientos")) {
                setError(resultadoBracket.error);
                return;
            }
        }

        const resultado = await patchCategoriaEstado(categoriaId, estatus);
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        cargarCategorias();
    };

    // Arranca la Preselección: reparte a los competidores pagados en lotes
    // proporcionales por orden de registro entre los escenarios que tengan
    // al menos un juez activo asignado (ver Preselección Paralela
    // Multiescenario). Reemplaza el viejo cambiarEstatus(categoria,
    // "PRESELECCION"), que el backend ya no acepta.
    const iniciarPreseleccionCategoria = async (categoriaId: string) => {
        setError(null);
        const resultado = await iniciarPreseleccion(categoriaId);
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        cargarCategorias();
    };

    // Solo disponible mientras la categoría sigue en NO_INICIADA (el backend
    // lo rechaza después) — cada juez tendrá que completar la ronda 1 de todo
    // su escenario antes de que se le desbloquee la ronda 2 (ver admin/jueceo).
    const toggleDosRondas = async (categoriaId: string, valorActual: boolean) => {
        setError(null);
        const resultado = await patchCategoriaDosRondas(categoriaId, !valorActual);
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        cargarCategorias();
    };

    // Antes había que enfocar la categoría en Control de pantallas Y
    // seleccionarla aquí para trabajarla — dos pasos para lo mismo. Ahora,
    // elegir una categoría aquí también la enfoca en la pantalla pública de
    // una vez (respetando la vista que ya esté activa: Brackets,
    // Enfrentamientos, etc. — solo cambia CUÁL categoría, no QUÉ vista).
    const seleccionarCategoria = async (categoriaId: string) => {
        setCategoriaSeleccionada(categoriaId);
        const vista = pantallaEstado?.vista ?? "ENFRENTAMIENTOS";
        const resultado = await patchPantallaEstado({ vista, categoriaEnfocadaId: categoriaId });
        if (resultado.ok) {
            setPantallaEstado(resultado.data.estado);
        }
    };

    return (
        <div>
            <PageHeader
                title="Control de competencia"
                description="Arranca cada categoría y captura sus enfrentamientos y resultados. Al elegir una categoría también se enfoca de una vez en la pantalla pública — ya no hace falta repetirlo en Control de pantallas."
            />

            {eventoActivo && <div className="mt-4"><EventoActivoBanner evento={eventoActivo} /></div>}

            {error && <div className="mt-4"><Alert>{error}</Alert></div>}

            <div className="mt-6 space-y-2.5">
                {categorias === null && <p className="text-boss-gray">Cargando...</p>}
                {categorias?.map((c) => (
                    <div
                        key={c.id}
                        className={[
                            "flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5 transition-colors duration-150",
                            categoriaSeleccionada === c.id
                                ? "border-boss-red bg-boss-red/10"
                                : "border-boss-border bg-boss-panel/60",
                        ].join(" ")}
                    >
                        <button
                            type="button"
                            onClick={() => seleccionarCategoria(c.id)}
                            className="flex items-center gap-2 text-left font-medium text-white transition-colors hover:text-boss-red"
                        >
                            {c.nombre}
                            {pantallaEstado?.categoriaEnfocadaId === c.id && (
                                <Badge tone="green">
                                    <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-boss-green" />
                                    En pantalla
                                </Badge>
                            )}
                        </button>

                        {c.estatus === "NO_INICIADA" && (
                            <div className="flex items-center gap-3">
                                <label className="flex items-center gap-1.5 text-xs font-medium text-boss-gray">
                                    <input
                                        type="checkbox"
                                        checked={c.preseleccionDosRondas}
                                        onChange={() => toggleDosRondas(c.id, c.preseleccionDosRondas)}
                                        className="h-3.5 w-3.5 accent-boss-red"
                                    />
                                    Dos rondas
                                </label>
                                <Button onClick={() => iniciarPreseleccionCategoria(c.id)}>Iniciar preselección</Button>
                            </div>
                        )}

                        <select
                            value={c.estatus}
                            onChange={(e) => cambiarEstatus(c.id, e.target.value as EstatusCompetencia)}
                            className="rounded-md border border-boss-border bg-boss-black px-2 py-1.5 text-sm text-foreground transition-colors focus:border-boss-red focus:outline-none focus:ring-2 focus:ring-boss-red/40"
                        >
                            {!ESTATUS_CATEGORIA_OPCIONES.includes(c.estatus) && (
                                <option value={c.estatus} disabled>
                                    {ESTATUS_CATEGORIA_LABEL[c.estatus]}
                                </option>
                            )}
                            {ESTATUS_CATEGORIA_OPCIONES.map((estatus) => (
                                <option key={estatus} value={estatus}>
                                    {ESTATUS_CATEGORIA_LABEL[estatus]}
                                </option>
                            ))}
                        </select>
                    </div>
                ))}
            </div>

            {categoriaSeleccionada &&
                (() => {
                    const categoria = categorias?.find((c) => c.id === categoriaSeleccionada);
                    if (!categoria) return null;
                    return categoria.estatus === "PRESELECCION" || categoria.estatus === "REPECHAJE_DESEMPATE" ? (
                        <PanelPreseleccion categoriaId={categoria.id} categoriaNombre={categoria.nombre} estatus={categoria.estatus} />
                    ) : (
                        <PanelEnfrentamientos categoriaId={categoria.id} categoriaNombre={categoria.nombre} />
                    );
                })()}
        </div>
    );
}
