// Script de una sola corrida (Sub-fase A, "Eventos dinámicos"): crea el
// Evento "THE BOSS — Breaking Event" a partir de lo que hoy vive hardcodeado
// en catalog.ts + ConfiguracionEvento, crea una CategoriaEvento por cada
// valor del enum Categoria (fusionando su fila de EstadoCategoria si existe),
// y reasigna eventoId/categoriaId en todas las filas existentes de
// AdminUser, Escenario, Registration, Enfrentamiento y PantallaEstado.
//
// Idempotente: usa upsert por slug para el Evento y por [eventoId, nombre]
// para las categorías, así que correrlo dos veces no duplica nada — solo
// vuelve a dejar el reparto de eventoId/categoriaId como debe quedar.
//
// Uso: npx ts-node src/scripts/backfillEventoActual.ts
import "dotenv/config";
import { prisma } from "../lib/prisma";
import type { Categoria, Sexo } from "../generated/prisma/client";

const EVENTO_SLUG = "THB";
const EVENTO_NOMBRE = "THE BOSS — Breaking Event";
const EVENTO_UBICACION = "CDMX";
// Mismas fechas que EVENTO_INICIO_ICS/EVENTO_FIN_ICS en frontend/src/config/catalog.ts
const EVENTO_FECHA_INICIO = new Date("2026-10-31T12:00:00-06:00");
const EVENTO_FECHA_FIN = new Date("2026-11-01T21:00:00-06:00");

// Mismo contenido que CATEGORIAS_LABEL (backend/src/config/catalog.ts) +
// CATEGORIAS_COMENTARIO (frontend/src/config/catalog.ts) + REGLAS_POR_CATEGORIA.
const CATEGORIAS_A_MIGRAR: Array<{
    clave: Categoria;
    nombre: string;
    comentario: string | null;
    minEdad: number | null;
    maxEdad: number | null;
    sexoPermitido: Sexo[];
    // Público en general son espectadores, no compiten — nunca pasan por
    // Preselección/brackets (ver los tres checks "no compite, no aplica..."
    // en backend/src/routes/competencia.ts).
    usaPreseleccion: boolean;
    orden: number;
}> = [
    { clave: "KIDS_AMATEUR", nombre: "Kids Amateur", comentario: "Hasta 2 años entrenando", minEdad: 6, maxEdad: 12, sexoPermitido: [], usaPreseleccion: true, orden: 0 },
    { clave: "KIDS_BOYS", nombre: "Kids Boys", comentario: "Hasta 13 años", minEdad: 6, maxEdad: 13, sexoPermitido: ["MASCULINO"], usaPreseleccion: true, orden: 1 },
    { clave: "KIDS_GIRL", nombre: "Kids Girl", comentario: "Hasta 13 años", minEdad: 6, maxEdad: 13, sexoPermitido: ["FEMENINO"], usaPreseleccion: true, orden: 2 },
    { clave: "JUVENIL_BOYS", nombre: "Juvenil Boys", comentario: "14 a 17 años", minEdad: 14, maxEdad: 17, sexoPermitido: ["MASCULINO"], usaPreseleccion: true, orden: 3 },
    { clave: "JUVENIL_GIRL", nombre: "Juvenil Girl", comentario: "14 a 17 años", minEdad: 14, maxEdad: 17, sexoPermitido: ["FEMENINO"], usaPreseleccion: true, orden: 4 },
    { clave: "BGIRLS", nombre: "Bgirls", comentario: "18 años en adelante", minEdad: 18, maxEdad: null, sexoPermitido: ["FEMENINO"], usaPreseleccion: true, orden: 5 },
    { clave: "BBOYS", nombre: "Bboys", comentario: "18 años en adelante", minEdad: 18, maxEdad: null, sexoPermitido: ["MASCULINO"], usaPreseleccion: true, orden: 6 },
    { clave: "PUBLICO_GENERAL", nombre: "Público en general", comentario: null, minEdad: null, maxEdad: null, sexoPermitido: [], usaPreseleccion: false, orden: 7 },
    { clave: "OPEN_STYLE_1V1", nombre: "Especial: Open Style 1 vs 1", comentario: null, minEdad: null, maxEdad: null, sexoPermitido: [], usaPreseleccion: true, orden: 8 },
];

async function main() {
    const evento = await prisma.evento.upsert({
        where: { slug: EVENTO_SLUG },
        create: {
            nombre: EVENTO_NOMBRE,
            slug: EVENTO_SLUG,
            estatus: "ACTIVO",
            fechaInicio: EVENTO_FECHA_INICIO,
            fechaFin: EVENTO_FECHA_FIN,
            ubicacion: EVENTO_UBICACION,
        },
        update: {},
    });
    console.log(`Evento: "${evento.nombre}" (${evento.id}), estatus=${evento.estatus}`);

    const estadosViejos = await prisma.estadoCategoria.findMany();
    const estadoPorCategoria = new Map(estadosViejos.map((e) => [e.categoria, e]));

    const categoriaEventoIdPorClave = new Map<Categoria, string>();
    for (const cat of CATEGORIAS_A_MIGRAR) {
        const estadoViejo = estadoPorCategoria.get(cat.clave);
        const categoriaEvento = await prisma.categoriaEvento.upsert({
            where: { eventoId_nombre: { eventoId: evento.id, nombre: cat.nombre } },
            create: {
                eventoId: evento.id,
                nombre: cat.nombre,
                comentario: cat.comentario,
                minEdad: cat.minEdad,
                maxEdad: cat.maxEdad,
                sexoPermitido: cat.sexoPermitido,
                usaPreseleccion: cat.usaPreseleccion,
                orden: cat.orden,
                estatus: estadoViejo?.estatus ?? "NO_INICIADA",
                totalRondas: estadoViejo?.totalRondas ?? null,
                preseleccionDosRondas: estadoViejo?.preseleccionDosRondas ?? false,
            },
            update: {
                comentario: cat.comentario,
                minEdad: cat.minEdad,
                maxEdad: cat.maxEdad,
                sexoPermitido: cat.sexoPermitido,
                usaPreseleccion: cat.usaPreseleccion,
                orden: cat.orden,
                estatus: estadoViejo?.estatus ?? "NO_INICIADA",
                totalRondas: estadoViejo?.totalRondas ?? null,
                preseleccionDosRondas: estadoViejo?.preseleccionDosRondas ?? false,
            },
        });
        categoriaEventoIdPorClave.set(cat.clave, categoriaEvento.id);
        console.log(`  Categoría "${cat.nombre}" -> ${categoriaEvento.id}`);
    }

    const resultadoAdmins = await prisma.adminUser.updateMany({
        where: { eventoId: null },
        data: { eventoId: evento.id },
    });
    console.log(`AdminUser reasignados: ${resultadoAdmins.count}`);

    const resultadoEscenarios = await prisma.escenario.updateMany({
        where: { eventoId: null },
        data: { eventoId: evento.id },
    });
    console.log(`Escenario reasignados: ${resultadoEscenarios.count}`);

    await prisma.pantallaEstado.upsert({
        where: { id: 1 },
        create: { id: 1, eventoId: evento.id },
        update: { eventoId: evento.id },
    });
    console.log("PantallaEstado reasignado");

    let registrosActualizados = 0;
    for (const [clave, categoriaEventoId] of categoriaEventoIdPorClave) {
        const resultado = await prisma.registration.updateMany({
            where: { categoria: clave, eventoId: null },
            data: { eventoId: evento.id, categoriaId: categoriaEventoId },
        });
        registrosActualizados += resultado.count;
    }
    console.log(`Registration reasignados: ${registrosActualizados}`);

    let enfrentamientosActualizados = 0;
    for (const [clave, categoriaEventoId] of categoriaEventoIdPorClave) {
        const resultado = await prisma.enfrentamiento.updateMany({
            where: { categoria: clave, eventoId: null },
            data: { eventoId: evento.id, categoriaId: categoriaEventoId },
        });
        enfrentamientosActualizados += resultado.count;
    }
    console.log(`Enfrentamiento reasignados: ${enfrentamientosActualizados}`);

    console.log("Backfill completo.");
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
