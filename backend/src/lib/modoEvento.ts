import { prisma } from "./prisma";

// Resuelve el Evento que debe operar el sistema en este momento para
// endpoints públicos/staff que no reciben un eventoId explícito (pantalla,
// control de accesos, vista de registros, workshops): el único Evento con
// estatus ACTIVO — ver decisión de producto "un solo evento abierto a la
// vez" en Eventos_Dinamicos (1).pdf. Si no hay ninguno ACTIVO (ej. entre
// ediciones), devuelve null y cada ruta decide cómo responder.
export async function resolverEventoActivo() {
    return prisma.evento.findFirst({ where: { estatus: "ACTIVO" } });
}
