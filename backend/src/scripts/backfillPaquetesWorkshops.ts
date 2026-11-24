// Script de una sola corrida (Sub-fase B, "Eventos dinámicos"): crea los
// PaqueteEvento/WorkshopEvento del evento migrado a partir de las tablas
// fijas de catalog.ts, llena los campos de preventa de Evento, marca
// tipoParticipacion/esOpenStyle en CategoriaEvento, y backfillea
// Registration.paqueteId para las filas existentes. Idempotente (upsert por
// [eventoId, nombre] / [eventoId, tipo, numero]).
//
// Uso: npx ts-node src/scripts/backfillPaquetesWorkshops.ts
import "dotenv/config";
import { prisma } from "../lib/prisma";
import type { PaqueteBase, TipoParticipacion } from "../generated/prisma/client";

const EVENTO_SLUG = "THB";

const PREVENTA_FECHA_INICIO = new Date("2026-07-01T00:00:00-06:00");
const PREVENTA_FECHA_FIN = new Date("2026-08-31T23:59:59-06:00");
const PREVENTA_CUPO_MAXIMO = 50;
const PREVENTA_PORCENTAJE_DESCUENTO = 0.2;
const PRECIO_WORKSHOP_BUNDLE_3 = 60000;
const PRECIO_OPEN_STYLE_ADDON = 25000;

const PAQUETES: Array<{
    clave: PaqueteBase;
    nombre: string;
    descripcion: string;
    tipoParticipacion: TipoParticipacion;
    precioMXNCentavos: number;
    incluyeWorkshops: boolean;
    esSoloWorkshops: boolean;
    elegiblePreventa: boolean;
    orden: number;
}> = [
    {
        clave: "COMPETIDOR",
        nombre: "The Boss Entry",
        descripcion:
            "Incluye: Inscripción a 1 categoría, acceso como competidor, QR personal e intransferible, perfil y foto en plataforma.",
        tipoParticipacion: "COMPETIDOR",
        precioMXNCentavos: 65000,
        incluyeWorkshops: false,
        esSoloWorkshops: false,
        elegiblePreventa: true,
        orden: 0,
    },
    {
        clave: "BOSS_EXPERIENCE",
        nombre: "The Boss Experience",
        descripcion: "Inscripción a 1 categoria (breaking u open style) + los 3 workshops de la categoría seleccionada",
        tipoParticipacion: "COMPETIDOR",
        precioMXNCentavos: 120000,
        incluyeWorkshops: true,
        esSoloWorkshops: false,
        elegiblePreventa: true,
        orden: 1,
    },
    {
        clave: "BOSS_VIP",
        nombre: "The Boss VIP",
        descripcion:
            "Inscripción a 1 categoría + 3 workshops / Meet & Greet / Foto profesional / Fila rápida / Poster oficial / Lanyard VIP / Zona preferencial / Playera oficial / Bebida energetizante.",
        tipoParticipacion: "COMPETIDOR",
        precioMXNCentavos: 150000,
        incluyeWorkshops: true,
        esSoloWorkshops: false,
        elegiblePreventa: false,
        orden: 2,
    },
    {
        clave: "SOLO_WORKSHOPS",
        nombre: "Workshops",
        descripcion: "En la selección de 3 workshops recibe un descuento de $150.",
        tipoParticipacion: "COMPETIDOR",
        precioMXNCentavos: 0,
        incluyeWorkshops: false,
        esSoloWorkshops: true,
        elegiblePreventa: true,
        orden: 3,
    },
    {
        clave: "PUBLICO_GENERAL",
        nombre: "Entrada General",
        descripcion: "Acceso como espectador.",
        tipoParticipacion: "PUBLICO",
        precioMXNCentavos: 25000,
        incluyeWorkshops: false,
        esSoloWorkshops: false,
        elegiblePreventa: true,
        orden: 4,
    },
    {
        clave: "VIP_EXPERIENCE",
        nombre: "VIP Experience",
        descripcion: "Entrada General / Meet & Greet / Fotografía oficial / Zona preferente / Bebida energetizante.",
        tipoParticipacion: "PUBLICO",
        precioMXNCentavos: 50000,
        incluyeWorkshops: false,
        esSoloWorkshops: false,
        elegiblePreventa: false,
        orden: 5,
    },
];

const WORKSHOPS: Array<{ tipo: string; numero: number; nombre: string; instructor: string }> = [
    { tipo: "BREAKING", numero: 1, nombre: "Fundamentos y Progresiones de Power", instructor: "Bboy Alvin" },
    { tipo: "BREAKING", numero: 2, nombre: "Powermoves", instructor: "Bboy Lil G" },
    { tipo: "BREAKING", numero: 3, nombre: "Transiciones y Combos", instructor: "Bboy Victor" },
    { tipo: "OPEN_STYLE", numero: 1, nombre: "Hip Hop Groove", instructor: "Jeremmy Morales" },
    { tipo: "OPEN_STYLE", numero: 2, nombre: "Locking mastering", instructor: "Alexis Vega" },
    { tipo: "OPEN_STYLE", numero: 3, nombre: "Identidad en el baile", instructor: "Dela MP" },
];

async function main() {
    const evento = await prisma.evento.findUniqueOrThrow({ where: { slug: EVENTO_SLUG } });

    await prisma.evento.update({
        where: { id: evento.id },
        data: {
            preventaFechaInicio: PREVENTA_FECHA_INICIO,
            preventaFechaFin: PREVENTA_FECHA_FIN,
            preventaCupoMaximo: PREVENTA_CUPO_MAXIMO,
            preventaPorcentajeDescuento: PREVENTA_PORCENTAJE_DESCUENTO,
            precioWorkshopBundle3MXNCentavos: PRECIO_WORKSHOP_BUNDLE_3,
            precioOpenStyleAddonMXNCentavos: PRECIO_OPEN_STYLE_ADDON,
        },
    });
    console.log("Evento actualizado con campos de preventa/workshops");

    const paqueteIdPorClave = new Map<PaqueteBase, string>();
    for (const p of PAQUETES) {
        const paquete = await prisma.paqueteEvento.upsert({
            where: { eventoId_nombre: { eventoId: evento.id, nombre: p.nombre } },
            create: {
                eventoId: evento.id,
                nombre: p.nombre,
                descripcion: p.descripcion,
                tipoParticipacion: p.tipoParticipacion,
                precioMXNCentavos: p.precioMXNCentavos,
                incluyeWorkshops: p.incluyeWorkshops,
                esSoloWorkshops: p.esSoloWorkshops,
                elegiblePreventa: p.elegiblePreventa,
                orden: p.orden,
            },
            update: {
                descripcion: p.descripcion,
                tipoParticipacion: p.tipoParticipacion,
                precioMXNCentavos: p.precioMXNCentavos,
                incluyeWorkshops: p.incluyeWorkshops,
                esSoloWorkshops: p.esSoloWorkshops,
                elegiblePreventa: p.elegiblePreventa,
                orden: p.orden,
            },
        });
        paqueteIdPorClave.set(p.clave, paquete.id);
        console.log(`  Paquete "${p.nombre}" -> ${paquete.id}`);
    }

    for (const w of WORKSHOPS) {
        await prisma.workshopEvento.upsert({
            where: { eventoId_tipo_numero: { eventoId: evento.id, tipo: w.tipo, numero: w.numero } },
            create: {
                eventoId: evento.id,
                tipo: w.tipo,
                numero: w.numero,
                nombre: w.nombre,
                instructor: w.instructor,
                precioIndividualMXNCentavos: 25000,
                orden: w.numero,
            },
            update: {
                nombre: w.nombre,
                instructor: w.instructor,
                precioIndividualMXNCentavos: 25000,
                orden: w.numero,
            },
        });
    }
    console.log(`Workshops creados/actualizados: ${WORKSHOPS.length}`);

    const categoriasEvento = await prisma.categoriaEvento.findMany({ where: { eventoId: evento.id } });
    for (const c of categoriasEvento) {
        const esPublico = c.nombre === "Público en general";
        const esOpenStyle = c.nombre === "Especial: Open Style 1 vs 1";
        await prisma.categoriaEvento.update({
            where: { id: c.id },
            data: {
                tipoParticipacion: esPublico ? "PUBLICO" : "COMPETIDOR",
                esOpenStyle,
            },
        });
    }
    console.log(`Categorías actualizadas con tipoParticipacion/esOpenStyle: ${categoriasEvento.length}`);

    let registrosActualizados = 0;
    for (const [clave, paqueteId] of paqueteIdPorClave) {
        const resultado = await prisma.registration.updateMany({
            where: { paqueteBase: clave, paqueteId: null },
            data: { paqueteId },
        });
        registrosActualizados += resultado.count;
    }
    console.log(`Registration.paqueteId backfilleados: ${registrosActualizados}`);

    console.log("Backfill completo.");
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
