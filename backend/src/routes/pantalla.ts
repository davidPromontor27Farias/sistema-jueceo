import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireRole } from "../middleware/requireAuth";
import { sinIndefinidos } from "../lib/utils";
import { resolverEventoActivo } from "../lib/modoEvento";

const VISTAS = ["APAGADA", "BRACKETS", "RESULTADOS", "ENFRENTAMIENTOS", "GANADORES"] as const;

const patchPantallaSchema = z.object({
    vista: z.enum(VISTAS),
    categoriaEnfocadaId: z.string().uuid().nullable().optional(),
});

export const pantallaRouter = Router();

// Público: la pantalla del venue hace poll de esto sin autenticarse. Sigue
// siendo una fila única global (id: 1) durante la migración (Sub-fase A) —
// consistente con "un solo evento abierto a la vez" — pero ya queda marcada
// con a qué evento corresponde, para la limpieza final (Sub-fase A.5).
pantallaRouter.get("/", async (_req, res) => {
    const eventoActivo = await resolverEventoActivo();
    const estado = await prisma.pantallaEstado.upsert({
        where: { id: 1 },
        create: { id: 1, eventoId: eventoActivo?.id ?? null },
        update: { eventoId: eventoActivo?.id ?? null },
    });
    return res.json({ estado });
});

pantallaRouter.patch("/", requireRole("SUPER_ADMIN"), async (req, res) => {
    const parsed = patchPantallaSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    const eventoActivo = await resolverEventoActivo();
    const datos = sinIndefinidos(parsed.data);
    const estado = await prisma.pantallaEstado.upsert({
        where: { id: 1 },
        create: { id: 1, eventoId: eventoActivo?.id ?? null, ...datos },
        update: { eventoId: eventoActivo?.id ?? null, ...datos },
    });

    return res.json({ estado });
});
