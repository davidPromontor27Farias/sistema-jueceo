"use client";

import type { Evento } from "@/lib/adminApi";
import { Badge, type BadgeTone } from "@/components/admin/ui";
import { ESTATUS_LABEL } from "@/components/admin/eventos/constants";
import { fechaInputValue } from "@/components/admin/eventos/helpers";

// Mismo mapeo de tono que FilaEvento.tsx (admin/eventos) — se duplica aquí en
// vez de importarlo porque no está exportado desde ahí; mantenerlo igual es
// lo que importa para que el badge de estatus se vea consistente en toda la
// sección de admin.
const ESTATUS_TONE: Record<Evento["estatus"], BadgeTone> = {
    ACTIVO: "green",
    BORRADOR: "amber",
    FINALIZADO: "blue",
    ARCHIVADO: "neutral",
};

// Banner discreto para dejar claro, en pantallas que operan sobre "el evento
// activo" (escenarios, usuarios, competencia), CUÁL evento se está viendo o
// editando. Sin esto es fácil crear un escenario o juez en el evento
// equivocado si alguien activó otro evento en otra pestaña.
export function EventoActivoBanner({ evento }: { evento: Evento }) {
    return (
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-md border border-boss-border bg-boss-panel/60 px-3.5 py-2 text-sm text-boss-gray">
            <span>Viendo evento:</span>
            <span className="font-medium text-white">{evento.nombre}</span>
            <Badge tone={ESTATUS_TONE[evento.estatus]}>{ESTATUS_LABEL[evento.estatus]}</Badge>
            <span className="text-xs text-boss-gray">
                {fechaInputValue(evento.fechaInicio)} a {fechaInputValue(evento.fechaFin)}
            </span>
        </div>
    );
}
