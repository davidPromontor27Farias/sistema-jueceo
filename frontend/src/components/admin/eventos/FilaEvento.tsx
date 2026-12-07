
"use client";

import { useEffect, useState } from "react";
import { getCompletitudEvento, updateEvento, type CompletitudEvento, type EstatusEvento, type Evento } from "@/lib/adminApi";
import { Alert, Badge, Button, Card, TabBar, TabButton, type BadgeTone } from "@/components/admin/ui";
import { ESTATUS_LABEL, SIGUIENTES_ESTATUS, PANEL_LABEL, type PanelEvento } from "./constants";
import { fechaInputValue } from "./helpers";
import { PanelCategorias } from "./PanelCategorias";
import { PanelContenido } from "./PanelContenido";
import { PanelPrecios } from "./PanelPrecios";
import { PanelAcademias } from "./PanelAcademias";
import { PanelWorkshops } from "./PanelWorkshops";
import { PanelEscenarios } from "./PanelEscenarios";
import { PanelPaquetes } from "./PanelPaquetes";
import { PanelJuecesPorCategoria } from "./PanelJuecesPorCategoria";
import { FormularioNuevoEvento } from "./FormularioNuevoEvento";

// Lo que hace falta configurar antes de poder activar un evento — el
// backend es la fuente de verdad real (ver PATCH /api/eventos/:id), esto
// solo es para mostrar el checklist de antemano, sin que el admin tenga que
// intentar activar a ciegas para descubrir qué falta.
const CHECKLIST_ACTIVACION: { key: keyof CompletitudEvento; label: string }[] = [
    { key: "categorias", label: "Categorías" },
    { key: "paquetes", label: "Paquetes" },
    { key: "escenarios", label: "Escenarios" },
];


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
    const [duplicando, setDuplicando] = useState(false);
    const [completitud, setCompletitud] = useState<CompletitudEvento | null>(null);

    // Se recarga cada vez que la fila se expande/colapsa (momento natural en
    // que el admin termina de tocar categorías/paquetes/escenarios) — no hay
    // una señal más fina sin complicar el polling entre paneles hermanos.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        getCompletitudEvento(evento.id).then((resultado) => {
            if (resultado.ok) setCompletitud(resultado.data);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [evento.id, expandido]);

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

    const puedeActivar = SIGUIENTES_ESTATUS[evento.estatus].includes("ACTIVO");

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
                        {evento.esPrueba && <Badge tone="neutral">PRUEBA</Badge>}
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
                    <Button onClick={() => setDuplicando((v) => !v)}>Duplicar</Button>
                </div>
            </div>

            {puedeActivar && completitud && (
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                    {CHECKLIST_ACTIVACION.map(({ key, label }) => {
                        const ok = completitud[key] > 0;
                        return (
                            <span
                                key={key}
                                className={`flex items-center gap-1 font-medium ${ok ? "text-emerald-400" : "text-red-400"}`}
                            >
                                {ok ? "✓" : "✗"} {label}
                            </span>
                        );
                    })}
                </div>
            )}

            {duplicando && (
                <div className="mt-4">
                    <FormularioNuevoEvento
                        modo="duplicar"
                        eventoOrigenId={evento.id}
                        onCreado={() => {
                            setDuplicando(false);
                            onCambio();
                        }}
                    />
                </div>
            )}

            <TabBar className="mt-4">
                {(["categorias", "jueces", "paquetes", "workshops", "escenarios", "academias", "precios", "contenido"] as const).map(
                    (panel) => (
                        <TabButton
                            key={panel}
                            active={expandido && panelActivo === panel}
                            onClick={() => onSeleccionarPanel(panel)}
                        >
                            {PANEL_LABEL[panel]}
                        </TabButton>
                    ),
                )}
            </TabBar>

            {error && <div className="mt-2"><Alert>{error}</Alert></div>}

            {expandido && panelActivo === "categorias" && <PanelCategorias eventoId={evento.id} />}
            {expandido && panelActivo === "jueces" && <PanelJuecesPorCategoria eventoId={evento.id} />}
            {expandido && panelActivo === "paquetes" && <PanelPaquetes eventoId={evento.id} />}
            {expandido && panelActivo === "workshops" && <PanelWorkshops eventoId={evento.id} />}
            {expandido && panelActivo === "escenarios" && <PanelEscenarios eventoId={evento.id} />}
            {expandido && panelActivo === "academias" && <PanelAcademias />}
            {expandido && panelActivo === "precios" && <PanelPrecios evento={evento} onCambio={onCambio} />}
            {expandido && panelActivo === "contenido" && <PanelContenido evento={evento} onCambio={onCambio} />}
        </Card>
    );
}
