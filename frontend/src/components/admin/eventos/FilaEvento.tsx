
"use client";

import { useState } from "react";
import { updateEvento, type EstatusEvento, type Evento } from "@/lib/adminApi";
import { Badge, Button, Card, TabBar, TabButton, type BadgeTone } from "@/components/admin/ui";
import { ESTATUS_LABEL, SIGUIENTES_ESTATUS, PANEL_LABEL, type PanelEvento } from "./constants";
import { fechaInputValue } from "./helpers";
import { PanelCategorias } from "./PanelCategorias";
import { PanelContenido } from "./PanelContenido";
import { PanelPrecios } from "./PanelPrecios";
import { PanelAcademias } from "./PanelAcademias";
import { PanelWorkshops } from "./PanelWorkshops";
import { PanelPaquetes } from "./PanelPaquetes";






export function FilaEvento({
    evento,
    expandido,
    panelActivo,
    onSeleccionarPanel,
    onCambio,
}: {
    evento: Evento;
    expandido: boolean;
    panelActivo: PanelEvento;
    onSeleccionarPanel: (panel: PanelEvento) => void;
    onCambio: () => void;
}) {
    const [error, setError] = useState<string | null>(null);
    const [cambiando, setCambiando] = useState(false);

    const cambiarEstatus = async (estatus: EstatusEvento) => {
        setError(null);
        setCambiando(true);
        const resultado = await updateEvento(evento.id, { estatus });
        setCambiando(false);
        if (!resultado.ok) {
            setError(resultado.error);
            return;
        }
        onCambio();
    };

    const ESTATUS_TONE: Record<EstatusEvento, BadgeTone> = {
        ACTIVO: "green",
        BORRADOR: "amber",
        FINALIZADO: "blue",
        ARCHIVADO: "neutral",
    };

    return (
        <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="flex items-center gap-2 font-medium text-white">
                        {evento.nombre}
                        <Badge tone={ESTATUS_TONE[evento.estatus]}>{ESTATUS_LABEL[evento.estatus]}</Badge>
                    </p>
                    <p className="mt-1 text-sm text-boss-gray">
                        {evento.slug} · {fechaInputValue(evento.fechaInicio)} a {fechaInputValue(evento.fechaFin)}
                        {evento.ubicacion ? ` · ${evento.ubicacion}` : ""}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {SIGUIENTES_ESTATUS[evento.estatus].map((siguiente) => (
                        <Button key={siguiente} disabled={cambiando} onClick={() => cambiarEstatus(siguiente)}>
                            Pasar a {ESTATUS_LABEL[siguiente]}
                        </Button>
                    ))}
                </div>
            </div>

            <TabBar className="mt-4">
                {(["categorias", "paquetes", "workshops", "academias", "precios", "contenido"] as const).map((panel) => (
                    <TabButton
                        key={panel}
                        active={expandido && panelActivo === panel}
                        onClick={() => onSeleccionarPanel(panel)}
                    >
                        {PANEL_LABEL[panel]}
                    </TabButton>
                ))}
            </TabBar>

            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}

            {expandido && panelActivo === "categorias" && <PanelCategorias eventoId={evento.id} />}
            {expandido && panelActivo === "paquetes" && <PanelPaquetes eventoId={evento.id} />}
            {expandido && panelActivo === "workshops" && <PanelWorkshops eventoId={evento.id} />}
            {expandido && panelActivo === "academias" && <PanelAcademias />}
            {expandido && panelActivo === "precios" && <PanelPrecios evento={evento} onCambio={onCambio} />}
            {expandido && panelActivo === "contenido" && <PanelContenido evento={evento} onCambio={onCambio} />}
        </Card>
    );
}
