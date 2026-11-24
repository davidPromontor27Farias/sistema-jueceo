import type { ResultadoPreseleccionItem } from "@/lib/adminApi";

// Roster de un escenario: quién tiene asignado presentarse ahí y cuánto
// avanzó su calificación — ya no hay tarima/turno compartido que controlar,
// cada juez califica desde su propio listado (ver admin/jueceo) a su ritmo.
export function RosterEscenario({
    escenarioNombre,
    participantes,
}: {
    escenarioNombre: string;
    participantes: ResultadoPreseleccionItem[];
}) {
    return (
        <div className="rounded-md border border-boss-border bg-boss-black/40 p-3.5">
            <p className="text-xs font-semibold uppercase tracking-widest text-boss-gray">{escenarioNombre}</p>
            <div className="mt-2.5 space-y-1.5">
                {participantes.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate text-white">
                            {p.nombreArtistico || `${p.nombres} ${p.apellidos}`}
                            {p.numeroDesempate > 0 && (
                                <span className="ml-2 rounded-full bg-yellow-500/15 px-2 py-0.5 text-[10px] normal-case text-yellow-400">
                                    Repechaje {p.numeroDesempate}
                                </span>
                            )}
                        </span>
                        <span className={`shrink-0 text-xs ${p.completo ? "text-boss-green" : "text-boss-gray"}`}>
                            {p.completo ? "✓ Calificado" : `${p.calificacionesRecibidas}/${p.calificacionesEsperadas} calificaciones`}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}
