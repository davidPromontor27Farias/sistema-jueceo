"use client";

import { useState } from "react";
import { calificarPreseleccion, type ParticipantePreseleccion, type PuntajesPreseleccion } from "@/lib/adminApi";
import { Alert, Badge, Button } from "@/components/admin/ui";
import { CRITERIOS_BASE, LABEL_CRITERIO } from "./criterios";
import { nombreParticipante } from "./helpers";
import { EstrellasCalificacion } from "./EstrellasCalificacion";

const PUNTAJES_PRESELECCION_INICIALES: PuntajesPreseleccion = {
    tecnica: 0,
    ejecucion: 0,
    vocabulario: 0,
    musicalidad: 0,
    originalidad: 0,
};

// Formulario de un participante elegido de la lista. Guardado inmediato por
// request (no hay envío por lote): si la conexión falla a mitad del evento,
// todo lo ya calificado queda persistido en el servidor y solo se pierde el
// intento actual, que se puede reintentar sin perder nada más.
export function FormularioPreseleccion({
    participante,
    onCalificado,
    onCancelar,
}: {
    participante: ParticipantePreseleccion;
    onCalificado: () => void;
    onCancelar: () => void;
}) {
    const [puntajes, setPuntajes] = useState<PuntajesPreseleccion>(PUNTAJES_PRESELECCION_INICIALES);
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const setValor = (campo: keyof PuntajesPreseleccion, valor: number) => {
        setPuntajes((prev) => ({ ...prev, [campo]: valor }));
    };

    const todosCalificados = Object.values(puntajes).every((v) => v >= 1);

    const enviar = async () => {
        setEnviando(true);
        setError(null);
        const resp = await calificarPreseleccion(participante.id, puntajes);
        setEnviando(false);
        if (!resp.ok) {
            setError(resp.error);
            return;
        }
        onCalificado();
    };

    return (
        <div className="mt-3 rounded-md border border-boss-border p-4">
            <div className="flex items-center justify-between gap-3">
                <p className="font-display text-base uppercase text-white">
                    {nombreParticipante(participante)}
                    {participante.rondaVigente === 2 && (
                        <span className="ml-2">
                            <Badge tone="red">Ronda 2</Badge>
                        </span>
                    )}
                </p>
                <Button variant="ghost" onClick={onCancelar} disabled={enviando} className="shrink-0 px-0">
                    Volver a la lista
                </Button>
            </div>

            {error && <div className="mt-2"><Alert>{error}</Alert></div>}

            <div className="mt-3 space-y-4">
                {CRITERIOS_BASE.map((criterio) => (
                    <div key={criterio} className="flex items-center justify-between gap-3">
                        <span className="text-2xl font-semibold text-boss-gray">{LABEL_CRITERIO[criterio]}</span>
                        <EstrellasCalificacion valor={puntajes[criterio]} onCambio={(v) => setValor(criterio, v)} />
                    </div>
                ))}
            </div>

            {!todosCalificados && (
                <p className="mt-3 text-center text-sm text-boss-gray">
                    Selecciona una calificación de 1 a 5 estrellas en cada criterio para poder enviar.
                </p>
            )}

            <Button
                variant="primary"
                onClick={enviar}
                disabled={enviando || !todosCalificados}
                className="mt-4 w-full py-3 font-display text-lg tracking-wider"
            >
                {enviando ? "Guardando..." : "Guardar calificación"}
            </Button>
        </div>
    );
}
