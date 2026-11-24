"use client";

import { useState } from "react";
import { pausarEnfrentamiento, reanudarEnfrentamiento, type Enfrentamiento } from "@/lib/adminApi";
import { Button } from "@/components/admin/ui";

// Solo SUPER_ADMIN: pausa técnica (ej. falla de sonido) — congela el
// cronómetro en vivo de /pantalla y del panel de Competencia
// (useSecuenciaBatalla) sin perder en qué punto iba la batalla. Disponible en
// cualquier fase mientras esté EN_CURSO, no solo durante un turno (a
// diferencia de "Cortar turno", que solo aplica mientras alguien está
// presentando). Ver pausadoEn/pausaAcumuladaMs en schema.prisma.
export function BotonPausa({ enfrentamiento, onCambio }: { enfrentamiento: Enfrentamiento; onCambio: () => void }) {
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const pausado = !!enfrentamiento.pausadoEn;

    const onClick = async () => {
        setEnviando(true);
        setError(null);
        const resultado = pausado
            ? await reanudarEnfrentamiento(enfrentamiento.id)
            : await pausarEnfrentamiento(enfrentamiento.id);
        setEnviando(false);
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        onCambio();
    };

    return (
        <span className="flex items-center gap-2">
            <Button variant={pausado ? "primary" : "danger"} onClick={onClick} disabled={enviando} className="py-1.5">
                {enviando ? "..." : pausado ? "Reanudar" : "Pausar"}
            </Button>
            {error && <span className="text-xs font-medium text-red-400">{error}</span>}
        </span>
    );
}
