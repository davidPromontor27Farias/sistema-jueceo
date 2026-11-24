import type { CompetidorResumen } from "@/lib/adminApi";

export function nombreOMostrar(competidor: CompetidorResumen): string {
    if (!competidor) return "— sin asignar —";
    return competidor.nombreArtistico || `${competidor.nombres} ${competidor.apellidos}`;
}
