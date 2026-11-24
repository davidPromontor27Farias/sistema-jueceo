import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireRole } from "../middleware/requireAuth";
import { sinIndefinidos } from "../lib/utils";

const ESTATUS_EVENTO = ["BORRADOR", "ACTIVO", "FINALIZADO", "ARCHIVADO"] as const;

const crearEventoSchema = z.object({
    nombre: z.string().trim().min(1),
    // Texto libre, usado como prefijo del competidorId (ej. "BOSSMAR27-001") —
    // ver backend/src/routes/stripeWebhook.ts.
    slug: z
        .string()
        .trim()
        .min(1)
        .regex(/^[A-Za-z0-9]+$/, "Solo letras y números, sin espacios ni guiones")
        .transform((s) => s.toUpperCase()),
    fechaInicio: z.coerce.date(),
    fechaFin: z.coerce.date(),
    ubicacion: z.string().trim().optional(),
});

const editarEventoSchema = z.object({
    nombre: z.string().trim().min(1).optional(),
    fechaInicio: z.coerce.date().optional(),
    fechaFin: z.coerce.date().optional(),
    ubicacion: z.string().trim().nullable().optional(),
    // Las transiciones de estatus son siempre manuales, disparadas por
    // SUPER_ADMIN — nunca automáticas por fecha (ver Eventos_Dinamicos.pdf).
    estatus: z.enum(ESTATUS_EVENTO).optional(),
    // Precios de bundle/addon y ventana de preventa de ESTE evento — ver
    // calcularPrecioTotalEvento (backend/src/lib/precios.ts), que ya los lee;
    // esto es lo único que faltaba para poder escribirlos desde el admin.
    precioWorkshopBundle3MXNCentavos: z.number().int().min(0).nullable().optional(),
    precioOpenStyleAddonMXNCentavos: z.number().int().min(0).nullable().optional(),
    preventaFechaInicio: z.coerce.date().nullable().optional(),
    preventaFechaFin: z.coerce.date().nullable().optional(),
    preventaCupoMaximo: z.number().int().min(0).nullable().optional(),
    preventaPorcentajeDescuento: z.number().min(0).max(1).nullable().optional(),
    // Contenido del panel de marca en /registro — ver Evento.heroTitulo en el
    // schema. Vacío/null = usa el texto e imagen por defecto del frontend.
    heroTitulo: z.string().trim().nullable().optional(),
    heroBullets: z.array(z.string().trim().min(1)).optional(),
    heroImagenUrl: z.string().trim().url().nullable().optional(),
});

export const eventosRouter = Router();

eventosRouter.get("/", requireRole("SUPER_ADMIN"), async (_req, res) => {
    const eventos = await prisma.evento.findMany({ orderBy: { createdAt: "desc" } });
    return res.json({ eventos });
});

// Público/staff: para que las pantallas en vivo y el registro resuelvan "el
// evento abierto" sin necesitar sesión ni slug en la URL — ver decisión de
// producto "un solo evento abierto a la vez".
eventosRouter.get("/activo", async (_req, res) => {
    const evento = await prisma.evento.findFirst({ where: { estatus: "ACTIVO" } });
    return res.json({ evento });
});

eventosRouter.post("/", requireRole("SUPER_ADMIN"), async (req, res) => {
    const parsed = crearEventoSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    try {
        const evento = await prisma.evento.create({ data: sinIndefinidos(parsed.data) });
        return res.status(201).json({ evento });
    } catch (error: any) {
        if (error.code === "P2002") {
            return res.status(409).json({ error: "Ya existe un evento con ese slug" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo crear el evento" });
    }
});

eventosRouter.patch("/:id", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { id } = req.params;
    if (typeof id !== "string") {
        return res.status(400).json({ error: "Falta id" });
    }
    const parsed = editarEventoSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    // Un solo evento ACTIVO a la vez: si ya hay otro, el admin tiene que
    // finalizarlo/archivarlo primero a propósito — nunca se finaliza solo al
    // activar uno nuevo, para no esconder un evento en curso por accidente.
    if (parsed.data.estatus === "ACTIVO") {
        const otroActivo = await prisma.evento.findFirst({ where: { estatus: "ACTIVO", id: { not: id } } });
        if (otroActivo) {
            return res.status(409).json({
                error: `Ya hay un evento activo ("${otroActivo.nombre}"). Finalízalo o archívalo antes de activar este.`,
            });
        }
    }

    try {
        const evento = await prisma.evento.update({
            where: { id },
            data: sinIndefinidos(parsed.data),
        });
        return res.json({ evento });
    } catch (error: any) {
        if (error.code === "P2025") {
            return res.status(404).json({ error: "Evento no encontrado" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo actualizar el evento" });
    }
});

const SEXO = ["MASCULINO", "FEMENINO"] as const;
const TIPO_PARTICIPACION = ["COMPETIDOR", "PUBLICO"] as const;

const crearCategoriaSchema = z.object({
    nombre: z.string().trim().min(1),
    comentario: z.string().trim().nullable().optional(),
    minEdad: z.number().int().nullable().optional(),
    maxEdad: z.number().int().nullable().optional(),
    sexoPermitido: z.array(z.enum(SEXO)).default([]),
    tipoParticipacion: z.enum(TIPO_PARTICIPACION).default("COMPETIDOR"),
    usaPreseleccion: z.boolean().default(true),
    esOpenStyle: z.boolean().default(false),
    orden: z.number().int().default(0),
});

const editarCategoriaSchema = crearCategoriaSchema.partial();

// Categorías de UN evento — catálogo configurable (reemplaza el enum fijo
// Categoria) + su estado en vivo de competencia (fusiona lo que antes era
// EstadoCategoria). Ver CategoriaEvento en schema.prisma.
eventosRouter.get("/:eventoId/categorias", requireRole("SUPER_ADMIN", "STAFF_JUECEO"), async (req, res) => {
    const { eventoId } = req.params;
    if (typeof eventoId !== "string") {
        return res.status(400).json({ error: "Falta eventoId" });
    }
    const categorias = await prisma.categoriaEvento.findMany({ where: { eventoId }, orderBy: { orden: "asc" } });
    return res.json({ categorias });
});

eventosRouter.post("/:eventoId/categorias", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { eventoId } = req.params;
    if (typeof eventoId !== "string") {
        return res.status(400).json({ error: "Falta eventoId" });
    }
    const evento = await prisma.evento.findUnique({ where: { id: eventoId } });
    if (!evento) {
        return res.status(404).json({ error: "Evento no encontrado" });
    }

    const parsed = crearCategoriaSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    try {
        const categoria = await prisma.categoriaEvento.create({ data: { ...sinIndefinidos(parsed.data), eventoId } });
        return res.status(201).json({ categoria });
    } catch (error: any) {
        if (error.code === "P2002") {
            return res.status(409).json({ error: "Ya existe una categoría con ese nombre en este evento" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo crear la categoría" });
    }
});

eventosRouter.patch("/:eventoId/categorias/:categoriaId", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { categoriaId } = req.params;
    if (typeof categoriaId !== "string") {
        return res.status(400).json({ error: "Falta categoriaId" });
    }
    const parsed = editarCategoriaSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    try {
        const categoria = await prisma.categoriaEvento.update({
            where: { id: categoriaId },
            data: sinIndefinidos(parsed.data),
        });
        return res.json({ categoria });
    } catch (error: any) {
        if (error.code === "P2025") {
            return res.status(404).json({ error: "Categoría no encontrada" });
        }
        if (error.code === "P2002") {
            return res.status(409).json({ error: "Ya existe una categoría con ese nombre en este evento" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo actualizar la categoría" });
    }
});

const crearPaqueteSchema = z.object({
    nombre: z.string().trim().min(1),
    descripcion: z.string().trim().default(""),
    tipoParticipacion: z.enum(TIPO_PARTICIPACION),
    precioMXNCentavos: z.number().int().min(0),
    incluyeWorkshops: z.boolean().default(false),
    esSoloWorkshops: z.boolean().default(false),
    elegiblePreventa: z.boolean().default(false),
    orden: z.number().int().default(0),
    activo: z.boolean().default(true),
});

const editarPaqueteSchema = crearPaqueteSchema.partial();

// Paquetes (ej. "The Boss Entry", "Entrada General") de UN evento —
// reemplaza las tablas fijas de precios en catalog.ts. Ver PaqueteEvento en
// schema.prisma.
eventosRouter.get("/:eventoId/paquetes", requireRole("SUPER_ADMIN", "STAFF_JUECEO"), async (req, res) => {
    const { eventoId } = req.params;
    if (typeof eventoId !== "string") {
        return res.status(400).json({ error: "Falta eventoId" });
    }
    const paquetes = await prisma.paqueteEvento.findMany({ where: { eventoId }, orderBy: { orden: "asc" } });
    return res.json({ paquetes });
});

eventosRouter.post("/:eventoId/paquetes", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { eventoId } = req.params;
    if (typeof eventoId !== "string") {
        return res.status(400).json({ error: "Falta eventoId" });
    }
    const evento = await prisma.evento.findUnique({ where: { id: eventoId } });
    if (!evento) {
        return res.status(404).json({ error: "Evento no encontrado" });
    }

    const parsed = crearPaqueteSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    try {
        const paquete = await prisma.paqueteEvento.create({ data: { ...parsed.data, eventoId } });
        return res.status(201).json({ paquete });
    } catch (error: any) {
        if (error.code === "P2002") {
            return res.status(409).json({ error: "Ya existe un paquete con ese nombre en este evento" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo crear el paquete" });
    }
});

eventosRouter.patch("/:eventoId/paquetes/:paqueteId", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { paqueteId } = req.params;
    if (typeof paqueteId !== "string") {
        return res.status(400).json({ error: "Falta paqueteId" });
    }
    const parsed = editarPaqueteSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    try {
        const paquete = await prisma.paqueteEvento.update({
            where: { id: paqueteId },
            data: sinIndefinidos(parsed.data),
        });
        return res.json({ paquete });
    } catch (error: any) {
        if (error.code === "P2025") {
            return res.status(404).json({ error: "Paquete no encontrado" });
        }
        if (error.code === "P2002") {
            return res.status(409).json({ error: "Ya existe un paquete con ese nombre en este evento" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo actualizar el paquete" });
    }
});

const TIPO_WORKSHOP = ["BREAKING", "OPEN_STYLE"] as const;

const crearWorkshopSchema = z.object({
    tipo: z.enum(TIPO_WORKSHOP),
    numero: z.number().int().min(1).max(3),
    nombre: z.string().trim().min(1),
    instructor: z.string().trim().min(1),
    precioIndividualMXNCentavos: z.number().int().min(0),
    orden: z.number().int().default(0),
});

const editarWorkshopSchema = crearWorkshopSchema.partial();

// Workshops (ej. "Powermoves — Bboy Lil G") de UN evento, agrupados por
// `tipo` (BREAKING/OPEN_STYLE). Ver WorkshopEvento en schema.prisma.
eventosRouter.get("/:eventoId/workshops", requireRole("SUPER_ADMIN", "STAFF_JUECEO"), async (req, res) => {
    const { eventoId } = req.params;
    if (typeof eventoId !== "string") {
        return res.status(400).json({ error: "Falta eventoId" });
    }
    const workshops = await prisma.workshopEvento.findMany({ where: { eventoId }, orderBy: [{ tipo: "asc" }, { orden: "asc" }] });
    return res.json({ workshops });
});

eventosRouter.post("/:eventoId/workshops", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { eventoId } = req.params;
    if (typeof eventoId !== "string") {
        return res.status(400).json({ error: "Falta eventoId" });
    }
    const evento = await prisma.evento.findUnique({ where: { id: eventoId } });
    if (!evento) {
        return res.status(404).json({ error: "Evento no encontrado" });
    }

    const parsed = crearWorkshopSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    try {
        const workshop = await prisma.workshopEvento.create({ data: { ...parsed.data, eventoId } });
        return res.status(201).json({ workshop });
    } catch (error: any) {
        if (error.code === "P2002") {
            return res.status(409).json({ error: "Ya existe un workshop con ese tipo y número en este evento" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo crear el workshop" });
    }
});

eventosRouter.patch("/:eventoId/workshops/:workshopId", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { workshopId } = req.params;
    if (typeof workshopId !== "string") {
        return res.status(400).json({ error: "Falta workshopId" });
    }
    const parsed = editarWorkshopSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    try {
        const workshop = await prisma.workshopEvento.update({
            where: { id: workshopId },
            data: sinIndefinidos(parsed.data),
        });
        return res.json({ workshop });
    } catch (error: any) {
        if (error.code === "P2025") {
            return res.status(404).json({ error: "Workshop no encontrado" });
        }
        if (error.code === "P2002") {
            return res.status(409).json({ error: "Ya existe un workshop con ese tipo y número en este evento" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo actualizar el workshop" });
    }
});

eventosRouter.delete("/:eventoId/workshops/:workshopId", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { workshopId } = req.params;
    if (typeof workshopId !== "string") {
        return res.status(400).json({ error: "Falta workshopId" });
    }
    try {
        await prisma.workshopEvento.delete({ where: { id: workshopId } });
        return res.json({ ok: true });
    } catch (error: any) {
        if (error.code === "P2025") {
            return res.status(404).json({ error: "Workshop no encontrado" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo eliminar el workshop" });
    }
});

// Público: todo lo que necesita el formulario de /registro para el evento
// ABIERTO ahora mismo — categorías, paquetes, workshops y reglas de
// preventa. Reemplaza los imports estáticos de catalog.ts en el frontend
// (Sub-fase B, "Eventos dinámicos"): crear/activar un evento nuevo con
// precios distintos se refleja aquí sin tocar código.
eventosRouter.get("/activo/catalogo", async (_req, res) => {
    const evento = await prisma.evento.findFirst({ where: { estatus: "ACTIVO" } });
    if (!evento) {
        return res.json({ evento: null, categorias: [], paquetes: [], workshops: [] });
    }

    const [categorias, paquetes, workshops] = await Promise.all([
        prisma.categoriaEvento.findMany({ where: { eventoId: evento.id }, orderBy: { orden: "asc" } }),
        prisma.paqueteEvento.findMany({ where: { eventoId: evento.id, activo: true }, orderBy: { orden: "asc" } }),
        prisma.workshopEvento.findMany({ where: { eventoId: evento.id }, orderBy: [{ tipo: "asc" }, { orden: "asc" }] }),
    ]);

    return res.json({ evento, categorias, paquetes, workshops });
});
