import express, { Router } from "express";
import Stripe from "stripe";
import { stripe } from "../lib/stripe";
import { prisma } from "../lib/prisma";
import { randomUUID } from "node:crypto";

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

// Asigna el ID fijo de competidor (ej. "THB-023") al confirmarse el pago. El
// prefijo es el slug del Evento de este registro — cada edición numera desde
// 1, ya no es una secuencia global continua (decisión de producto, ver
// Eventos_Dinamicos (1).pdf). Si el correo ya tuvo un competidorId en OTRO
// registro de ESTE MISMO evento (ej. se le canceló y se volvió a registrar),
// se reutiliza para que no le queden dos folios distintos en la misma edición.
export async function confirmarPagoYAsignarCompetidorId(
    registrationId: string,
    eventoId: string,
    prefijo: string,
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
                competidorId: `${prefijo}-${idFijo}`,
            },
        });
        return;
    }

    const registroPrevio = await prisma.registration.findFirst({
        where: { correo, eventoId, competidorId: { not: null }, id: { not: registrationId } },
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
        // MAX del número usado (dentro de este evento), no COUNT de filas: si
        // algún registro con competidorId se borró en el camino (ej.
        // duplicados de prueba, limpieza manual), COUNT queda por debajo del
        // máximo real asignado y el candidato siguiente ya existe — eso
        // tronaba el webhook (checkout.session.completed) tras 5 intentos
        // seguidos chocando contra números ya tomados, dejando el pago
        // cobrado por Stripe pero nunca marcado PAGADO ni con ticket generado.
        const existentes = await prisma.registration.findMany({
            where: { eventoId, competidorId: { startsWith: `${prefijo}-` } },
            select: { competidorId: true },
        });
        const maxActual = existentes.reduce((max, r) => {
            const n = parseInt(r.competidorId!.slice(prefijo.length + 1), 10);
            return Number.isFinite(n) && n > max ? n : max;
        }, 0);
        const competidorId = `${prefijo}-${String(maxActual + 1 + intento).padStart(3, "0")}`;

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

            const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
            const cuotaNumero = session.metadata?.cuotaNumero;

            // Pago de una cuota de anticipo (cuota 2/3, o la cuota 1 generada
            // desde /api/anticipos en vez del Checkout original) — no toca el
            // flujo normal de abajo. Ver backend/src/routes/anticipos.ts.
            if (cuotaNumero) {
                let cuota = await prisma.cuotaAnticipo.findUnique({ where: { stripeSessionId: session.id } });
                if (!cuota) {
                    cuota = await prisma.cuotaAnticipo.findUnique({
                        where: { registrationId_numero: { registrationId, numero: Number(cuotaNumero) } },
                    });
                }

                if (cuota && cuota.estatus !== "PAGADO") {
                    await prisma.cuotaAnticipo.update({
                        where: { id: cuota.id },
                        data: {
                            estatus: "PAGADO",
                            pagadoEn: new Date(),
                            metodoPago: "STRIPE",
                            stripePaymentIntentId: paymentIntentId,
                        },
                    });
                }

                // La cuota 1 otorga acceso/QR/competidorId, igual que el flujo
                // normal — las cuotas 2 y 3 ya no tocan Registration.
                if (cuotaNumero === "1") {
                    const registration = await prisma.registration.findUnique({
                        where: { id: registrationId },
                    });

                    if (registration && registration.estatusPago !== "PAGADO") {
                        if (!registration.eventoId) {
                            console.error(`Registration ${registrationId} sin eventoId — no se puede asignar competidorId`);
                            return res.status(500).send("Registro sin evento asignado");
                        }
                        const evento = await prisma.evento.findUnique({ where: { id: registration.eventoId } });
                        if (!evento) {
                            console.error(`Registration ${registrationId} apunta a un evento inexistente (${registration.eventoId})`);
                            return res.status(500).send("Evento no encontrado");
                        }
                        await confirmarPagoYAsignarCompetidorId(
                            registrationId,
                            registration.eventoId,
                            evento.slug,
                            registration.correo,
                            paymentIntentId,
                            registration.nombres,
                            registration.apellidos,
                        );
                    }
                }

                return res.json({received: true});
            }

            const registration = await prisma.registration.findUnique({
                where: {id: registrationId}
            });

            if(registration && registration.estatusPago !== "PAGADO"){
                if (!registration.eventoId) {
                    console.error(`Registration ${registrationId} sin eventoId — no se puede asignar competidorId`);
                    return res.status(500).send("Registro sin evento asignado");
                }
                const evento = await prisma.evento.findUnique({ where: { id: registration.eventoId } });
                if (!evento) {
                    console.error(`Registration ${registrationId} apunta a un evento inexistente (${registration.eventoId})`);
                    return res.status(500).send("Evento no encontrado");
                }
                await confirmarPagoYAsignarCompetidorId(
                    registrationId,
                    registration.eventoId,
                    evento.slug,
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
