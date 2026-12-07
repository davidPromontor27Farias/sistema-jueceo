import type { EstatusEvento, TipoParticipacion } from "@/lib/adminApi";

export const TIPO_PARTICIPACION_LABEL: Record<TipoParticipacion, string> = {
    COMPETIDOR: "Competidor",
    PUBLICO: "Público",
};

export const ESTATUS_LABEL: Record<EstatusEvento, string> = {
    BORRADOR: "Borrador",
    ACTIVO: "Activo",
    FINALIZADO: "Finalizado",
    ARCHIVADO: "Archivado",
};

// Transiciones que tiene sentido ofrecer desde cada estatus — siempre
// disparadas a mano por el SUPER_ADMIN, nunca automáticas por fecha (ver
// Eventos_Dinamicos.pdf: "las transiciones de estatus son siempre manuales").
export const SIGUIENTES_ESTATUS: Record<EstatusEvento, EstatusEvento[]> = {
    BORRADOR: ["ACTIVO", "ARCHIVADO"],
    ACTIVO: ["FINALIZADO"],
    FINALIZADO: ["ARCHIVADO", "ACTIVO"],
    ARCHIVADO: ["BORRADOR"],
};

export type PanelEvento =
    | "categorias"
    | "jueces"
    | "paquetes"
    | "workshops"
    | "escenarios"
    | "academias"
    | "precios"
    | "contenido";

export const PANEL_LABEL: Record<PanelEvento, string> = {
    categorias: "Categorías",
    jueces: "Jueces",
    paquetes: "Paquetes",
    workshops: "Workshops",
    escenarios: "Escenarios",
    academias: "Academias",
    precios: "Precios",
    contenido: "Textos",
};
