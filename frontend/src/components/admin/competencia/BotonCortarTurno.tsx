"use client";

import { useState } from "react";
import { cortarTurno, type Enfrentamiento } from "@/lib/adminApi";
import type { EstadoSecuencia } from "@/app/pantalla/SecuenciaBatalla";
import { Button } from "@/components/admin/ui";
import { nombreOMostrar } from "./helpers";

// Le da al SUPER_ADMIN el mismo cronómetro que ve la pantalla pública, más
// un botón para cortar el turno del competidor en tabla antes de que se
// agote el tiempo (ej. terminó a los 45s de un turno de 60s) — así el
// contrincante no tiene que esperar el resto del cronómetro para pasar.
export function BotonCortarTurno({
    fase,
    segundosRestantes,
    enfrentamiento,
}: {
    fase: EstadoSecuencia["fase"];
    segundosRestantes: number;
    enfrentamiento: Enfrentamiento;
}) {
    const [cortando, setCortando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const esTurnoDeA = fase === "turno_a";
    const esTurnoDeB = fase === "turno_b";
    if (!esTurnoDeA && !esTurnoDeB) return null;

    const competidorEnTurno = esTurnoDeA ? enfrentamiento.competidorA : enfrentamiento.competidorB;

    const onCortar = async () => {
        setCortando(true);
        setError(null);
        const resultado = await cortarTurno(enfrentamiento.id, esTurnoDeA ? "A" : "B");
        setCortando(false);
        if (!resultado.ok) {
            setError(resultado.error);
        }
    };

    return (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md border border-boss-red/40 bg-boss-red/5 p-3.5">
            <p className="font-display text-2xl text-boss-red">{segundosRestantes}s</p>
            <Button variant="primary" onClick={onCortar} disabled={cortando} className="py-2 text-xs">
                {cortando ? "Cortando..." : `Cortar turno de ${nombreOMostrar(competidorEnTurno)}`}
            </Button>
            {error && <p className="text-sm font-medium text-red-400">{error}</p>}
        </div>
    );
}
