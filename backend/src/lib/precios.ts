import type { Evento, PaqueteEvento, WorkshopEvento } from "../generated/prisma/client";

// Reemplaza calcularPrecioTotal (backend/src/config/catalog.ts, estático) —
// misma lógica, pero alimentada por el catálogo real del evento (Sub-fase B,
// "Eventos dinámicos") en vez de tablas fijas. Sigue siendo la fuente de
// verdad del precio: el backend siempre recalcula antes de crear la sesión
// de Stripe, nunca confía en el total que mande el cliente.
function precioWorkshopsSeleccionados(
    numerosSeleccionados: number[],
    catalogoWorkshops: WorkshopEvento[],
    precioBundle3MXNCentavos: number | null,
): number {
    const unicos = [...new Set(numerosSeleccionados)];
    if (unicos.length === 0) return 0;
    if (unicos.length >= 3 && precioBundle3MXNCentavos != null) {
        return precioBundle3MXNCentavos;
    }
    return unicos.reduce((suma, numero) => {
        const workshop = catalogoWorkshops.find((w) => w.numero === numero);
        return suma + (workshop?.precioIndividualMXNCentavos ?? 0);
    }, 0);
}

export interface CalculoPrecioTotalParams {
    evento: Evento;
    paquete: PaqueteEvento;
    // Catálogo de workshops del evento, ya filtrado por tipo (ver
    // WorkshopEvento.tipo: "BREAKING" | "OPEN_STYLE").
    workshopsBreakingCatalogo: WorkshopEvento[];
    workshopsOpenStyleCatalogo: WorkshopEvento[];
    workshopsSeleccionados: number[];
    workshopsOpenStyleSeleccionados: number[];
    agregarOpenStyle: boolean;
    preventaActiva: boolean;
}

export function calcularPrecioTotalEvento(params: CalculoPrecioTotalParams): number {
    const {
        evento,
        paquete,
        workshopsBreakingCatalogo,
        workshopsOpenStyleCatalogo,
        workshopsSeleccionados,
        workshopsOpenStyleSeleccionados,
        agregarOpenStyle,
        preventaActiva,
    } = params;

    let total: number;
    if (paquete.esSoloWorkshops) {
        total = precioWorkshopsSeleccionados(
            workshopsSeleccionados,
            workshopsBreakingCatalogo,
            evento.precioWorkshopBundle3MXNCentavos,
        );
    } else if (paquete.incluyeWorkshops) {
        total = paquete.precioMXNCentavos;
    } else {
        total =
            paquete.precioMXNCentavos +
            precioWorkshopsSeleccionados(workshopsSeleccionados, workshopsBreakingCatalogo, evento.precioWorkshopBundle3MXNCentavos) +
            precioWorkshopsSeleccionados(
                workshopsOpenStyleSeleccionados,
                workshopsOpenStyleCatalogo,
                evento.precioWorkshopBundle3MXNCentavos,
            );
    }

    if (agregarOpenStyle) {
        total += evento.precioOpenStyleAddonMXNCentavos ?? 0;
    }

    if (preventaActiva && paquete.elegiblePreventa) {
        const porcentaje = evento.preventaPorcentajeDescuento ?? 0;
        total = Math.round(total * (1 - porcentaje));
    }

    return total;
}

export function preventaVigentePorFecha(evento: Evento, ahora: Date = new Date()): boolean {
    if (!evento.preventaFechaInicio || !evento.preventaFechaFin) return false;
    return ahora >= evento.preventaFechaInicio && ahora <= evento.preventaFechaFin;
}

// Reparte el total en 3 cuotas cuya SUMA es exactamente el total (sin perder
// centavos por redondeo): las primeras 2 cuotas se redondean hacia arriba y
// la tercera absorbe el residuo — ver CuotaAnticipo / Registration.esAnticipo.
export function dividirEnCuotas(totalMXNCentavos: number): [number, number, number] {
    const cuota1 = Math.ceil(totalMXNCentavos / 3);
    const cuota2 = Math.ceil(totalMXNCentavos / 3);
    const cuota3 = totalMXNCentavos - cuota1 - cuota2;
    return [cuota1, cuota2, cuota3];
}
