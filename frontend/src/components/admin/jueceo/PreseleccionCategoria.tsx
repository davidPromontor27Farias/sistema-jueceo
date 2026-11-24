"use client";

import { useEffect, useState } from "react";
import { getParticipantesPreseleccion, type ParticipantePreseleccion } from "@/lib/adminApi";
import { Alert, Badge, Card } from "@/components/admin/ui";
import { FilaParticipante } from "./FilaParticipante";
import { FormularioPreseleccion } from "./FormularioPreseleccion";

// Una categoría en fase de Preselección: muestra el listado completo de
// competidores asignados al escenario de este juez, en el mismo orden en que
// se van a presentar (orden de registro). El juez puede calificar a
// cualquiera de la lista en cualquier momento — ya no depende de que el
// staff los suba a tarima uno por uno ni de que corte la rutina; el staff
// solo arranca la Preselección, el resto lo decide cada juez a su ritmo
// según lo que vaya viendo en vivo.
export function PreseleccionCategoria({
    categoriaId,
    categoriaNombre,
    escenarioId,
}: {
    categoriaId: string;
    categoriaNombre: string;
    escenarioId: string;
}) {
    const [participantes, setParticipantes] = useState<ParticipantePreseleccion[] | null>(null);
    // dosRondas/rondaJuez vienen del backend (ver GET .../preseleccion/
    // participantes): la ronda 2 solo se desbloquea para este juez cuando ya
    // calificó en ronda 1 a TODOS los competidores de SU escenario.
    const [dosRondas, setDosRondas] = useState(false);
    const [rondaJuez, setRondaJuez] = useState<1 | 2>(1);
    const [error, setError] = useState<string | null>(null);
    const [calificandoId, setCalificandoId] = useState<string | null>(null);

    const cargar = () => {
        getParticipantesPreseleccion(categoriaId, escenarioId).then((resp) => {
            if (resp.ok) {
                setParticipantes(resp.data.participantes);
                setDosRondas(resp.data.dosRondas);
                setRondaJuez(resp.data.rondaJuez);
                setError(null);
            } else {
                setError(resp.error);
            }
        });
    };

    useEffect(() => {
        cargar();
        const id = setInterval(cargar, 4000);
        return () => clearInterval(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [categoriaId, escenarioId]);

    const calificando = calificandoId ? participantes?.find((p) => p.id === calificandoId) ?? null : null;

    return (
        <Card className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-lg uppercase tracking-wide text-white">
                    Preselección — {categoriaNombre}
                </p>
                {dosRondas && <Badge tone="red">Ronda {rondaJuez} de 2</Badge>}
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-boss-gray">
                {!dosRondas
                    ? "Califica a cada competidor de tu escenario conforme se vaya presentando, en el orden que prefieras."
                    : rondaJuez === 1
                      ? "Esta categoría es de dos rondas: completa la ronda 1 con todo tu escenario antes de que se desbloquee la ronda 2."
                      : "Ronda 1 completa — ahora califica la ronda 2 de cada competidor de tu escenario."}
            </p>

            {error && <div className="mt-2"><Alert>{error}</Alert></div>}
            {participantes === null && <p className="mt-2 text-boss-gray">Cargando...</p>}
            {participantes !== null && participantes.length === 0 && (
                <p className="mt-2 text-boss-gray">No hay competidores asignados a tu escenario en esta categoría.</p>
            )}

            {calificando ? (
                <FormularioPreseleccion
                    key={`${calificando.id}-${calificando.rondaVigente}`}
                    participante={calificando}
                    onCalificado={() => {
                        setCalificandoId(null);
                        cargar();
                    }}
                    onCancelar={() => setCalificandoId(null)}
                />
            ) : (
                participantes &&
                participantes.length > 0 && (
                    <div className="mt-3 space-y-2">
                        {participantes.map((p, i) => (
                            <FilaParticipante
                                key={p.id}
                                numero={i + 1}
                                participante={p}
                                dosRondas={dosRondas}
                                onCalificar={() => setCalificandoId(p.id)}
                            />
                        ))}
                    </div>
                )
            )}
        </Card>
    );
}
