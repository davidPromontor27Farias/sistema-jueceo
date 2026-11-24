import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireRole } from "../middleware/requireAuth";

const crearAcademiaSchema = z.object({
    nombre: z.string().trim().min(1),
});

export const academiasRouter = Router();

// Lista global de academias/crews conocidas (no por evento, ver
// AcademiaConocida en schema.prisma) — público porque el formulario de
// /registro la consume sin sesión, igual que el catálogo del evento activo.
academiasRouter.get("/", async (_req, res) => {
    const academias = await prisma.academiaConocida.findMany({ orderBy: { nombre: "asc" } });
    return res.json({ academias });
});

academiasRouter.post("/", requireRole("SUPER_ADMIN"), async (req, res) => {
    const parsed = crearAcademiaSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    try {
        const academia = await prisma.academiaConocida.create({ data: parsed.data });
        return res.status(201).json({ academia });
    } catch (error: any) {
        if (error.code === "P2002") {
            return res.status(409).json({ error: "Ya existe una academia con ese nombre" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo crear la academia" });
    }
});

academiasRouter.delete("/:id", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { id } = req.params;
    if (typeof id !== "string") {
        return res.status(400).json({ error: "Falta id" });
    }

    try {
        await prisma.academiaConocida.delete({ where: { id } });
        return res.json({ ok: true });
    } catch (error: any) {
        if (error.code === "P2025") {
            return res.status(404).json({ error: "Academia no encontrada" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo eliminar la academia" });
    }
});
