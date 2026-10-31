import express, { Router } from "express";
import Stripe from "stripe";
import { stripe } from "../lib/stripe";
import { prisma } from "../lib/prisma";
import { randomUUID } from "node:crypto";
import { PREFIJO_ID_COMPETIDOR } from "../config/catalog";

const MAX_INTENTOS_ID = 5;

// PENDIENTE: caso especial pedido por el cliente. Estas dos personas deben
// recibir siempre este número fijo, con el prefijo de la categoría en la que
// se inscriban (igual que cualquier otro competidor). Quitar si el cliente
// confirma que ya no aplica.
const COMPETIDOR_ID_FIJO_POR_NOMBRE: Record<string, string> = {
    "ethan ferrer": "008",
    "kileab ferrer": "007",
};

function normalizarNombreCompleto(nombres: string, apellidos: string): string {
    return `${nombres} ${apellidos}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");
}

// Asigna el ID fijo de competidor (ej. "THB-023") al confirmarse el pago.
// Si el correo ya tuvo un competidorId en un registro anterior (otro año), se
// reutiliza el mismo para que el ID se mantenga fijo entre ediciones.
async function confirmarPagoYAsignarCompetidorId(
    registrationId: string,
    correo: string,
    paymentIntentId: string | null,
    nombres: string,
    apellidos: string,
): Promise<void> {
    const idFijo = COMPETIDOR_ID_FIJO_POR_NOMBRE[normalizarNombreCompleto(nombres, apellidos)];
    if (idFijo) {
        await prisma.registration.update({
            where: { id: registrationId },
            data: {
                estatusPago: "PAGADO",
                stripePaymentIntentId: paymentIntentId,
                qrToken: randomUUID(),
                competidorId: `${PREFIJO_ID_COMPETIDOR}-${idFijo}`,
            },
        });
        return;
    }

    const registroPrevio = await prisma.registration.findFirst({
        where: { correo, competidorId: { not: null }, id: { not: registrationId } },
        select: { competidorId: true },
        orderBy: { createdAt: "asc" },
    });

    if (registroPrevio?.competidorId) {
        await prisma.registration.update({
            where: { id: registrationId },
            data: {
                estatusPago: "PAGADO",
                stripePaymentIntentId: paymentIntentId,
                qrToken: randomUUID(),
                competidorId: registroPrevio.competidorId,
            },
        });
        return;
    }

    for (let intento = 0; intento < MAX_INTENTOS_ID; intento++) {
        // MAX del número usado, no COUNT de filas: si algún registro con
        // competidorId se borró en el camino (ej. duplicados de prueba,
        // limpieza manual), COUNT queda por debajo del máximo real asignado
        // y el candidato siguiente ya existe — eso tronaba el webhook
        // (checkout.session.completed) tras 5 intentos seguidos chocando
        // contra números ya tomados, dejando el pago cobrado por Stripe
        // pero nunca marcado PAGADO ni con ticket generado.
        const existentes = await prisma.registration.findMany({
            where: { competidorId: { startsWith: `${PREFIJO_ID_COMPETIDOR}-` } },
            select: { competidorId: true },
        });
        const maxActual = existentes.reduce((max, r) => {
            const n = parseInt(r.competidorId!.slice(PREFIJO_ID_COMPETIDOR.length + 1), 10);
            return Number.isFinite(n) && n > max ? n : max;
        }, 0);
        const competidorId = `${PREFIJO_ID_COMPETIDOR}-${String(maxActual + 1 + intento).padStart(3, "0")}`;

        try {
            await prisma.registration.update({
                where: { id: registrationId },
                data: {
                    estatusPago: "PAGADO",
                    stripePaymentIntentId: paymentIntentId,
                    qrToken: randomUUID(),
                    competidorId,
                },
            });
            return;
        } catch (error: any) {
            // Otro webhook concurrente ya tomó ese competidorId; reintenta con el siguiente número.
            if (error.code === "P2002") continue;
            throw error;
        }
    }

    throw new Error(`No se pudo asignar competidorId tras ${MAX_INTENTOS_ID} intentos`);
}

export const stripeWebhookRouter = Router();

stripeWebhookRouter.post(
    "/",
    express.raw({type: "application/json"}),
    async (req, res) => {
        const signature = req.headers["stripe-signature"];
        if(!signature || !process.env.STRIPE_WEBHOOK_SECRET){
            return res.status(400).send("Falta firma o webhook secret");
        };


        let event: Stripe.Event;
        try{
            event = stripe.webhooks.constructEvent(
                req.body,
                signature,
                process.env.STRIPE_WEBHOOK_SECRET
            );
        }catch(error){
            console.error("Firma de webhook invalida:", error);
            return res.status(400).send("Firma invalida");
        };

        if(event.type === "checkout.session.completed"){
            const session = event.data.object as Stripe.Checkout.Session;
            const registrationId = session.metadata?.registrationId;
            if(!registrationId){
                console.error("Webhook sin registrationId en metadata");
                return res.status(400).send("Falta registrationId");
            };

            const registration = await prisma.registration.findUnique({
                where: {id: registrationId}
            });

            if(registration && registration.estatusPago !== "PAGADO"){
                const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
                await confirmarPagoYAsignarCompetidorId(
                    registrationId,
                    registration.correo,
                    paymentIntentId,
                    registration.nombres,
                    registration.apellidos,
                );
            }
        }

        return res.json({received: true});

    }

)
