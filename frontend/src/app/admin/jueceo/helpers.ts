import type { CompetidorResumen, ParticipantePreseleccion } from "@/lib/adminApi";

export function nombreParticipante(p: ParticipantePreseleccion): string {
    return p.nombreArtistico || `${p.nombres} ${p.apellidos}`;
}

export function nombreCompetidor(c: CompetidorResumen): string {
    if (!c) return "";
    return c.nombreArtistico || `${c.nombres} ${c.apellidos}`;
}
