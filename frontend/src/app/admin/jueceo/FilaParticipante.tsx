import type { ParticipantePreseleccion } from "@/lib/adminApi";
import { Badge, Button } from "@/components/admin/ui";
import { nombreParticipante } from "./helpers";

export function FilaParticipante({
    numero,
    participante,
    dosRondas,
    onCalificar,
}: {
    numero: number;
    participante: ParticipantePreseleccion;
    dosRondas: boolean;
    onCalificar: () => void;
}) {
    return (
        <div className="flex items-center gap-3 rounded-md border border-boss-border bg-boss-black/40 px-3 py-2.5 transition-colors">
            <span className="w-6 shrink-0 text-center font-display text-sm text-boss-gray">{numero}</span>
            <span className="flex-1 truncate text-sm text-white">{nombreParticipante(participante)}</span>
            {participante.yaCalifique ? (
                <Badge tone="green">✓ Calificado{dosRondas ? ` (ronda ${participante.rondaVigente})` : ""}</Badge>
            ) : (
                <Button variant="primary" onClick={onCalificar} className="shrink-0">
                    Calificar
                </Button>
            )}
        </div>
    );
}
