import { Router } from "express";
import { registrationSchema, calcularEdad } from "../types/registration";
import { CATEGORIAS_LABEL, codigoDescuentoValido, aplicarCodigoDescuento } from "../config/catalog";
import { calcularPrecioTotalEvento, preventaVigentePorFecha } from "../lib/precios";
import { prisma } from "../lib/prisma";
import { stripe } from "../lib/stripe";
import { generarQrDataUrl } from "../lib/qr";
import { registrationCreateLimiter, registrationStatusLimiter } from "../lib/rateLimit";
import { origenesFrontendPermitidos } from "../lib/origenes";
import { resolverEventoActivo } from "../lib/modoEvento";

// FRONTEND_URL puede traer varios orígenes separados por coma (ver lib/origenes.ts).
// Para armar success_url/cancel_url se usa el origen real desde el que llegó la
// petición (así, si alguien se registra desde el celular por la IP de la red
// local, Stripe lo regresa a esa misma IP y no a localhost). Si el origen de la
// petición no está en la lista permitida, se usa el primero como respaldo.
function origenParaRedireccion(origenSolicitud: string | undefined): string {
    const permitidos = origenesFrontendPermitidos();
    if (origenSolicitud && permitidos.includes(origenSolicitud)) {
        return origenSolicitud;
    }
    return permitidos[0] ?? "";
}

// La preventa Fundadores está vigente si estamos dentro de la ventana de fechas
// del evento (ver Evento.preventaFechaInicio/Fin, Sub-fase B) Y aún quedan
// lugares entre los primeros preventaCupoMaximo (contando todo registro con
// pago confirmado de ESE evento, sin importar el paquete).
async function calcularPreventaEstado(
    eventoId: string | null,
): Promise<{ activa: boolean; lugaresRestantes: number }> {
    if (!eventoId) return { activa: false, lugaresRestantes: 0 };
    const evento = await prisma.evento.findUnique({ where: { id: eventoId } });
    if (!evento || !preventaVigentePorFecha(evento) || evento.preventaCupoMaximo == null) {
        return { activa: false, lugaresRestantes: 0 };
    }

    const inscritosPreventa = await prisma.registration.count({
        where: { eventoId, estatusPago: "PAGADO" },
    });

    const lugaresRestantes = Math.max(evento.preventaCupoMaximo - inscritosPreventa, 0);
    return { activa: lugaresRestantes > 0, lugaresRestantes };
}

async function calcularPreventaActiva(eventoId: string | null): Promise<boolean> {
    return (await calcularPreventaEstado(eventoId)).activa;
}

export const registrationsRouter = Router();

// Estado público de la preventa Fundadores, para que el formulario le avise al
// usuario en tiempo real si quedan lugares entre los primeros N antes de pagar.
registrationsRouter.get("/preventa-estado", registrationStatusLimiter, async (_req, res) => {
    const eventoActivo = await resolverEventoActivo();
    const estado = await calcularPreventaEstado(eventoActivo?.id ?? null);
    return res.json(estado);
});

registrationsRouter.get("/by-session/:sessionId", registrationStatusLimiter, async (req, res) => {
    const { sessionId } = req.params;
    if (typeof sessionId !== "string") {
        return res.status(400).json({ error: "Falta sessionId" });
    }

    const registration = await prisma.registration.findUnique({
        where: { stripeSessionId: sessionId },
        select: {
            nombres: true,
            apellidos: true,
            nombreArtistico: true,
            tipoBoleto: true,
            categoria: true,
            categoriaEvento: { select: { nombre: true } },
            competidorId: true,
            estatusPago: true,
            qrToken: true,
            fotoUrl: true,
            evento: { select: { nombre: true, fechaInicio: true, fechaFin: true, ubicacion: true } },
        },
    });

    if (!registration) {
        return res.status(404).json({ error: "Registro no encontrado" });
    }

    if (registration.estatusPago !== "PAGADO" || !registration.qrToken) {
        return res.json({ estatusPago: registration.estatusPago });
    }

    const qrDataUrl = await generarQrDataUrl(registration.qrToken);
    const categoriaLabel =
        registration.categoriaEvento?.nombre ?? (registration.categoria ? CATEGORIAS_LABEL[registration.categoria] : null);

    return res.json({
        estatusPago: registration.estatusPago,
        nombres: registration.nombres,
        apellidos: registration.apellidos,
        nombreArtistico: registration.nombreArtistico,
        tipoBoleto: registration.tipoBoleto,
        categoriaLabel,
        fotoUrl: registration.fotoUrl,
        competidorId: registration.competidorId,
        qrDataUrl,
        evento: registration.evento,
    });
});

registrationsRouter.post("/", registrationCreateLimiter, async (req, res) => {
    const parsed = registrationSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }
    const data = parsed.data;

    const codigoDescuento = data.codigoDescuento?.trim() || undefined;
    if (codigoDescuento && !codigoDescuentoValido(codigoDescuento)) {
        return res.status(400).json({ error: "Código de descuento inválido" });
    }

    const eventoActivo = await resolverEventoActivo();
    if (!eventoActivo) {
        return res.status(409).json({ error: "No hay ningún evento abierto para registrarse en este momento" });
    }

    const [categoriaEvento, paqueteEvento] = await Promise.all([
        prisma.categoriaEvento.findFirst({ where: { id: data.categoriaId, eventoId: eventoActivo.id } }),
        prisma.paqueteEvento.findFirst({ where: { id: data.paqueteId, eventoId: eventoActivo.id, activo: true } }),
    ]);
    if (!categoriaEvento) {
        return res.status(400).json({ error: "Selecciona una categoría válida" });
    }
    if (!paqueteEvento) {
        return res.status(400).json({ error: "Selecciona un paquete válido" });
    }
    if (paqueteEvento.tipoParticipacion !== categoriaEvento.tipoParticipacion) {
        return res.status(400).json({ error: "Ese paquete no aplica para la categoría seleccionada" });
    }

    // --- Reglas de negocio: antes vivían en el schema de zod (estáticas),
    // ahora dependen del catálogo del evento (Sub-fase B) — ver
    // backend/src/types/registration.ts para la nota completa.
    const esCompetidor = categoriaEvento.tipoParticipacion === "COMPETIDOR";
    const edad = calcularEdad(data.fechaNacimiento);

    if (categoriaEvento.minEdad !== null && edad < categoriaEvento.minEdad) {
        return res.status(400).json({ error: `La categoría requiere una edad mínima de ${categoriaEvento.minEdad} años` });
    }
    if (categoriaEvento.maxEdad !== null && edad > categoriaEvento.maxEdad) {
        return res.status(400).json({ error: `La categoría requiere una edad máxima de ${categoriaEvento.maxEdad} años` });
    }
    if (categoriaEvento.sexoPermitido.length > 0 && !categoriaEvento.sexoPermitido.includes(data.sexo)) {
        return res.status(400).json({ error: "Esta categoría no está disponible para el sexo seleccionado" });
    }
    if (edad < 18 && !data.contactoEmergencia) {
        return res.status(400).json({ error: "El contacto de emergencia es obligatorio para menores de edad" });
    }
    if (esCompetidor && !data.aceptaReglamento) {
        return res.status(400).json({ error: "Debes aceptar el reglamento" });
    }
    if (esCompetidor && !data.nombreArtistico) {
        return res.status(400).json({ error: "Falta el nombre de competidor (Bboy/Bgirl name)" });
    }
    if (esCompetidor && !data.fotoUrl) {
        return res.status(400).json({ error: "Falta la foto" });
    }
    if (data.agregarOpenStyle && (categoriaEvento.esOpenStyle || !esCompetidor)) {
        return res.status(400).json({ error: "El extra de Open Style no aplica a esta categoría" });
    }

    const [workshopsBreakingCatalogo, workshopsOpenStyleCatalogo] = await Promise.all([
        prisma.workshopEvento.findMany({ where: { eventoId: eventoActivo.id, tipo: "BREAKING" } }),
        prisma.workshopEvento.findMany({ where: { eventoId: eventoActivo.id, tipo: "OPEN_STYLE" } }),
    ]);
    const numerosValidosBreaking = new Set(workshopsBreakingCatalogo.map((w) => w.numero));
    const numerosValidosOpenStyle = new Set(workshopsOpenStyleCatalogo.map((w) => w.numero));
    if (data.workshopsSeleccionados.some((n) => !numerosValidosBreaking.has(n))) {
        return res.status(400).json({ error: "Seleccionaste un workshop de Breaking que no existe en este evento" });
    }
    if (data.workshopsOpenStyleSeleccionados.some((n) => !numerosValidosOpenStyle.has(n))) {
        return res.status(400).json({ error: "Seleccionaste un workshop de Open Style que no existe en este evento" });
    }

    const tipoBoleto = esCompetidor ? "COMPETIDOR" : "GENERAL";
    // Público en general no captura Bboy/Bgirl name; usamos su nombre completo como respaldo.
    const nombreArtistico = data.nombreArtistico || `${data.nombres} ${data.apellidos}`.trim();
    const preventaActiva = await calcularPreventaActiva(eventoActivo.id);
    const precioMXNCentavos = aplicarCodigoDescuento(
        calcularPrecioTotalEvento({
            evento: eventoActivo,
            paquete: paqueteEvento,
            workshopsBreakingCatalogo,
            workshopsOpenStyleCatalogo,
            workshopsSeleccionados: data.workshopsSeleccionados,
            workshopsOpenStyleSeleccionados: data.workshopsOpenStyleSeleccionados,
            agregarOpenStyle: data.agregarOpenStyle,
            preventaActiva,
        }),
        codigoDescuento,
    );

    let registrationId: string;
    try {
        const registration = await prisma.registration.create({
            data: {
                nombres: data.nombres,
                apellidos: data.apellidos,
                nombreArtistico,
                fechaNacimiento: data.fechaNacimiento,
                categoriaId: categoriaEvento.id,
                eventoId: eventoActivo.id,
                sexo: data.sexo,
                nacionalidad: data.nacionalidad,
                estado: data.estado,
                ciudad: data.ciudad,
                correo: data.correo,
                telefono: data.telefono,
                instagram: data.instagram ?? null,
                academiaCrew: data.academiaCrew ?? null,
                contactoEmergencia: data.contactoEmergencia ?? null,
                fotoUrl: data.fotoUrl ?? null,
                aceptaReglamento: data.aceptaReglamento,
                aceptaAvisoPrivacidad: data.aceptaAvisoPrivacidad,
                aceptaUsoImagen: data.aceptaAvisoPrivacidad,
                aceptaPoliticaCancelacion: data.aceptaPoliticaCancelacion,
                tipoBoleto,
                paqueteId: paqueteEvento.id,
                workshopsSeleccionados: data.workshopsSeleccionados,
                workshopsOpenStyleSeleccionados: data.workshopsOpenStyleSeleccionados,
                agregarOpenStyle: data.agregarOpenStyle,
                precioMXNCentavos,
            },
        });
        registrationId = registration.id;
    } catch (error: any) {
        if (error.code === "P2002") {
            return res.status(409).json({ error: "Ese correo ya esta registrado" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se puedo crear el registro" });
    }

    try {
        const nombreProducto = `${paqueteEvento.nombre} — ${categoriaEvento.nombre}${data.agregarOpenStyle ? " + Open Style 1 vs 1" : ""}`;
        const origen = origenParaRedireccion(req.headers.origin);
        const session = await stripe.checkout.sessions.create({
            mode: "payment",
            customer_email: data.correo,
            line_items: [
                {
                    price_data: {
                        currency: "mxn",
                        unit_amount: precioMXNCentavos,
                        product_data: {
                            name: nombreProducto,
                        },
                    },
                    quantity: 1,
                },
            ],
            metadata: { registrationId },
            success_url: `${origen}/registro/exito?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${origen}/registro/cancelado`,
        });

        await prisma.registration.update({
            where: { id: registrationId },
            data: { stripeSessionId: session.id },
        });

        return res.status(201).json({ checkoutUrl: session.url });
    } catch (error) {
        console.error(error);
        await prisma.registration.delete({ where: { id: registrationId } });
        return res.status(502).json({ error: "No se pudo iniciar el pago, intenta de nuevo" });
    }
});
