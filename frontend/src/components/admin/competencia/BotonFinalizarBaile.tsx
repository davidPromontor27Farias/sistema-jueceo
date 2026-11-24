"use client";

import { useState } from "react";
import { finalizarBaile, type Enfrentamiento } from "@/lib/adminApi";
import { Badge } from "@/components/admin/ui";

// Solo SUPER_ADMIN: cuando el bailarín termina antes de tiempo (cualquier
// vuelta, no solo la última), este botón habilita de inmediato el envío de
// calificación de los jueces sin esperar el tiempo nominal completo — ver
// bailesFinalizadosEn. Se muestra mientras la batalla está EN_CURSO y no se
// haya marcado ya.
export function BotonFinalizarBaile({
    enfrentamiento,
    onFinalizado,
}: {
    enfrentamiento: Enfrentamiento;
    onFinalizado: () => void;
}) {
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (enfrentamiento.bailesFinalizadosEn) {
        return <Badge tone="green">Rondas de baile finalizadas</Badge>;
    }

    const onFinalizar = async () => {
        setEnviando(true);
        setError(null);
        const resultado = await finalizarBaile(enfrentamiento.id);
        setEnviando(false);
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        onFinalizado();
    };

    return (
        <span className="flex items-center gap-2">
            <button
                type="button"
                onClick={onFinalizar}
                disabled={enviando}
                className="rounded-md border border-boss-red px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-boss-red transition-all duration-150 hover:bg-boss-red hover:text-white active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
            >
                {enviando ? "..." : "Finalizar rondas de baile"}
            </button>
            {error && <span className="text-xs font-medium text-red-400">{error}</span>}
        </span>
    );
}
