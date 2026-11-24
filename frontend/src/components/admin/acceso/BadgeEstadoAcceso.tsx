import type { EstadoAcceso } from "@/config/catalog";
import { Badge, type BadgeTone } from "@/components/admin/ui";

const ESTADO_BADGE_TONE: Record<EstadoAcceso, BadgeTone> = {
    NO_USADO: "neutral",
    DENTRO: "green",
    FUERA_TEMPORAL: "amber",
    REINGRESO: "blue",
    BLOQUEADO: "red",
};

export function BadgeEstadoAcceso({ estado, label }: { estado: EstadoAcceso; label: string }) {
    return <Badge tone={ESTADO_BADGE_TONE[estado]}>{label}</Badge>;
}
