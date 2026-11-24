
"use client";

import { useEffect, useState } from "react";
import {
    calificarEnfrentamiento,
    type EnfrentamientoEnCurso,
    type PuntajesCalificacion,
    type ResultadoCalificacion,
} from "@/lib/adminApi";
import { calcularLimites } from "@/app/pantalla/SecuenciaBatalla";
import { Alert, Button, Card } from "@/components/admin/ui";
import { nombreCompetidor } from "./helpers";
import { ColumnaCompetidor } from "./ColumnaCompetidor";

// 0 = todavía sin seleccionar; el juez debe tocar una estrella para cada
// criterio antes de poder enviar (ver `todosCalificados`).
const PUNTAJES_INICIALES: PuntajesCalificacion = {
    tecnicaA: 0,
    ejecucionA: 0,
    vocabularioA: 0,
    musicalidadA: 0,
    originalidadA: 0,
    tecnicaB: 0,
    ejecucionB: 0,
    vocabularioB: 0,
    musicalidadB: 0,
    originalidadB: 0,
};

export function FormularioCalificacion({
    enfrentamiento,
    categoriaNombre,
    onCalificado,
}: {
    enfrentamiento: EnfrentamientoEnCurso;
    categoriaNombre: string;
    onCalificado: () => void;
}) {
    const [puntajes, setPuntajes] = useState<PuntajesCalificacion>(PUNTAJES_INICIALES);
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [resultado, setResultado] = useState<ResultadoCalificacion | null>(null);
    const [ahora, setAhora] = useState(() => Date.now());

    // El envío espera a que AMBOS competidores (A y B) terminen su turno en
    // tarima — las estrellas se pueden ir marcando desde antes. Con
    // rondasBaile > 1 (2 en Semifinal, 3 en Final) espera a que terminen
    // TODAS las vueltas, no solo la primera. `bailesFinalizadosEn` (botón
    // "Finalizar rondas de baile" en Admin > Competencia) desbloquea el
    // envío de inmediato sin esperar el tiempo nominal — si nunca se usa, se
    // cae al cálculo de tiempo de siempre.
    useEffect(() => {
        const id = setInterval(() => setAhora(Date.now()), 500);
        return () => clearInterval(id);
    }, []);
    const { vueltas } = calcularLimites(enfrentamiento);
    const finTurnoB = vueltas[vueltas.length - 1]!.finTurnoB;
    const inicio = new Date(enfrentamiento.iniciadoEn ?? enfrentamiento.updatedAt).getTime();
    // Resta el tiempo pausado (pausa técnica, ej. falla de sonido) del
    // transcurrido real — si no, el reloj de pared seguía corriendo durante
    // la pausa y el botón de enviar se habilitaba aunque la presentación no
    // hubiera terminado de verdad. Ver pausadoEn/pausaAcumuladaMs en
    // schema.prisma y el mismo ajuste en SecuenciaBatalla.tsx.
    const pausaMs =
        enfrentamiento.pausaAcumuladaMs +
        (enfrentamiento.pausadoEn ? Math.max(0, ahora - new Date(enfrentamiento.pausadoEn).getTime()) : 0);
    const presentacionTerminada = !!enfrentamiento.bailesFinalizadosEn || ahora - inicio - pausaMs >= finTurnoB;

    const setValor = (campo: keyof PuntajesCalificacion, valor: number) => {
        setPuntajes((prev) => ({ ...prev, [campo]: valor }));
    };

    const todosCalificados = Object.values(puntajes).every((v) => v >= 1);

    const enviar = async () => {
        setEnviando(true);
        setError(null);
        const resp = await calificarEnfrentamiento(enfrentamiento.id, puntajes);
        setEnviando(false);
        if (!resp.ok) {
            setError(resp.error);
            return;
        }
        setResultado(resp.data);
        onCalificado();
    };

    if (resultado) {
        return (
            <div className="mt-6 rounded-lg border border-boss-green/40 bg-boss-green/10 p-5 text-center">
                {!resultado.completo && (
                    <p className="text-boss-green">Calificación enviada. Faltan {resultado.faltan} juez(es).</p>
                )}
                {resultado.completo && resultado.empatado && (
                    <p className="text-boss-green">
                        ¡Empate! Se lanza automáticamente la ronda de desempate {resultado.numeroDesempate} —
                        prepárense para calificar de nuevo.
                    </p>
                )}
                {resultado.completo && !resultado.empatado && (
                    <p className="text-boss-green">Calificación enviada. Ganador decidido.</p>
                )}
            </div>
        );
    }

    return (
        <Card className="mt-6">
            <p className="font-display text-lg uppercase tracking-wide text-white">
                {categoriaNombre} — {enfrentamiento.ronda}
            </p>

            {error && <div className="mt-2"><Alert>{error}</Alert></div>}
            {enfrentamiento.pausadoEn && (
                <div className="mt-2">
                    <Alert tone="amber">Pausa técnica en curso — el envío se habilita cuando se reanude.</Alert>
                </div>
            )}

            <div className="mt-4 grid gap-6 sm:grid-cols-2">
                <ColumnaCompetidor
                    titulo={nombreCompetidor(enfrentamiento.competidorA)}
                    sufijo="A"
                    puntajes={puntajes}
                    onCambio={setValor}
                />
                <ColumnaCompetidor
                    titulo={nombreCompetidor(enfrentamiento.competidorB)}
                    sufijo="B"
                    puntajes={puntajes}
                    onCambio={setValor}
                />
            </div>

            {!presentacionTerminada && (
                <p className="mt-3 text-center text-sm text-boss-gray">Espera a que termine la presentación para poder enviar.</p>
            )}
            {presentacionTerminada && !todosCalificados && (
                <p className="mt-3 text-center text-sm text-boss-gray">
                    Selecciona una calificación de 1 a 5 estrellas en cada criterio para poder enviar.
                </p>
            )}

            <Button
                variant="primary"
                onClick={enviar}
                disabled={enviando || !todosCalificados || !presentacionTerminada}
                className="mt-5 w-full py-3 font-display text-lg tracking-wider"
            >
                {enviando ? "Enviando..." : "Enviar calificación"}
            </Button>
        </Card>
    );
}