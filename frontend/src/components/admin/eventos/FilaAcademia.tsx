"use client";

import { useState } from "react";
import { deleteAcademia, type AcademiaConocida } from "@/lib/adminApi";

export function FilaAcademia({ academia, onEliminada }: { academia: AcademiaConocida; onEliminada: () => void }) {
    const [error, setError] = useState<string | null>(null);
    const [eliminando, setEliminando] = useState(false);

    const eliminar = async () => {
        setError(null);
        setEliminando(true);
        const resultado = await deleteAcademia(academia.id);
        setEliminando(false);
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        onEliminada();
    };

    return (
        <div className="flex items-center gap-2 rounded-full border border-boss-border bg-boss-panel/60 px-3 py-1.5 text-sm text-white">
            {academia.nombre}
            <button
                type="button"
                onClick={eliminar}
                disabled={eliminando}
                title="Quitar academia"
                className="text-boss-gray transition-colors hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
                ✕
            </button>
            {error && <span className="text-xs font-medium text-red-400">{error}</span>}
        </div>
    );
}