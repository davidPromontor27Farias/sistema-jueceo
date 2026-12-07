import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { stripe } from "../lib/stripe";
import { requireRole } from "../middleware/requireAuth";
import { origenesFrontendPermitidos } from "../lib/origenes";
import { sinIndefinidos } from "../lib/utils";
import { confirmarPagoYAsignarCompetidorId } from "./stripeWebhook";

// Mismo patrón que origenParaRedireccion en registrations.ts, pero esta ruta
// la llama el panel de admin (no el formulario público), así que no hay un
// origen de petición del propio comprador que preferir — siempre se usa el
// primer FRONTEND_URL configurado.
function origenRedireccion(): string {
    return origenesFrontendPermitidos()[0] ?? "";
}

export const anticiposRouter = Router();

// Panel de SUPER_ADMIN: quién debe cuotas de anticipo y en qué estatus va
// cada una — ver Registration.esAnticipo / CuotaAnticipo en schema.prisma.
anticiposRouter.get("/", requireRole("SUPER_ADMIN"), async (req, res) => {
    const eventoIdQuery = typeof req.query.eventoId === "string" ? req.query.eventoId : undefined;

    const eventoId = eventoIdQuery ?? (await prisma.evento.findFirst({ where: { estatus: "ACTIVO" } }))?.id;
    if (!eventoId) {
        return res.json({ anticipos: [] });
    }

    const registros = await prisma.registration.findMany({
        where: { esAnticipo: true, eventoId },
        include: {
            categoriaEvento: { select: { nombre: true } },
            cuotas: { orderBy: { numero: "asc" } },
        },
        orderBy: { createdAt: "asc" },
    });

    const anticipos = registros.map((r) => ({
        registrationId: r.id,
        nombres: r.nombres,
        apellidos: r.apellidos,
        correo: r.correo,
        telefono: r.telefono,
        competidorId: r.competidorId,
        categoriaNombre: r.categoriaEvento?.nombre ?? "",
        totalMXNCentavos: r.precioMXNCentavos,
        cuotas: r.cuotas.map((c) => ({
            numero: c.numero,
            montoMXNCentavos: c.montoMXNCentavos,
            estatus: c.estatus,
            pagadoEn: c.pagadoEn ? c.pagadoEn.toISOString() : null,
            metodoPago: c.metodoPago,
        })),
    }));

    return res.json({ anticipos });
});

const numeroParamSchema = z.coerce.number().int().min(1).max(3);

// Genera un nuevo link de pago (Checkout Session) para una cuota pendiente —
// para que el admin lo mande por WhatsApp/correo al competidor cuando toca
// pagar la cuota 2 o 3 (o si se perdió el link original de la cuota 1).
anticiposRouter.post("/:registrationId/cuotas/:numero/link", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { registrationId } = req.params;
    if (typeof registrationId !== "string") {
        return res.status(400).json({ error: "Falta registrationId" });
    }
    const numeroParsed = numeroParamSchema.safeParse(req.params.numero);
    if (!numeroParsed.success) {
        return res.status(400).json({ error: "Número de cuota inválido" });
    }
    const numero = numeroParsed.data;

    const registration = await prisma.registration.findUnique({
        where: { id: registrationId },
        include: { evento: { select: { nombre: true } } },
    });
    if (!registration) {
        return res.status(404).json({ error: "Registro no encontrado" });
    }

    const cuota = await prisma.cuotaAnticipo.findUnique({
        where: { registrationId_numero: { registrationId, numero } },
    });
    if (!cuota) {
        return res.status(404).json({ error: "Esa cuota no existe para este registro" });
    }
    if (cuota.estatus === "PAGADO") {
        return res.status(409).json({ error: "Esa cuota ya está pagada" });
    }

    try {
        const nombreEvento = registration.evento?.nombre ?? "evento";
        const origen = origenRedireccion();
        const session = await stripe.checkout.sessions.create({
            mode: "payment",
            customer_email: registration.correo,
            line_items: [
                {
                    price_data: {
                        currency: "mxn",
                        unit_amount: cuota.montoMXNCentavos,
                        product_data: {
                            name: `Cuota ${numero} de anticipo — ${nombreEvento}`,
                        },
                    },
                    quantity: 1,
                },
            ],
            metadata: { registrationId, cuotaNumero: String(numero) },
            success_url: `${origen}/registro/exito?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${origen}/registro/cancelado`,
        });

        await prisma.cuotaAnticipo.update({
            where: { id: cuota.id },
            data: { stripeSessionId: session.id },
        });

        return res.json({ checkoutUrl: session.url });
    } catch (error) {
        console.error(error);
        return res.status(502).json({ error: "No se pudo generar el link de pago, intenta de nuevo" });
    }
});

const marcarPagadaSchema = z.object({
    notas: z.string().trim().optional(),
});

// Marca una cuota como pagada a mano (ej. efectivo/transferencia fuera de
// Stripe) — no genera QR ni toca competidorId salvo que sea la cuota 1 y el
// registro siga PENDIENTE (mismo criterio que el webhook, ver stripeWebhook.ts).
anticiposRouter.patch("/:registrationId/cuotas/:numero", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { registrationId } = req.params;
    if (typeof registrationId !== "string") {
        return res.status(400).json({ error: "Falta registrationId" });
    }
    const numeroParsed = numeroParamSchema.safeParse(req.params.numero);
    if (!numeroParsed.success) {
        return res.status(400).json({ error: "Número de cuota inválido" });
    }
    const numero = numeroParsed.data;

    const parsed = marcarPagadaSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    const cuota = await prisma.cuotaAnticipo.findUnique({
        where: { registrationId_numero: { registrationId, numero } },
    });
    if (!cuota) {
        return res.status(404).json({ error: "Esa cuota no existe para este registro" });
    }
    if (cuota.estatus === "PAGADO") {
        return res.status(409).json({ error: "Esa cuota ya está pagada" });
    }

    const actualizada = await prisma.cuotaAnticipo.update({
        where: { id: cuota.id },
        data: sinIndefinidos({
            estatus: "PAGADO",
            pagadoEn: new Date(),
            metodoPago: "MANUAL",
            notas: parsed.data.notas,
        }),
    });

    // Si la cuota 1 se cobró fuera de Stripe (ej. efectivo) y el registro
    // todavía no tenía acceso otorgado, se otorga aquí — mismo criterio que
    // el webhook (ver stripeWebhook.ts) para que no quede una cuota 1 pagada
    // sin competidorId/QR asignado.
    if (numero === 1) {
        const registration = await prisma.registration.findUnique({
            where: { id: registrationId },
            include: { evento: { select: { id: true, slug: true } } },
        });
        if (registration && registration.estatusPago !== "PAGADO" && registration.evento) {
            await confirmarPagoYAsignarCompetidorId(
                registrationId,
                registration.evento.id,
                registration.evento.slug,
                registration.correo,
                null,
                registration.nombres,
                registration.apellidos,
            );
        }
    }

    return res.json({
        cuota: {
            numero: actualizada.numero,
            montoMXNCentavos: actualizada.montoMXNCentavos,
            estatus: actualizada.estatus,
            pagadoEn: actualizada.pagadoEn ? actualizada.pagadoEn.toISOString() : null,
            metodoPago: actualizada.metodoPago,
        },
    });
});
