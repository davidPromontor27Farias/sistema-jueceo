import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireRole } from "../middleware/requireAuth";
import { sinIndefinidos } from "../lib/utils";
import { resolverEventoActivo } from "../lib/modoEvento";
import { miDesgloseLimiter } from "../lib/rateLimit";
import {
    emparejarAleatorio,
    emparejarConSiembra,
    nombreRonda,
    repartirEnLotes,
    tamanoTopBracketPreseleccion,
    totalRondasParaParticipantes,
    type EmparejamientoSlot,
} from "../lib/brackets";
import type { EstadoAcceso } from "../generated/prisma/client";

// Haber pagado no basta para entrar a Preselección/bracket: también hay que
// haberse presentado y que el staff escaneara el QR en la entrada (ver
// EstadoAcceso). NO_USADO queda fuera (nunca se presentó) y BLOQUEADO
// también (el staff lo bloqueó a propósito, no debe seguir compitiendo
// aunque haya entrado antes) — FUERA_TEMPORAL sí cuenta: ya demostró que se
// presentó, estar fuera un momento (comiendo, baño) no lo descalifica.
const ESTADOS_ACCESO_ELEGIBLES: EstadoAcceso[] = ["DENTRO", "FUERA_TEMPORAL", "REINGRESO"];

// Mínimo de competidores calificados para poder usar Preselección (ver
// tamanoTopBracketPreseleccion); con menos, se usa el sorteo directo
// (generar-bracket) para esa categoría.
const MINIMO_PRESELECCION = 3;

// REPECHAJE_DESEMPATE no es un destino válido de la PATCH genérica de abajo:
// lo controla el sistema solo, al detectar un empate en la frontera de corte
// (ver resolverCorteOLanzarRepechaje). PRESELECCION tampoco (ver
// POST .../preseleccion/iniciar), pero se deja en este enum para poder
// interceptarlo con un mensaje de error claro en vez de un 400 genérico de zod.
const ESTATUS_COMPETENCIA_PATCH = ["NO_INICIADA", "PRESELECCION", "EN_CURSO", "FINALIZADA"] as const;
const ESTATUS_ENFRENTAMIENTO = ["PENDIENTE", "EN_CURSO", "FINALIZADO"] as const;

const patchCategoriaSchema = z
    .object({
        estatus: z.enum(ESTATUS_COMPETENCIA_PATCH).optional(),
        // Si esta categoría califica en Preselección con dos presentaciones
        // por competidor en vez de una — solo se puede fijar mientras sigue
        // en NO_INICIADA (ver la ruta), para no mezclar calificaciones de
        // una "forma" con la otra a medio camino.
        preseleccionDosRondas: z.boolean().optional(),
    })
    .refine((data) => data.estatus !== undefined || data.preseleccionDosRondas !== undefined, {
        message: "Nada que actualizar",
    });

const crearEnfrentamientoSchema = z.object({
    categoriaId: z.string().uuid(),
    ronda: z.string().trim().min(1),
    orden: z.number().int().default(0),
    competidorAId: z.string().uuid().optional(),
    competidorBId: z.string().uuid().optional(),
});

const editarEnfrentamientoSchema = z.object({
    ronda: z.string().trim().min(1).optional(),
    orden: z.number().int().optional(),
    competidorAId: z.string().uuid().nullable().optional(),
    competidorBId: z.string().uuid().nullable().optional(),
    ganadorId: z.string().uuid().nullable().optional(),
    estatus: z.enum(ESTATUS_ENFRENTAMIENTO).optional(),
});

// Criterios del reglamento (Artículo 35), escala 1-5, para cada competidor.
const PUNTAJE = z.number().int().min(1).max(5);
const calificarSchema = z.object({
    tecnicaA: PUNTAJE,
    ejecucionA: PUNTAJE,
    vocabularioA: PUNTAJE,
    musicalidadA: PUNTAJE,
    originalidadA: PUNTAJE,
    tecnicaB: PUNTAJE,
    ejecucionB: PUNTAJE,
    vocabularioB: PUNTAJE,
    musicalidadB: PUNTAJE,
    originalidadB: PUNTAJE,
});

// Mismos criterios que `calificarSchema` pero para UN participante (fase de
// Preselección), sin comparar A vs B.
const puntuacionPreseleccionSchema = z.object({
    tecnica: PUNTAJE,
    ejecucion: PUNTAJE,
    vocabulario: PUNTAJE,
    musicalidad: PUNTAJE,
    originalidad: PUNTAJE,
});

const COMPETIDOR_SELECT = {
    select: { id: true, nombreArtistico: true, nombres: true, apellidos: true, competidorId: true, fotoUrl: true },
};

// Ids de los JUEZ que aplican para una categoría: si hay asignación explícita
// (JuezCategoria, ver schema.prisma) se usa esa lista, filtrada a quienes
// sigan activos — así el admin puede "apagar" a un juez (activo:false) sin
// tener que tocar la precarga por categoría. Si la categoría NO tiene NINGUNA
// fila de asignación, cae al comportamiento de siempre: todos los jueces
// activos del evento cuentan para todo — un evento con un solo panel de
// jueces para todas las categorías no tiene que configurar nada de esto.
// eventoIdRespaldo cubre enfrentamientos viejos sin categoriaId (pre
// "Eventos dinámicos", ver nota en Enfrentamiento.categoria/categoriaId).
async function juecesAplicablesCategoria(categoriaId: string | null, eventoIdRespaldo?: string | null): Promise<string[]> {
    if (categoriaId) {
        const asignaciones = await prisma.juezCategoria.findMany({ where: { categoriaId }, select: { juezId: true } });
        if (asignaciones.length > 0) {
            const activos = await prisma.adminUser.findMany({
                where: { id: { in: asignaciones.map((a) => a.juezId) }, activo: true },
                select: { id: true },
            });
            return activos.map((j) => j.id);
        }
    }

    const categoria = categoriaId
        ? await prisma.categoriaEvento.findUnique({ where: { id: categoriaId }, select: { eventoId: true } })
        : null;
    const eventoId = categoria?.eventoId ?? eventoIdRespaldo ?? null;
    const todos = await prisma.adminUser.findMany({
        where: { ...(eventoId ? { eventoId } : {}), rol: "JUEZ", activo: true },
        select: { id: true },
    });
    return todos.map((j) => j.id);
}

// Cuántos jueces activos (y aplicables a esta categoría) hay asignados a un
// escenario dado — intersección escenario (tarima física) × categoría
// (precarga de jueces/JuezCategoria). Ver Preselección Paralela
// Multiescenario.
async function juecesActivosEnEscenario(escenarioId: string, categoriaId: string): Promise<number> {
    const aplicables = await juecesAplicablesCategoria(categoriaId);
    if (aplicables.length === 0) return 0;
    return prisma.adminUser.count({ where: { rol: "JUEZ", activo: true, escenarioId, id: { in: aplicables } } });
}

async function categoriaUsaDosRondas(categoriaId: string): Promise<boolean> {
    const categoriaEvento = await prisma.categoriaEvento.findUnique({
        where: { id: categoriaId },
        select: { preseleccionDosRondas: true },
    });
    return categoriaEvento?.preseleccionDosRondas ?? false;
}

// Cuántas presentaciones por juez hace falta para considerar completo a un
// competidor: 2 si su categoría quedó marcada "dos rondas" Y sigue en
// preselección normal (numeroDesempate 0); el repechaje (empate en la
// frontera del corte) siempre es de una sola presentación, sin importar este
// ajuste — sería absurdo pedirles dos rondas extra a quienes ya desempataron.
function rondasEsperadasPreseleccion(dosRondas: boolean, numeroDesempate: number): number {
    return dosRondas && numeroDesempate === 0 ? 2 : 1;
}

// En qué ronda (1 o 2) está AHORA un juez para su propio escenario, en una
// categoría marcada "dos rondas": la ronda 2 solo se desbloquea para ese juez
// cuando ya calificó en ronda 1 a TODOS los competidores de preselección
// normal (numeroDesempate 0) de su escenario — el repechaje nunca entra en
// esta cuenta (ver rondasEsperadasPreseleccion). Se usa tanto para decidir
// qué lista de "pendientes" ve el juez como para fijar en qué ronda cae cada
// calificación que manda (POST .../calificar decide esto en el servidor, no
// confía en lo que mande el cliente).
async function rondaVigentePreseleccionJuez(
    juezId: string,
    categoriaId: string,
    escenarioId: string,
): Promise<1 | 2> {
    const elegibles = await prisma.registration.findMany({
        where: {
            categoriaId,
            preseleccionEscenarioId: escenarioId,
            preseleccionNumeroDesempate: 0,
            estatusPago: "PAGADO",
            estadoAcceso: { in: ESTADOS_ACCESO_ELEGIBLES },
        },
        select: { id: true },
    });
    if (elegibles.length === 0) return 1;

    const calificadosRonda1 = await prisma.puntuacionPreseleccion.count({
        where: {
            juezId,
            numeroDesempate: 0,
            rondaPreseleccion: 1,
            registrationId: { in: elegibles.map((e) => e.id) },
        },
    });
    return calificadosRonda1 >= elegibles.length ? 2 : 1;
}

interface FilaRondaNueva {
    categoriaId: string;
    eventoId: string;
    ronda: string;
    rondaNumero: number;
    orden: number;
    competidorAId: string;
    competidorBId: string | null;
    estatus: "PENDIENTE" | "FINALIZADO";
    ganadorId: string | null;
    rondasBaile: number;
}

// Cuántas veces presenta cada quien antes de que los jueces califiquen: lo de
// siempre (1) para rondas tempranas, 2 en Semifinal y 3 en la Final — hasta
// ahí entran los jueces, sigue siendo una sola calificación por juez, sobre
// el total de todas las vueltas (ver rondasBaile en schema.prisma y
// calcularLimites en frontend/src/app/pantalla/SecuenciaBatalla.tsx).
function rondasBailePorNombre(nombreDeRonda: string): number {
    if (nombreDeRonda === "Final") return 3;
    if (nombreDeRonda === "Semifinal") return 2;
    return 1;
}

// Arma las filas de una ronda a partir de la lista de participantes (ya
// emparejados por `emparejador`, mejor seed primero dentro de cada pareja).
// Lado azul y lado rojo: `emparejador` entrega competidorA como el mejor
// sembrado/puntaje de la pareja — acá se invierte a propósito, porque en la
// base de datos competidorA = lado AZUL = quien siempre inicia la batalla, y
// la regla del reglamento es que inicia el más débil (menor puntaje), no el
// más fuerte. competidorB = lado ROJO = el más fuerte. En un bye no hay
// rival, así que no hay nada que invertir. El orden de la lista de slots ES
// el orden de posición en el árbol (campo `orden`).
function filasParaRonda(
    categoriaId: string,
    eventoId: string,
    rondaNumero: number,
    nombreDeRonda: string,
    participantes: string[],
    emparejador: (participantes: string[]) => EmparejamientoSlot<string>[],
): FilaRondaNueva[] {
    const slots = emparejador(participantes);
    const rondasBaile = rondasBailePorNombre(nombreDeRonda);

    return slots.map((slot, orden) => {
        const hayRival = slot.competidorB !== null;
        const competidorAId = hayRival ? slot.competidorB! : slot.competidorA;
        const competidorBId = hayRival ? slot.competidorA : null;
        return {
            categoriaId,
            eventoId,
            ronda: nombreDeRonda,
            rondaNumero,
            orden,
            competidorAId,
            competidorBId,
            estatus: hayRival ? "PENDIENTE" : "FINALIZADO",
            ganadorId: hayRival ? null : competidorAId,
            rondasBaile,
        };
    });
}

interface PuntajeAcumulado {
    total: number;
    originalidad: number;
    presentadoEn: Date;
}

// Puntaje acumulado de un competidor a través de TODAS las fases jugadas
// hasta ahora en la categoría: su puntaje de Preselección (si aplica) más la
// suma de lo que recibió en cada batalla 1v1 que ya ganó (ronda decisiva de
// cada una, ver numeroDesempate). Se usa para el Reordenamiento dinámico del
// bracket (ver intentarAvanzarRonda): el mejor puntaje acumulado se enfrenta
// siempre al peor entre los que siguen vivos, no al que le tocó por posición
// fija del árbol.
async function puntajesAcumuladosBatalla(
    categoriaId: string,
    competidorIds: string[],
): Promise<Map<string, PuntajeAcumulado>> {
    const registros = await prisma.registration.findMany({
        where: { id: { in: competidorIds } },
        select: { id: true, createdAt: true, preseleccionEscenarioId: true, preseleccionNumeroDesempate: true },
    });

    const acumulado = new Map<string, PuntajeAcumulado>();
    for (const r of registros) {
        let total = 0;
        let originalidad = 0;
        if (r.preseleccionEscenarioId) {
            const { desglose } = await puntajePreseleccion(r.id, r.preseleccionNumeroDesempate);
            if (desglose) {
                total += desglose.tecnica + desglose.ejecucion + desglose.vocabulario + desglose.musicalidad + desglose.originalidad;
                originalidad += desglose.originalidad;
            }
        }
        acumulado.set(r.id, { total, originalidad, presentadoEn: r.createdAt });
    }

    const enfrentamientosJugados = await prisma.enfrentamiento.findMany({
        where: {
            categoriaId,
            estatus: "FINALIZADO",
            OR: [{ competidorAId: { in: competidorIds } }, { competidorBId: { in: competidorIds } }],
        },
        select: { id: true, numeroDesempate: true, competidorAId: true, competidorBId: true },
    });
    const idsEnfrentamientos = enfrentamientosJugados.map((e) => e.id);
    const sumas = await prisma.calificacionJuez.groupBy({
        by: ["enfrentamientoId", "numeroDesempate"],
        where: { enfrentamientoId: { in: idsEnfrentamientos } },
        _sum: {
            tecnicaA: true,
            ejecucionA: true,
            vocabularioA: true,
            musicalidadA: true,
            originalidadA: true,
            tecnicaB: true,
            ejecucionB: true,
            vocabularioB: true,
            musicalidadB: true,
            originalidadB: true,
        },
    });
    const sumaPorLlave = new Map(sumas.map((s) => [`${s.enfrentamientoId}:${s.numeroDesempate}`, s._sum]));

    for (const e of enfrentamientosJugados) {
        const s = sumaPorLlave.get(`${e.id}:${e.numeroDesempate}`);
        if (!s) continue;
        if (e.competidorAId && acumulado.has(e.competidorAId)) {
            const prev = acumulado.get(e.competidorAId)!;
            prev.total += (s.tecnicaA ?? 0) + (s.ejecucionA ?? 0) + (s.vocabularioA ?? 0) + (s.musicalidadA ?? 0) + (s.originalidadA ?? 0);
            prev.originalidad += s.originalidadA ?? 0;
        }
        if (e.competidorBId && acumulado.has(e.competidorBId)) {
            const prev = acumulado.get(e.competidorBId)!;
            prev.total += (s.tecnicaB ?? 0) + (s.ejecucionB ?? 0) + (s.vocabularioB ?? 0) + (s.musicalidadB ?? 0) + (s.originalidadB ?? 0);
            prev.originalidad += s.originalidadB ?? 0;
        }
    }

    return acumulado;
}

// Si todos los enfrentamientos de (categoria, rondaNumero) ya tienen ganador,
// arma la siguiente ronda con los ganadores, o marca la categoría FINALIZADA
// si ya solo queda un campeón. No hace nada si la ronda sigue incompleta.
async function intentarAvanzarRonda(categoriaId: string, rondaNumero: number): Promise<void> {
    const enfrentamientos = await prisma.enfrentamiento.findMany({
        where: { categoriaId, rondaNumero },
        orderBy: { orden: "asc" },
    });
    if (enfrentamientos.length === 0) return;

    const incompleta = enfrentamientos.some((e) => e.estatus !== "FINALIZADO" || !e.ganadorId);
    if (incompleta) return;

    const ganadores = enfrentamientos.map((e) => e.ganadorId).filter((id): id is string => !!id);

    const categoriaEvento = await prisma.categoriaEvento.findUniqueOrThrow({ where: { id: categoriaId } });
    const totalRondas = categoriaEvento.totalRondas ?? rondaNumero;

    if (ganadores.length <= 1) {
        await prisma.categoriaEvento.update({
            where: { id: categoriaId },
            data: { estatus: "FINALIZADA" },
        });
        return;
    }

    const siguienteNumero = rondaNumero + 1;
    const yaExiste = await prisma.enfrentamiento.count({ where: { categoriaId, rondaNumero: siguienteNumero } });
    if (yaExiste > 0) return;

    // Reordenamiento dinámico por puntaje acumulado: antes de armar la
    // siguiente ronda se recalcula quién va mejor (Preselección + batallas
    // ganadas hasta ahora) y se vuelve a sembrar con el mismo criterio de
    // torneo que el corte de Preselección (mejor vs peor, ver
    // emparejarConSiembra) — ya NO se conserva la posición fija del árbol de
    // la ronda 1. Empate exacto en puntaje total: desempata Originalidad
    // acumulada y, si también empatan ahí, el orden de presentación/registro
    // (mismo respaldo que usa calcularRankingPreseleccion).
    const puntajes = await puntajesAcumuladosBatalla(categoriaId, ganadores);
    const ganadoresOrdenados = [...ganadores].sort((a, b) => {
        const pa = puntajes.get(a)!;
        const pb = puntajes.get(b)!;
        return (
            pb.total - pa.total ||
            pb.originalidad - pa.originalidad ||
            pa.presentadoEn.getTime() - pb.presentadoEn.getTime()
        );
    });

    const filas = filasParaRonda(
        categoriaId,
        categoriaEvento.eventoId,
        siguienteNumero,
        nombreRonda(siguienteNumero, totalRondas),
        ganadoresOrdenados,
        emparejarConSiembra,
    );
    await prisma.enfrentamiento.createMany({ data: filas });
}

type ResultadoCalificacion =
    | { completo: false; faltan: number }
    | { completo: true; empatado: true; numeroDesempate: number }
    | { completo: true; empatado: false; ganadorId: string };

// Se llama después de guardar cada CalificacionJuez. Si ya calificaron todos
// los jueces activos (de ESTE intento, ver numeroDesempate), suma los 5
// criterios de cada uno por competidor; el que tenga más gana. Si empatan,
// se lanza automáticamente una ronda extra para los mismos dos competidores
// (estilo Red Bull BC One "sudden death", confirmado con el cliente): se
// incrementa numeroDesempate y se limpia el corte de turno previo, sin
// tocar el estatus (sigue EN_CURSO) — el bracket no avanza hasta que haya un
// ganador real, sin importar cuántas rondas de desempate hagan falta. No se
// usa Originalidad ni ningún otro criterio de desempate.
async function intentarResolverEnfrentamiento(enfrentamientoId: string): Promise<ResultadoCalificacion> {
    const enfrentamiento = await prisma.enfrentamiento.findUnique({ where: { id: enfrentamientoId } });
    if (!enfrentamiento || !enfrentamiento.competidorAId || !enfrentamiento.competidorBId) {
        throw new Error("Enfrentamiento inválido para resolver por calificaciones");
    }

    const juecesActivos = (await juecesAplicablesCategoria(enfrentamiento.categoriaId, enfrentamiento.eventoId)).length;
    const calificaciones = await prisma.calificacionJuez.findMany({
        where: { enfrentamientoId, numeroDesempate: enfrentamiento.numeroDesempate },
    });

    if (calificaciones.length < juecesActivos) {
        return { completo: false, faltan: juecesActivos - calificaciones.length };
    }

    let totalA = 0;
    let totalB = 0;
    for (const c of calificaciones) {
        totalA += c.tecnicaA + c.ejecucionA + c.vocabularioA + c.musicalidadA + c.originalidadA;
        totalB += c.tecnicaB + c.ejecucionB + c.vocabularioB + c.musicalidadB + c.originalidadB;
    }

    if (totalA === totalB) {
        const nuevoNumero = enfrentamiento.numeroDesempate + 1;
        await prisma.enfrentamiento.update({
            where: { id: enfrentamientoId },
            data: {
                numeroDesempate: nuevoNumero,
                turnoACortadoEn: null,
                turnoBCortadoEn: null,
                bailesFinalizadosEn: null,
                pausadoEn: null,
                pausaAcumuladaMs: 0,
                // Reinicia la referencia de tiempo para este nuevo intento —
                // calcularLimites en el frontend arranca de nuevo desde acá
                // (anuncio VS, presentaciones, vueltas), no desde la pelea
                // original que ya empató.
                iniciadoEn: new Date(),
            },
        });
        return { completo: true, empatado: true, numeroDesempate: nuevoNumero };
    }

    const ganadorId = totalA > totalB ? enfrentamiento.competidorAId : enfrentamiento.competidorBId;
    await prisma.enfrentamiento.update({
        where: { id: enfrentamientoId },
        data: { ganadorId, estatus: "FINALIZADO" },
    });
    await intentarAvanzarRonda(enfrentamiento.categoriaId!, enfrentamiento.rondaNumero);

    return { completo: true, empatado: false, ganadorId };
}

// intentarResolverEnfrentamiento solo se dispara cuando un juez califica —
// si un admin desactiva a un juez DESPUÉS de que los demás ya calificaron
// (ej. "éramos 3 activos, calificaron 2, se desactivó al tercero"), esa
// batalla se queda congelada en EN_CURSO para siempre: ya nadie va a volver
// a calificarla, así que nada vuelve a llamar a intentarResolverEnfrentamiento
// para ella. Esto barre todas las batallas EN_CURSO con ambos competidores
// asignados e intenta resolverlas de nuevo con el conteo de jueces activos
// actual — se llama cada vez que cambia el estatus `activo` de un JUEZ (ver
// PATCH /admins/:id).
export async function reintentarResolucionesPendientes(): Promise<void> {
    const pendientes = await prisma.enfrentamiento.findMany({
        where: { estatus: "EN_CURSO", competidorAId: { not: null }, competidorBId: { not: null } },
        select: { id: true },
    });
    for (const { id } of pendientes) {
        await intentarResolverEnfrentamiento(id);
    }
}

// Mismo problema que reintentarResolucionesPendientes, pero para el repechaje
// de frontera de corte de Preselección: si se (des)activa un JUEZ mientras
// una categoría está en REPECHAJE_DESEMPATE, nada vuelve a revisar si eso ya
// completó la ronda vigente de los empatados (intentarResolverRepechaje solo
// se dispara al calificar). Se llama junto con reintentarResolucionesPendientes
// cada vez que cambia el estatus `activo` de un JUEZ (ver PATCH /admins/:id).
export async function reintentarRepechajesPendientes(): Promise<void> {
    const categorias = await prisma.categoriaEvento.findMany({
        where: { estatus: "REPECHAJE_DESEMPATE" },
        select: { id: true },
    });
    for (const { id } of categorias) {
        await intentarResolverRepechaje(id);
    }
}

// Suma de un competidor por criterio (Art. 35 del reglamento), entre todos
// los jueces que ya calificaron. Se manda a /pantalla para el desglose que
// aparece bajo cada competidor cuando termina la calificación.
export interface DesglosePuntaje {
    tecnica: number;
    ejecucion: number;
    vocabulario: number;
    musicalidad: number;
    originalidad: number;
}

// Suma los 5 criterios de todos los jueces por competidor, para mostrar el
// puntaje y su desglose en /pantalla. Si el enfrentamiento no tiene
// calificaciones (bye, o resuelto por respaldo manual) devuelve null en vez
// de 0, para no dar a entender que el puntaje fue cero.
async function conPuntajes<T extends { id: string; numeroDesempate: number }>(
    enfrentamientos: T[],
): Promise<
    (T & {
        puntajeA: number | null;
        puntajeB: number | null;
        desgloseA: DesglosePuntaje | null;
        desgloseB: DesglosePuntaje | null;
        // Puntaje con el que empataron en el intento ANTERIOR (numeroDesempate
        // - 1) — solo con esto la pantalla "¡EMPATE!" puede mostrar con
        // cuántos puntos quedaron tablas antes de relanzar la pelea; puntajeA/
        // puntajeB ya están en 0 para el intento nuevo que recién arrancó. Null
        // si esta es la primera vez que se pelean (numeroDesempate === 0).
        puntajeEmpateA: number | null;
        puntajeEmpateB: number | null;
    })[]
> {
    const ids = enfrentamientos.map((e) => e.id);
    if (ids.length === 0) return [];

    // Agrupado también por numeroDesempate: si hubo una ronda de desempate,
    // las calificaciones del intento anterior (ya empatado) siguen en la
    // tabla para historial, pero no deben sumarse junto con las de la ronda
    // vigente — cada enfrentamiento busca su suma con la llave
    // `${id}:${numeroDesempate}` más abajo.
    const sumas = await prisma.calificacionJuez.groupBy({
        by: ["enfrentamientoId", "numeroDesempate"],
        where: { enfrentamientoId: { in: ids } },
        _sum: {
            tecnicaA: true,
            ejecucionA: true,
            vocabularioA: true,
            musicalidadA: true,
            originalidadA: true,
            tecnicaB: true,
            ejecucionB: true,
            vocabularioB: true,
            musicalidadB: true,
            originalidadB: true,
        },
    });
    const mapaSumas = new Map(sumas.map((s) => [`${s.enfrentamientoId}:${s.numeroDesempate}`, s._sum]));

    const sumaTotal = (s: (typeof sumas)[number]["_sum"], lado: "A" | "B") =>
        (s[`tecnica${lado}`] ?? 0) +
        (s[`ejecucion${lado}`] ?? 0) +
        (s[`vocabulario${lado}`] ?? 0) +
        (s[`musicalidad${lado}`] ?? 0) +
        (s[`originalidad${lado}`] ?? 0);

    return enfrentamientos.map((e) => {
        const s = mapaSumas.get(`${e.id}:${e.numeroDesempate}`);

        let puntajeEmpateA: number | null = null;
        let puntajeEmpateB: number | null = null;
        if (e.numeroDesempate > 0) {
            const sAnterior = mapaSumas.get(`${e.id}:${e.numeroDesempate - 1}`);
            if (sAnterior) {
                puntajeEmpateA = sumaTotal(sAnterior, "A");
                puntajeEmpateB = sumaTotal(sAnterior, "B");
            }
        }

        if (!s) return { ...e, puntajeA: null, puntajeB: null, desgloseA: null, desgloseB: null, puntajeEmpateA, puntajeEmpateB };
        const desgloseA: DesglosePuntaje = {
            tecnica: s.tecnicaA ?? 0,
            ejecucion: s.ejecucionA ?? 0,
            vocabulario: s.vocabularioA ?? 0,
            musicalidad: s.musicalidadA ?? 0,
            originalidad: s.originalidadA ?? 0,
        };
        const desgloseB: DesglosePuntaje = {
            tecnica: s.tecnicaB ?? 0,
            ejecucion: s.ejecucionB ?? 0,
            vocabulario: s.vocabularioB ?? 0,
            musicalidad: s.musicalidadB ?? 0,
            originalidad: s.originalidadB ?? 0,
        };
        const puntajeA = desgloseA.tecnica + desgloseA.ejecucion + desgloseA.vocabulario + desgloseA.musicalidad + desgloseA.originalidad;
        const puntajeB = desgloseB.tecnica + desgloseB.ejecucion + desgloseB.vocabulario + desgloseB.musicalidad + desgloseB.originalidad;
        return { ...e, puntajeA, puntajeB, desgloseA, desgloseB, puntajeEmpateA, puntajeEmpateB };
    });
}

export const competenciaRouter = Router();

// Público: la pantalla del evento lee esto sin autenticarse. El panel de
// admin manda ?eventoId= explícito (puede estar viendo un evento que no es
// el ACTIVO, ej. uno en Borrador todavía en configuración); las pantallas
// públicas no mandan nada y se resuelven contra el evento ACTIVO.
competenciaRouter.get("/categorias", async (req, res) => {
    const eventoIdQuery = typeof req.query.eventoId === "string" ? req.query.eventoId : undefined;
    const eventoId = eventoIdQuery ?? (await resolverEventoActivo())?.id;
    if (!eventoId) {
        return res.json({ categorias: [] });
    }

    const categorias = await prisma.categoriaEvento.findMany({
        // Las categorías PUBLICO son solo acceso de público en general, no
        // compiten — no deben aparecer en el panel de Competencia.
        where: { eventoId, tipoParticipacion: "COMPETIDOR" },
        orderBy: { orden: "asc" },
    });

    return res.json({
        categorias: categorias.map((c) => ({
            id: c.id,
            nombre: c.nombre,
            estatus: c.estatus,
            preseleccionDosRondas: c.preseleccionDosRondas,
            usaPreseleccion: c.usaPreseleccion,
        })),
    });
});

competenciaRouter.patch(
    "/categorias/:categoriaId",
    requireRole("SUPER_ADMIN", "STAFF_JUECEO"),
    async (req, res) => {
        const categoriaId = req.params.categoriaId;
        if (typeof categoriaId !== "string") {
            return res.status(400).json({ error: "Falta categoriaId" });
        }
        const categoriaEvento = await prisma.categoriaEvento.findUnique({ where: { id: categoriaId } });
        if (!categoriaEvento) {
            return res.status(404).json({ error: "Categoría desconocida" });
        }

        const parsed = patchCategoriaSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ errors: parsed.error.flatten() });
        }

        // Entrar a PRESELECCION requiere repartir a los competidores entre
        // escenarios — eso solo lo hace POST .../preseleccion/iniciar, no
        // esta PATCH genérica (que no sabría con qué escenarios armar la cola).
        if (parsed.data.estatus === "PRESELECCION") {
            return res.status(400).json({
                error: "Usa POST /categorias/:categoriaId/preseleccion/iniciar para arrancar la preselección.",
            });
        }

        // No dejar que un cambio de estatus a mano regrese a NO_INICIADA si ya
        // existen enfrentamientos: el panel de admin decide qué mostrar
        // (ranking de preselección vs. lista de enfrentamientos) según este
        // campo, así que "retroceder" con un bracket ya armado le esconde al
        // admin el panel de enfrentamientos por completo — incluso con
        // batallas ya EN_CURSO. Para regenerar un bracket hay que borrar los
        // enfrentamientos primero (mismo requisito que ya exigen
        // generar-bracket / generar-top-bracket).
        if (parsed.data.estatus === "NO_INICIADA") {
            const existentes = await prisma.enfrentamiento.count({ where: { categoriaId } });
            if (existentes > 0) {
                return res.status(409).json({
                    error: "Ya existen enfrentamientos para esta categoría. Bórralos antes de regresarla a este estatus.",
                });
            }
        }

        if (parsed.data.preseleccionDosRondas !== undefined && categoriaEvento.estatus !== "NO_INICIADA") {
            return res.status(400).json({
                error: "Esta categoría ya arrancó — 'dos rondas' solo se puede fijar antes de iniciar Preselección.",
            });
        }

        const estado = await prisma.categoriaEvento.update({
            where: { id: categoriaId },
            data: {
                ...(parsed.data.estatus !== undefined ? { estatus: parsed.data.estatus } : {}),
                ...(parsed.data.preseleccionDosRondas !== undefined
                    ? { preseleccionDosRondas: parsed.data.preseleccionDosRondas }
                    : {}),
            },
        });

        return res.json({ estado });
    },
);

// Arranca la fase de Preselección de una categoría: reparte a los
// competidores pagados en lotes proporcionales por orden de registro entre
// los escenarios que tengan al menos un juez activo asignado, y crea la cola
// de turno de cada uno (ver Preselección Paralela Multiescenario). Bloqueado
// si ya hay enfrentamientos, si la categoría no está en NO_INICIADA, o si ya
// hay alguna calificación de preselección registrada (evita reordenar a
// alguien a medio calificar).
competenciaRouter.post(
    "/categorias/:categoriaId/preseleccion/iniciar",
    requireRole("SUPER_ADMIN", "STAFF_JUECEO"),
    async (req, res) => {
        const categoriaId = req.params.categoriaId;
        if (typeof categoriaId !== "string") {
            return res.status(400).json({ error: "Falta categoriaId" });
        }
        const categoriaEvento = await prisma.categoriaEvento.findUnique({ where: { id: categoriaId } });
        if (!categoriaEvento) {
            return res.status(404).json({ error: "Categoría desconocida" });
        }
        if (!categoriaEvento.usaPreseleccion) {
            return res.status(400).json({ error: "Esta categoría no compite, no aplica preselección" });
        }

        if (categoriaEvento.estatus !== "NO_INICIADA") {
            return res.status(409).json({
                error: "Esta categoría ya no está en 'No iniciada'. Regrésala a ese estatus antes de reiniciar la preselección.",
            });
        }
        const existentes = await prisma.enfrentamiento.count({ where: { categoriaId } });
        if (existentes > 0) {
            return res.status(409).json({ error: "Ya existen enfrentamientos para esta categoría." });
        }
        const yaCalificado = await prisma.puntuacionPreseleccion.count({ where: { registration: { categoriaId } } });
        if (yaCalificado > 0) {
            return res.status(409).json({
                error: "Ya hay calificaciones de preselección registradas para esta categoría; no se puede rehacer el reparto.",
            });
        }

        // Solo cuentan los jueces aplicables a ESTA categoría (ver
        // juecesAplicablesCategoria) — si hay una precarga configurada en
        // /admin/competencia, los demás jueces del evento (asignados a otras
        // categorías) ya no bloquean ni se toman en cuenta aquí.
        const aplicables = await juecesAplicablesCategoria(categoriaId);
        if (aplicables.length === 0) {
            return res.status(400).json({ error: "No hay ningún juez activo asignado a esta categoría." });
        }

        const escenariosActivos = await prisma.escenario.findMany({
            where: { eventoId: categoriaEvento.eventoId, activo: true, jueces: { some: { id: { in: aplicables } } } },
            orderBy: { orden: "asc" },
        });
        if (escenariosActivos.length === 0) {
            return res.status(400).json({ error: "No hay escenarios activos con al menos un juez activo asignado." });
        }

        const juecesSinEscenario = await prisma.adminUser.count({
            where: { id: { in: aplicables }, escenarioId: null },
        });
        if (juecesSinEscenario > 0) {
            return res.status(400).json({
                error: `Hay ${juecesSinEscenario} juez(es) activo(s) (de los asignados a esta categoría) sin escenario asignado. Asígnales un escenario antes de iniciar la preselección.`,
            });
        }

        const competidores = await prisma.registration.findMany({
            where: {
                categoriaId,
                estatusPago: "PAGADO",
                estadoAcceso: { in: ESTADOS_ACCESO_ELEGIBLES },
            },
            select: { id: true },
            orderBy: { createdAt: "asc" },
        });
        if (competidores.length === 0) {
            return res
                .status(400)
                .json({ error: "No hay competidores con pago confirmado Y escaneados en la entrada en esta categoría" });
        }

        const lotes = repartirEnLotes(
            competidores.map((c) => c.id),
            escenariosActivos.length,
        );

        await prisma.$transaction([
            ...escenariosActivos
                .map((esc, i) => ({ esc, idsLote: lotes[i] ?? [] }))
                .filter(({ idsLote }) => idsLote.length > 0)
                .map(({ esc, idsLote }) =>
                    prisma.registration.updateMany({
                        where: { id: { in: idsLote } },
                        data: { preseleccionEscenarioId: esc.id, preseleccionNumeroDesempate: 0 },
                    }),
                ),
            prisma.categoriaEvento.update({
                where: { id: categoriaId },
                data: { estatus: "PRESELECCION" },
            }),
        ]);

        const reparto = escenariosActivos.map((esc, i) => ({
            escenarioId: esc.id,
            escenarioNombre: esc.nombre,
            cantidad: (lotes[i] ?? []).length,
        }));

        return res.status(201).json({ estatus: "PRESELECCION", reparto });
    },
);

// Jueces del evento con quiénes de ellos están precargados para calificar
// esta categoría en particular — ver JuezCategoria en schema.prisma y
// juecesAplicablesCategoria arriba. "hayAsignacion" le dice al admin si esta
// categoría ya tiene una precarga propia o si sigue cayendo al
// comportamiento por defecto (todos los jueces activos del evento).
competenciaRouter.get(
    "/categorias/:categoriaId/jueces",
    requireRole("SUPER_ADMIN", "STAFF_JUECEO"),
    async (req, res) => {
        const categoriaId = req.params.categoriaId;
        if (typeof categoriaId !== "string") {
            return res.status(400).json({ error: "Falta categoriaId" });
        }
        const categoriaEvento = await prisma.categoriaEvento.findUnique({ where: { id: categoriaId } });
        if (!categoriaEvento) {
            return res.status(404).json({ error: "Categoría desconocida" });
        }

        const [jueces, asignaciones] = await Promise.all([
            prisma.adminUser.findMany({
                where: { eventoId: categoriaEvento.eventoId, rol: "JUEZ" },
                select: { id: true, nombre: true, correo: true, activo: true },
                orderBy: { nombre: "asc" },
            }),
            prisma.juezCategoria.findMany({ where: { categoriaId }, select: { juezId: true } }),
        ]);
        const asignadosSet = new Set(asignaciones.map((a) => a.juezId));

        return res.json({
            jueces: jueces.map((j) => ({ ...j, asignado: asignadosSet.has(j.id) })),
            hayAsignacion: asignaciones.length > 0,
        });
    },
);

// Reemplaza por completo la precarga de jueces de una categoría. Mandar un
// arreglo vacío borra la precarga (vuelve al comportamiento por defecto:
// todos los jueces activos del evento aplican), no bloquea nada.
competenciaRouter.put("/categorias/:categoriaId/jueces", requireRole("SUPER_ADMIN"), async (req, res) => {
    const categoriaId = req.params.categoriaId;
    if (typeof categoriaId !== "string") {
        return res.status(400).json({ error: "Falta categoriaId" });
    }
    const categoriaEvento = await prisma.categoriaEvento.findUnique({ where: { id: categoriaId } });
    if (!categoriaEvento) {
        return res.status(404).json({ error: "Categoría desconocida" });
    }

    const parsed = z.object({ juezIds: z.array(z.string()) }).safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    await prisma.$transaction([
        prisma.juezCategoria.deleteMany({ where: { categoriaId } }),
        prisma.juezCategoria.createMany({
            data: parsed.data.juezIds.map((juezId) => ({ categoriaId, juezId })),
            skipDuplicates: true,
        }),
    ]);

    return res.json({ ok: true });
});

// Solo staff: roster de competidores con pago confirmado de una categoría,
// para elegir a quién enfrentar al capturar un Enfrentamiento.
competenciaRouter.get("/competidores", requireRole("SUPER_ADMIN", "STAFF_JUECEO"), async (req, res) => {
    const categoriaId = req.query.categoriaId;
    if (typeof categoriaId !== "string") {
        return res.status(400).json({ error: "Falta categoriaId" });
    }

    const competidores = await prisma.registration.findMany({
        where: {
            categoriaId,
            estatusPago: "PAGADO",
            estadoAcceso: { in: ESTADOS_ACCESO_ELEGIBLES },
        },
        select: { id: true, nombreArtistico: true, nombres: true, apellidos: true, competidorId: true },
        orderBy: { nombreArtistico: "asc" },
    });

    return res.json({ competidores });
});

// Solo staff/jueces: competidores pagados de la categoría con su avance de
// calificación de Preselección (cuántos jueces ya lo puntuaron, puntaje total
// acumulado, y si el juez que pregunta ya lo calificó). Se usa tanto para el
// ranking del panel de admin como para la lista de pendientes del juez.
competenciaRouter.get(
    "/preseleccion/participantes",
    requireRole("JUEZ", "SUPER_ADMIN", "STAFF_JUECEO"),
    async (req, res) => {
        const categoriaId = req.query.categoriaId;
        if (typeof categoriaId !== "string") {
            return res.status(400).json({ error: "Falta categoriaId" });
        }
        const escenarioId = req.query.escenarioId;
        if (typeof escenarioId !== "string") {
            return res.status(400).json({ error: "Falta escenarioId" });
        }

        // Un juez que no está en la precarga de esta categoría no debe ver su
        // lista de participantes aunque comparta escenario con quien sí la
        // califica — lista vacía en silencio (no 403: esto se sondea cada
        // pocos segundos desde /admin/jueceo, un error ahí se vería como un
        // banner de error parpadeando sin motivo aparente para el juez).
        if (req.admin!.rol === "JUEZ") {
            const aplicables = await juecesAplicablesCategoria(categoriaId);
            if (!aplicables.includes(req.admin!.id)) {
                return res.json({ participantes: [], dosRondas: false, rondaJuez: 1 });
            }
        }

        const dosRondas = await categoriaUsaDosRondas(categoriaId);

        const participantes = await prisma.registration.findMany({
            where: {
                categoriaId,
                preseleccionEscenarioId: escenarioId,
                estatusPago: "PAGADO",
                estadoAcceso: { in: ESTADOS_ACCESO_ELEGIBLES },
            },
            select: {
                id: true,
                nombreArtistico: true,
                nombres: true,
                apellidos: true,
                competidorId: true,
                fotoUrl: true,
                preseleccionNumeroDesempate: true,
            },
            orderBy: { createdAt: "asc" },
        });
        const ids = participantes.map((p) => p.id);

        // En qué ronda está el juez que pregunta — solo aplica para un JUEZ
        // real (admin/staff no califican, no tienen "ronda vigente" propia).
        const rondaJuez =
            req.admin!.rol === "JUEZ" && dosRondas
                ? await rondaVigentePreseleccionJuez(req.admin!.id, categoriaId, escenarioId)
                : 1;

        const [conteos, juecesActivos, misPuntuaciones] = await Promise.all([
            prisma.puntuacionPreseleccion.groupBy({
                by: ["registrationId", "numeroDesempate"],
                where: { registrationId: { in: ids } },
                _count: { id: true },
                _sum: { tecnica: true, ejecucion: true, vocabulario: true, musicalidad: true, originalidad: true },
            }),
            juecesActivosEnEscenario(escenarioId, categoriaId),
            req.admin!.rol === "JUEZ"
                ? prisma.puntuacionPreseleccion.findMany({
                      where: { juezId: req.admin!.id, registrationId: { in: ids } },
                      select: { registrationId: true, numeroDesempate: true, rondaPreseleccion: true },
                  })
                : Promise.resolve([]),
        ]);

        // Todo escopado a la ronda VIGENTE de cada participante
        // (preseleccionNumeroDesempate): si hubo repechaje, las calificaciones
        // de la ronda anterior (ya resuelta) siguen en la tabla para
        // historial, pero no cuentan para "ya califiqué"/puntaje actual.
        const conteoPorLlave = new Map(conteos.map((c) => [`${c.registrationId}:${c.numeroDesempate}`, c]));
        const numeroDesempatePorId = new Map(participantes.map((p) => [p.id, p.preseleccionNumeroDesempate]));
        // "Ya califiqué" depende además de la ronda vigente del JUEZ cuando
        // la categoría es "dos rondas": terminar la ronda 1 de todos no debe
        // mostrar la lista entera como "ya calificada" — la ronda 2 arranca
        // de cero. En repechaje o categorías de una sola ronda, rondaVigente
        // de cada fila siempre vale 1, mismo comportamiento que antes.
        const yaCalifique = new Set(
            misPuntuaciones
                .filter((c) => {
                    if (c.numeroDesempate !== numeroDesempatePorId.get(c.registrationId)) return false;
                    const rondaVigente = dosRondas && c.numeroDesempate === 0 ? rondaJuez : 1;
                    return c.rondaPreseleccion === rondaVigente;
                })
                .map((c) => c.registrationId),
        );

        const resultado = participantes.map((p) => {
            const c = conteoPorLlave.get(`${p.id}:${p.preseleccionNumeroDesempate}`);
            const s = c?._sum;
            const puntajeTotal = s
                ? (s.tecnica ?? 0) + (s.ejecucion ?? 0) + (s.vocabulario ?? 0) + (s.musicalidad ?? 0) + (s.originalidad ?? 0)
                : null;
            const rondasEsperadas = rondasEsperadasPreseleccion(dosRondas, p.preseleccionNumeroDesempate);
            return {
                id: p.id,
                nombreArtistico: p.nombreArtistico,
                nombres: p.nombres,
                apellidos: p.apellidos,
                competidorId: p.competidorId,
                fotoUrl: p.fotoUrl,
                calificacionesRecibidas: c?._count.id ?? 0,
                calificacionesEsperadas: juecesActivos * rondasEsperadas,
                puntajeTotal,
                yaCalifique: yaCalifique.has(p.id),
                rondaVigente: dosRondas && p.preseleccionNumeroDesempate === 0 ? rondaJuez : 1,
            };
        });

        return res.json({ participantes: resultado, juecesActivos, dosRondas, rondaJuez });
    },
);

// Solo jueces: puntuar individualmente a un participante durante la fase de
// Preselección. No compara A vs B — cada juez puntúa a cada participante una
// sola vez (@@unique en PuntuacionPreseleccion).
competenciaRouter.post("/preseleccion/:registrationId/calificar", requireRole("JUEZ"), async (req, res) => {
    const { registrationId } = req.params;
    if (typeof registrationId !== "string") {
        return res.status(400).json({ error: "Falta registrationId" });
    }

    const registro = await prisma.registration.findUnique({ where: { id: registrationId } });
    if (!registro) {
        return res.status(404).json({ error: "Competidor no encontrado" });
    }
    if (registro.estatusPago !== "PAGADO") {
        return res.status(400).json({ error: "Este competidor no tiene pago confirmado" });
    }
    if (!ESTADOS_ACCESO_ELEGIBLES.includes(registro.estadoAcceso)) {
        return res.status(400).json({ error: "Este competidor no ha sido escaneado en la entrada del evento" });
    }
    // Un juez solo puede calificar a competidores de SU propio escenario
    // (ver AdminUser.escenarioId) — refuerza a nivel API lo que el frontend
    // ya filtra al no mostrarle competidores de otros escenarios.
    if (!registro.preseleccionEscenarioId || registro.preseleccionEscenarioId !== req.admin!.escenarioId) {
        return res.status(403).json({ error: "Este competidor no pertenece a tu escenario" });
    }

    if (!registro.categoriaId) {
        return res.status(400).json({ error: "Este competidor no tiene categoría asignada" });
    }
    const estado = await prisma.categoriaEvento.findUnique({ where: { id: registro.categoriaId } });
    if (estado?.estatus !== "PRESELECCION" && estado?.estatus !== "REPECHAJE_DESEMPATE") {
        return res.status(400).json({ error: "Esta categoría no está en fase de preselección" });
    }

    const aplicables = await juecesAplicablesCategoria(registro.categoriaId);
    if (!aplicables.includes(req.admin!.id)) {
        return res.status(403).json({ error: "No estás asignado para calificar esta categoría" });
    }

    const parsed = puntuacionPreseleccionSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    // La calificación se guarda bajo la ronda VIGENTE del competidor: 0 en
    // preselección normal, o la ronda de repechaje en curso si quedó
    // empatado en la frontera de corte (ver preseleccionNumeroDesempate).
    const numeroDesempate = registro.preseleccionNumeroDesempate;
    // La RONDA (1 o 2, ver PuntuacionPreseleccion.rondaPreseleccion) la
    // decide el servidor, nunca el cliente: en preselección normal de una
    // categoría "dos rondas" es la ronda vigente de ESTE juez (no se
    // desbloquea la 2 hasta terminar la 1 con todo su escenario) — el
    // repechaje y las categorías de una sola ronda siempre califican en 1.
    const rondaPreseleccion =
        numeroDesempate === 0 && estado.preseleccionDosRondas
            ? await rondaVigentePreseleccionJuez(req.admin!.id, registro.categoriaId, registro.preseleccionEscenarioId!)
            : 1;
    try {
        await prisma.puntuacionPreseleccion.create({
            data: { registrationId, juezId: req.admin!.id, numeroDesempate, rondaPreseleccion, ...parsed.data },
        });
    } catch (error: any) {
        if (error.code === "P2002") {
            return res.status(409).json({ error: "Ya calificaste a este participante en esta ronda" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo guardar la calificación" });
    }

    // Si la categoría está resolviendo un empate en la frontera de corte,
    // revisa si con esta calificación ya se completó la ronda vigente de
    // TODOS los empatados — de ser así, recorta de nuevo (puede resolverse y
    // armar el Top Bracket, o lanzar otra ronda extra). intentarResolverRepechaje
    // ya se fija sola si falta alguien por calificar, así que no hace falta
    // calcular "completo" aquí.
    if (estado.estatus === "REPECHAJE_DESEMPATE") {
        await intentarResolverRepechaje(registro.categoriaId);
    }

    return res.status(201).json({ ok: true, rondaPreseleccion });
});

// Cuánto se calificó a un participante de Preselección en UNA ronda puntual
// (0 = preselección normal, N = ronda de repechaje N): suma por criterio
// entre todos los jueces (mismo desglose que ya usa /pantalla para las
// batallas 1v1, ver DesglosePuntaje) + total, o null si nadie lo ha
// calificado todavía en esa ronda.
async function puntajePreseleccion(
    registrationId: string,
    numeroDesempate: number,
): Promise<{ calificacionesRecibidas: number; puntajeTotal: number | null; desglose: DesglosePuntaje | null }> {
    const agg = await prisma.puntuacionPreseleccion.aggregate({
        where: { registrationId, numeroDesempate },
        _count: { id: true },
        _sum: { tecnica: true, ejecucion: true, vocabulario: true, musicalidad: true, originalidad: true },
    });
    if (agg._count.id === 0) {
        return { calificacionesRecibidas: 0, puntajeTotal: null, desglose: null };
    }
    const desglose: DesglosePuntaje = {
        tecnica: agg._sum.tecnica ?? 0,
        ejecucion: agg._sum.ejecucion ?? 0,
        vocabulario: agg._sum.vocabulario ?? 0,
        musicalidad: agg._sum.musicalidad ?? 0,
        originalidad: agg._sum.originalidad ?? 0,
    };
    const puntajeTotal =
        desglose.tecnica + desglose.ejecucion + desglose.vocabulario + desglose.musicalidad + desglose.originalidad;
    return { calificacionesRecibidas: agg._count.id, puntajeTotal, desglose };
}


export interface ResultadoPreseleccionDetallado {
    id: string;
    nombreArtistico: string;
    nombres: string;
    apellidos: string;
    competidorId: string | null;
    fotoUrl: string | null;
    escenarioId: string | null;
    escenarioNombre: string | null;
    numeroDesempate: number;
    calificacionesRecibidas: number;
    juecesActivos: number;
    // Cuántas presentaciones hacen falta en total para "completo": igual a
    // juecesActivos salvo en categorías "dos rondas" (ver
    // rondasEsperadasPreseleccion), donde se duplica mientras la fila siga en
    // preselección normal (numeroDesempate 0).
    calificacionesEsperadas: number;
    puntajeTotal: number | null;
    // Cadena de desempate del reglamento (ver calcularCorte en
    // generar-top-bracket): Musicalidad -> Ejecución -> Originalidad ->
    // Técnica. Se exponen para que /resultados pueda mostrar CON QUÉ se
    // desempató en el límite del corte, en vez de dejar un empate aparente
    // sin explicación.
    musicalidadTotal: number | null;
    ejecucionTotal: number | null;
    originalidadTotal: number | null;
    tecnicaTotal: number | null;
    completo: boolean;
}

// Calcula el ranking completo (todos los pagados, aunque no hayan sido
// calificados todavía) de la fase de Preselección — con puntaje real,
// siempre. Usado por el panel de staff (datos completos en todo momento) y,
// filtrado, por el endpoint público de abajo (ver
// PRIVACIDAD_PUNTAJES_PRESELECCION). Mismo cálculo de puntaje que
// generar-top-bracket, pero sin cortar ni exigir que esté completo — acá
// "completo" es solo un dato más por fila.
async function calcularResultadosPreseleccionDetallados(
    categoriaId: string,
    // true solo para /resultados (ver GET .../preseleccion/resultados): esa
    // vista pública es un listado informativo de QUIÉN SE REGISTRÓ, no la
    // cola real de Preselección — ahí sí debe aparecer todo mundo, se haya
    // presentado o no. /pantalla y /pantalla/tablero (el roster en vivo que
    // guía a los jueces) siguen llamando esta función SIN el flag, para que
    // solo aparezca quién de verdad está en el venue (ver Registration.
    // estadoAcceso / ESTADOS_ACCESO_ELEGIBLES).
    incluirNoEscaneados = false,
): Promise<ResultadoPreseleccionDetallado[]> {
    const dosRondas = await categoriaUsaDosRondas(categoriaId);
    const participantes = await prisma.registration.findMany({
        where: {
            categoriaId,
            estatusPago: "PAGADO",
            ...(incluirNoEscaneados ? {} : { estadoAcceso: { in: ESTADOS_ACCESO_ELEGIBLES } }),
        },
        select: {
            id: true,
            nombreArtistico: true,
            nombres: true,
            apellidos: true,
            competidorId: true,
            fotoUrl: true,
            preseleccionNumeroDesempate: true,
            preseleccionEscenario: { select: { id: true, nombre: true } },
        },
        // Mismo orden que GET /preseleccion/participantes (el que ve cada
        // juez): createdAt asc. Sin esto, el roster público (pantalla/tablero/
        // resultados) salía en el orden "natural" de la tabla (no garantizado,
        // podía cambiar entre consultas) y no coincidía con la lista del
        // juez — confundía a los jueces sobre quién sigue.
        orderBy: { createdAt: "asc" },
    });
    const ids = participantes.map((p) => p.id);
    const sumas = await prisma.puntuacionPreseleccion.groupBy({
        by: ["registrationId", "numeroDesempate"],
        where: { registrationId: { in: ids } },
        _count: { id: true },
        _sum: { tecnica: true, ejecucion: true, vocabulario: true, musicalidad: true, originalidad: true },
    });
    const sumaPorLlave = new Map(sumas.map((s) => [`${s.registrationId}:${s.numeroDesempate}`, s]));

    // "jueces activos" ya no es un solo número global: cada competidor
    // depende de cuántos jueces tiene activos SU escenario. Se cachea por
    // escenario para no repetir el conteo por cada fila.
    const juecesActivosPorEscenario = new Map<string, number>();
    for (const p of participantes) {
        const escenarioId = p.preseleccionEscenario?.id;
        if (escenarioId && !juecesActivosPorEscenario.has(escenarioId)) {
            juecesActivosPorEscenario.set(escenarioId, await juecesActivosEnEscenario(escenarioId, categoriaId));
        }
    }

    const resultados = participantes
        .map((p) => {
            const s = sumaPorLlave.get(`${p.id}:${p.preseleccionNumeroDesempate}`);
            const calificacionesRecibidas = s?._count.id ?? 0;
            const juecesActivos = p.preseleccionEscenario ? juecesActivosPorEscenario.get(p.preseleccionEscenario.id) ?? 0 : 0;
            const calificacionesEsperadas = juecesActivos * rondasEsperadasPreseleccion(dosRondas, p.preseleccionNumeroDesempate);
            const puntajeTotal = s
                ? (s._sum.tecnica ?? 0) +
                  (s._sum.ejecucion ?? 0) +
                  (s._sum.vocabulario ?? 0) +
                  (s._sum.musicalidad ?? 0) +
                  (s._sum.originalidad ?? 0)
                : null;
            const musicalidadTotal = s ? s._sum.musicalidad ?? 0 : null;
            const ejecucionTotal = s ? s._sum.ejecucion ?? 0 : null;
            const originalidadTotal = s ? s._sum.originalidad ?? 0 : null;
            const tecnicaTotal = s ? s._sum.tecnica ?? 0 : null;
            return {
                id: p.id,
                nombreArtistico: p.nombreArtistico,
                nombres: p.nombres,
                apellidos: p.apellidos,
                competidorId: p.competidorId,
                fotoUrl: p.fotoUrl,
                escenarioId: p.preseleccionEscenario?.id ?? null,
                escenarioNombre: p.preseleccionEscenario?.nombre ?? null,
                numeroDesempate: p.preseleccionNumeroDesempate,
                calificacionesRecibidas,
                juecesActivos,
                calificacionesEsperadas,
                puntajeTotal,
                musicalidadTotal,
                ejecucionTotal,
                originalidadTotal,
                tecnicaTotal,
                completo: juecesActivos > 0 && calificacionesRecibidas >= calificacionesEsperadas,
            };
        });
        // Sin reordenar por puntaje acá a propósito: este mismo resultado lo
        // usa tanto el roster en vivo (SecuenciaPreseleccion.tsx/pantalla —
        // necesita el orden de createdAt de la consulta de arriba, igual que
        // el juez) como /resultados (que sí necesita el ranking por puntaje,
        // pero ya lo ordena él mismo en el frontend). Reordenar aquí por
        // puntaje rompía el orden del roster en cuanto empezaban a variar los
        // puntajes — el bug que reportó el cliente.

    return resultados;
}

// Privacidad de calificaciones en filtros: los puntajes de Preselección solo
// se revelan (al público, en /mi-desglose, y en el recorrido de resultados
// de /pantalla) una vez que la categoría YA SALIÓ de PRESELECCION/
// REPECHAJE_DESEMPATE — es decir, que el admin ya generó el Top Bracket (ver
// POST .../generar-top-bracket y resolverCorteOLanzarRepechaje). No basta con
// que todos los jueces ya hayan calificado: si hay empate en la frontera del
// corte, "todos calificados" llega ANTES de que se resuelva el repechaje, y
// mostrar puntajes en esa ventana expondría quiénes están empatados antes de
// tiempo.
async function preseleccionRevelada(categoriaId: string): Promise<boolean> {
    const estado = await prisma.categoriaEvento.findUnique({ where: { id: categoriaId } });
    const estatus = estado?.estatus ?? "NO_INICIADA";
    return estatus !== "PRESELECCION" && estatus !== "REPECHAJE_DESEMPATE";
}

function ocultarPuntajesSiNoRevelado(
    resultados: ResultadoPreseleccionDetallado[],
    revelado: boolean,
): ResultadoPreseleccionDetallado[] {
    if (revelado) return resultados;
    return resultados.map((r) => ({
        ...r,
        puntajeTotal: null,
        musicalidadTotal: null,
        ejecucionTotal: null,
        originalidadTotal: null,
        tecnicaTotal: null,
    }));
}

// Público: la pantalla del evento lee esto sin autenticarse. Ver
// preseleccionRevelada — mientras la categoría sigue en Preselección/
// Repechaje, viaja sin puntajes.
competenciaRouter.get("/categorias/:categoriaId/preseleccion/resultados", async (req, res) => {
    const { categoriaId } = req.params;
    // Solo /resultados (vista pública informativa) manda esto — ver
    // calcularResultadosPreseleccionDetallados.
    const incluirNoEscaneados = req.query.incluirNoEscaneados === "1";

    const [resultados, revelado] = await Promise.all([
        calcularResultadosPreseleccionDetallados(categoriaId, incluirNoEscaneados),
        preseleccionRevelada(categoriaId),
    ]);
    return res.json({ resultados: ocultarPuntajesSiNoRevelado(resultados, revelado) });
});

// Solo staff: mismo ranking que el endpoint público de arriba, pero SIEMPRE
// con los puntajes reales — lo necesita el panel de Admin > Competencia para
// que el staff pueda seguir el avance de la calificación en vivo y decidir
// cuándo ya está todo listo para generar el Top Bracket.
competenciaRouter.get(
    "/categorias/:categoriaId/preseleccion/resultados-staff",
    requireRole("SUPER_ADMIN", "STAFF_JUECEO"),
    async (req, res) => {
        const categoriaId = req.params.categoriaId;
        if (typeof categoriaId !== "string") {
            return res.status(400).json({ error: "Falta categoriaId" });
        }
        const resultados = await calcularResultadosPreseleccionDetallados(categoriaId);
        return res.json({ resultados });
    },
);

// Arma el bracket completo de la ronda 1 al azar a partir de los competidores
// pagados de la categoría. Se bloquea si ya existen enfrentamientos para esa
// categoría (para regenerar hay que borrarlos primero, no se hace aquí).
competenciaRouter.post(
    "/categorias/:categoriaId/generar-bracket",
    requireRole("SUPER_ADMIN", "STAFF_JUECEO"),
    async (req, res) => {
        const categoriaId = req.params.categoriaId;
        if (typeof categoriaId !== "string") {
            return res.status(400).json({ error: "Falta categoriaId" });
        }
        const categoriaEvento = await prisma.categoriaEvento.findUnique({ where: { id: categoriaId } });
        if (!categoriaEvento) {
            return res.status(404).json({ error: "Categoría desconocida" });
        }
        if (!categoriaEvento.usaPreseleccion) {
            return res.status(400).json({ error: "Esta categoría no compite, no aplica generar bracket" });
        }

        if (categoriaEvento.estatus === "PRESELECCION" || categoriaEvento.estatus === "REPECHAJE_DESEMPATE") {
            return res.status(400).json({
                error: "Esta categoría está en preselección. Usa 'Generar Top Bracket' en vez del sorteo directo.",
            });
        }

        const existentes = await prisma.enfrentamiento.count({ where: { categoriaId } });
        if (existentes > 0) {
            return res.status(409).json({
                error: "Ya existen enfrentamientos para esta categoría. Bórralos antes de regenerar el bracket.",
            });
        }

        const competidores = await prisma.registration.findMany({
            where: {
                categoriaId,
                estatusPago: "PAGADO",
                estadoAcceso: { in: ESTADOS_ACCESO_ELEGIBLES },
            },
            select: { id: true },
        });
        if (competidores.length < 2) {
            return res
                .status(400)
                .json({ error: "Se necesitan al menos 2 competidores con pago confirmado Y escaneados en la entrada" });
        }

        const totalRondas = totalRondasParaParticipantes(competidores.length);
        const filas = filasParaRonda(
            categoriaId,
            categoriaEvento.eventoId,
            1,
            nombreRonda(1, totalRondas),
            competidores.map((c) => c.id),
            emparejarAleatorio,
        );

        // En una sola transacción: si el proceso se interrumpe entre las dos
        // escrituras (ej. crash, redeploy, hot-reload en dev), sin esto se
        // podían quedar los enfrentamientos creados pero la categoría
        // atascada en un estatus viejo — le pasó justo a BGIRLS en pruebas
        // (el bracket ya existía pero el estatus se quedó en PRESELECCION,
        // escondiéndole al admin el panel de enfrentamientos por completo).
        await prisma.$transaction([
            prisma.enfrentamiento.createMany({ data: filas }),
            prisma.categoriaEvento.update({
                where: { id: categoriaId },
                data: { estatus: "EN_CURSO", totalRondas },
            }),
        ]);

        const creados = await prisma.enfrentamiento.findMany({
            where: { categoriaId, rondaNumero: 1 },
            include: { competidorA: COMPETIDOR_SELECT, competidorB: COMPETIDOR_SELECT, ganador: COMPETIDOR_SELECT },
            orderBy: { orden: "asc" },
        });

        return res.status(201).json({ enfrentamientos: creados });
    },
);

interface RankingPreseleccion {
    id: string;
    nombre: string;
    puntajeTotal: number;
    // Cadena de desempate del reglamento, en este orden: Musicalidad ->
    // Ejecución -> Originalidad -> Técnica (Vocabulario queda fuera, no es
    // criterio de desempate). Ver calcularCorte.
    musicalidadTotal: number;
    ejecucionTotal: number;
    originalidadTotal: number;
    tecnicaTotal: number;
    escenarioId: string | null;
    // Último recurso, fuera de la frontera del corte (ahí sí se lanza
    // REPECHAJE_DESEMPATE si hasta la cadena completa de criterios sigue
    // exactamente igual, ver calcularCorte) — sin esto el orden entre
    // quienes ya agotaron toda la cadena sería arbitrario (orden de la
    // consulta a la base).
    presentadoEn: Date;
}

interface FaltantePreseleccion {
    id: string;
    nombre: string;
    calificacionesRecibidas: number;
    juecesActivos: number;
    // Ver calificacionesEsperadas en ResultadoPreseleccionDetallado: igual a
    // juecesActivos salvo en categorías "dos rondas" en preselección normal.
    calificacionesEsperadas: number;
}

// Rankea a los competidores pagados de una categoría por su puntaje
// acumulado en la ronda VIGENTE de cada quien (preseleccionNumeroDesempate —
// 0 en preselección normal, o su ronda de repechaje en curso). Devuelve
// también quiénes todavía no tienen calificación completa (de TODOS los
// jueces activos de SU escenario) — si un competidor quedó en un escenario
// sin ningún juez activo, cuenta como "faltante" (0 jueces activos nunca se
// puede completar).
async function calcularRankingPreseleccion(
    categoriaId: string,
): Promise<{ ranking: RankingPreseleccion[]; faltantes: FaltantePreseleccion[] } | { error: string }> {
    const dosRondas = await categoriaUsaDosRondas(categoriaId);
    const competidores = await prisma.registration.findMany({
        where: {
            categoriaId,
            estatusPago: "PAGADO",
            estadoAcceso: { in: ESTADOS_ACCESO_ELEGIBLES },
        },
        select: {
            id: true,
            nombreArtistico: true,
            nombres: true,
            apellidos: true,
            preseleccionEscenarioId: true,
            preseleccionNumeroDesempate: true,
            createdAt: true,
        },
    });
    if (competidores.length < MINIMO_PRESELECCION) {
        return {
            error: `Se necesitan al menos ${MINIMO_PRESELECCION} competidores con pago confirmado Y escaneados en la entrada para usar preselección; para categorías más chicas usa "Generar bracket" directo.`,
        };
    }

    const ids = competidores.map((c) => c.id);
    const sumas = await prisma.puntuacionPreseleccion.groupBy({
        by: ["registrationId", "numeroDesempate"],
        where: { registrationId: { in: ids } },
        _count: { id: true },
        _sum: { tecnica: true, ejecucion: true, vocabulario: true, musicalidad: true, originalidad: true },
    });
    const sumaPorLlave = new Map(sumas.map((s) => [`${s.registrationId}:${s.numeroDesempate}`, s]));

    const juecesActivosPorEscenario = new Map<string, number>();
    for (const c of competidores) {
        if (c.preseleccionEscenarioId && !juecesActivosPorEscenario.has(c.preseleccionEscenarioId)) {
            juecesActivosPorEscenario.set(
                c.preseleccionEscenarioId,
                await juecesActivosEnEscenario(c.preseleccionEscenarioId, categoriaId),
            );
        }
    }

    const faltantes: FaltantePreseleccion[] = [];
    const ranking: RankingPreseleccion[] = [];
    for (const c of competidores) {
        const nombre = c.nombreArtistico || `${c.nombres} ${c.apellidos}`;
        const juecesActivos = c.preseleccionEscenarioId ? juecesActivosPorEscenario.get(c.preseleccionEscenarioId) ?? 0 : 0;
        const s = sumaPorLlave.get(`${c.id}:${c.preseleccionNumeroDesempate}`);
        const calificacionesRecibidas = s?._count.id ?? 0;
        const calificacionesEsperadas = juecesActivos * rondasEsperadasPreseleccion(dosRondas, c.preseleccionNumeroDesempate);
        if (juecesActivos === 0 || calificacionesRecibidas < calificacionesEsperadas) {
            faltantes.push({ id: c.id, nombre, calificacionesRecibidas, juecesActivos, calificacionesEsperadas });
            continue;
        }
        const puntajeTotal =
            (s!._sum.tecnica ?? 0) + (s!._sum.ejecucion ?? 0) + (s!._sum.vocabulario ?? 0) + (s!._sum.musicalidad ?? 0) + (s!._sum.originalidad ?? 0);
        ranking.push({
            id: c.id,
            nombre,
            puntajeTotal,
            musicalidadTotal: s!._sum.musicalidad ?? 0,
            ejecucionTotal: s!._sum.ejecucion ?? 0,
            originalidadTotal: s!._sum.originalidad ?? 0,
            tecnicaTotal: s!._sum.tecnica ?? 0,
            escenarioId: c.preseleccionEscenarioId,
            presentadoEn: c.createdAt,
        });
    }
    // Cadena de desempate del reglamento: puntaje total -> Musicalidad ->
    // Ejecución -> Originalidad -> Técnica -> orden de registro (último
    // recurso, no dispara repechaje por sí solo, ver calcularCorte).
    ranking.sort(
        (a, b) =>
            b.puntajeTotal - a.puntajeTotal ||
            b.musicalidadTotal - a.musicalidadTotal ||
            b.ejecucionTotal - a.ejecucionTotal ||
            b.originalidadTotal - a.originalidadTotal ||
            b.tecnicaTotal - a.tecnicaTotal ||
            a.presentadoEn.getTime() - b.presentadoEn.getTime(),
    );

    return { ranking, faltantes };
}

interface ResultadoCorte {
    topN: number;
    idsCorte: string[];
    empatados: { id: string; nombre: string; puntajeTotal: number }[];
}

// Corta el ranking ya ordenado al Top N (tamaño fijo por rango de competidores
// calificados, ver tamanoTopBracketPreseleccion). Si el último lugar que
// clasifica empata con alguien fuera del corte en TODA la cadena de
// desempate del reglamento (puntaje total, Musicalidad, Ejecución,
// Originalidad y Técnica — Vocabulario no cuenta), devuelve la lista de
// empatados sin cortar — el orden entre ellos sería arbitrario (orden de
// llegada, no del reglamento), así que se manda a una batalla adicional en
// el mismo escenario (ver REPECHAJE_DESEMPATE) en vez de decidir a ciegas.
function calcularCorte(ranking: RankingPreseleccion[]): ResultadoCorte | { error: string } {
    const topN = tamanoTopBracketPreseleccion(ranking.length);
    if (!topN) {
        return { error: `Se necesitan al menos ${MINIMO_PRESELECCION} competidores calificados para cortar un Top Bracket` };
    }

    const limite = ranking[topN - 1]!;
    const empatados = ranking.filter(
        (r, i) =>
            i >= topN - 1 &&
            r.puntajeTotal === limite.puntajeTotal &&
            r.musicalidadTotal === limite.musicalidadTotal &&
            r.ejecucionTotal === limite.ejecucionTotal &&
            r.originalidadTotal === limite.originalidadTotal &&
            r.tecnicaTotal === limite.tecnicaTotal,
    );

    if (empatados.length > 1) {
        return { topN, idsCorte: [], empatados: empatados.map((e) => ({ id: e.id, nombre: e.nombre, puntajeTotal: e.puntajeTotal })) };
    }
    return { topN, idsCorte: ranking.slice(0, topN).map((r) => r.id), empatados: [] };
}

type ResultadoRankingYCorte =
    | { tipo: "bracket"; enfrentamientos: unknown[]; ranking: (RankingPreseleccion & { clasificado: boolean })[]; cortadosEn: number; totalCalificados: number }
    | { tipo: "repechaje"; empatados: { id: string; nombre: string; puntajeTotal: number }[] }
    | { tipo: "error"; status: number; error: string; faltantes?: FaltantePreseleccion[] };

// Núcleo compartido por POST .../generar-top-bracket (primer intento) y por
// intentarResolverRepechaje (cuando se completa una ronda extra de
// desempate): calcula el ranking vigente y corta al Top N. Si hay empate en
// la frontera, lanza (o relanza) automáticamente la ronda extra —
// REPECHAJE_DESEMPATE — en vez de bloquear para que el admin elija a mano.
// Si no hay empate, arma el Top Bracket con seeding estándar de torneo
// (emparejarConSiembra) y pasa la categoría a EN_CURSO.
async function resolverCorteOLanzarRepechaje(categoriaId: string): Promise<ResultadoRankingYCorte> {
    const categoriaEvento = await prisma.categoriaEvento.findUniqueOrThrow({ where: { id: categoriaId } });
    const resultadoRanking = await calcularRankingPreseleccion(categoriaId);
    if ("error" in resultadoRanking) {
        return { tipo: "error", status: 400, error: resultadoRanking.error };
    }
    if (resultadoRanking.faltantes.length > 0) {
        return {
            tipo: "error",
            status: 409,
            error: "Todavía faltan calificaciones de preselección para poder generar el Top Bracket",
            faltantes: resultadoRanking.faltantes,
        };
    }

    const corte = calcularCorte(resultadoRanking.ranking);
    if ("error" in corte) {
        return { tipo: "error", status: 400, error: corte.error };
    }

    if (corte.empatados.length > 0) {
        const idsEmpatados = corte.empatados.map((e) => e.id);
        const escenariosInvolucrados = [
            ...new Set(
                resultadoRanking.ranking
                    .filter((r) => idsEmpatados.includes(r.id))
                    .map((r) => r.escenarioId)
                    .filter((id): id is string => !!id),
            ),
        ];

        // Escenarios en paralelo: consolida a TODOS los empatados en un solo
        // escenario (el de menor `orden` entre los escenarios de donde ya
        // venían) en vez de dejarlos repartidos entre 2-3, para que los
        // jueces de un solo escenario los recalifiquen a todos.
        const escenariosOrdenados = await prisma.escenario.findMany({
            where: { id: { in: escenariosInvolucrados } },
            orderBy: { orden: "asc" },
            select: { id: true },
        });
        const escenarioDestino = escenariosOrdenados[0]!.id;

        await prisma.registration.updateMany({
            where: { id: { in: idsEmpatados } },
            data: { preseleccionNumeroDesempate: { increment: 1 }, preseleccionEscenarioId: escenarioDestino },
        });
        await prisma.categoriaEvento.update({
            where: { id: categoriaId },
            data: { estatus: "REPECHAJE_DESEMPATE" },
        });

        return { tipo: "repechaje", empatados: corte.empatados };
    }

    const totalRondas = totalRondasParaParticipantes(corte.topN);
    const filas = filasParaRonda(
        categoriaId,
        categoriaEvento.eventoId,
        1,
        nombreRonda(1, totalRondas),
        corte.idsCorte,
        emparejarConSiembra,
    );

    // Misma razón que en /generar-bracket: una sola transacción evita que
    // una interrupción a mitad de camino deje los enfrentamientos creados
    // con la categoría atascada en PRESELECCION/REPECHAJE_DESEMPATE.
    await prisma.$transaction([
        prisma.enfrentamiento.createMany({ data: filas }),
        prisma.categoriaEvento.update({ where: { id: categoriaId }, data: { estatus: "EN_CURSO", totalRondas } }),
    ]);

    const creados = await prisma.enfrentamiento.findMany({
        where: { categoriaId, rondaNumero: 1 },
        include: { competidorA: COMPETIDOR_SELECT, competidorB: COMPETIDOR_SELECT, ganador: COMPETIDOR_SELECT },
        orderBy: { orden: "asc" },
    });

    const idsCorteSet = new Set(corte.idsCorte);
    return {
        tipo: "bracket",
        enfrentamientos: creados,
        ranking: resultadoRanking.ranking.map((r) => ({ ...r, clasificado: idsCorteSet.has(r.id) })),
        cortadosEn: corte.topN,
        totalCalificados: resultadoRanking.ranking.length,
    };
}

// Se llama tras cada calificación de preselección mientras la categoría está
// en REPECHAJE_DESEMPATE (ver POST /preseleccion/:registrationId/calificar).
// Si TODOS los competidores actualmente empatados (preseleccionNumeroDesempate
// > 0) ya tienen su ronda vigente completa por los jueces de su propio
// escenario, vuelve a intentar el corte — automático, sin que el admin tenga
// que volver a apretar ningún botón. Si sigue empatado, resolverCorteOLanzarRepechaje
// ya se encarga de lanzar otra ronda extra ("hasta que desempaten", mismo
// patrón que la fase 1v1).
async function intentarResolverRepechaje(categoriaId: string): Promise<void> {
    const empatados = await prisma.registration.findMany({
        where: {
            categoriaId,
            preseleccionNumeroDesempate: { gt: 0 },
            estatusPago: "PAGADO",
            estadoAcceso: { in: ESTADOS_ACCESO_ELEGIBLES },
        },
        select: { id: true, preseleccionEscenarioId: true, preseleccionNumeroDesempate: true },
    });
    if (empatados.length === 0) return;

    for (const c of empatados) {
        const juecesActivos = c.preseleccionEscenarioId ? await juecesActivosEnEscenario(c.preseleccionEscenarioId, categoriaId) : 0;
        const { calificacionesRecibidas } = await puntajePreseleccion(c.id, c.preseleccionNumeroDesempate);
        if (juecesActivos === 0 || calificacionesRecibidas < juecesActivos) return;
    }

    const resultado = await resolverCorteOLanzarRepechaje(categoriaId);
    if (resultado.tipo === "error") {
        console.error(`No se pudo resolver el repechaje de preselección de ${categoriaId}: ${resultado.error}`);
    }
}

// Cierra la fase de Preselección: rankea a los competidores pagados por su
// puntaje acumulado entre jueces, corta automáticamente al Top N (tamaño fijo
// por rango de competidores calificados, ver tamanoTopBracketPreseleccion) y
// arma la ronda 1 con seeding estándar de torneo (mejor puntaje vs peor
// puntaje) usando emparejarConSiembra. Si
// hay empate exacto en la frontera del corte, lanza automáticamente una
// ronda extra de repechaje en vez de bloquear (ver resolverCorteOLanzarRepechaje).
competenciaRouter.post(
    "/categorias/:categoriaId/generar-top-bracket",
    requireRole("SUPER_ADMIN", "STAFF_JUECEO"),
    async (req, res) => {
        const categoriaId = req.params.categoriaId;
        if (typeof categoriaId !== "string") {
            return res.status(400).json({ error: "Falta categoriaId" });
        }
        const categoriaEvento = await prisma.categoriaEvento.findUnique({ where: { id: categoriaId } });
        if (!categoriaEvento) {
            return res.status(404).json({ error: "Categoría desconocida" });
        }
        if (!categoriaEvento.usaPreseleccion) {
            return res.status(400).json({ error: "Esta categoría no compite, no aplica generar bracket" });
        }

        if (categoriaEvento.estatus !== "PRESELECCION") {
            return res.status(400).json({ error: "Esta categoría no está en fase de preselección" });
        }

        const existentes = await prisma.enfrentamiento.count({ where: { categoriaId } });
        if (existentes > 0) {
            return res.status(409).json({
                error: "Ya existen enfrentamientos para esta categoría. Bórralos antes de regenerar el bracket.",
            });
        }

        const resultado = await resolverCorteOLanzarRepechaje(categoriaId);
        if (resultado.tipo === "error") {
            return res.status(resultado.status).json({ error: resultado.error, faltantes: resultado.faltantes });
        }
        if (resultado.tipo === "repechaje") {
            return res.status(202).json({ estatus: "REPECHAJE_DESEMPATE", empatados: resultado.empatados });
        }
        return res.status(201).json({
            enfrentamientos: resultado.enfrentamientos,
            ranking: resultado.ranking,
            cortadosEn: resultado.cortadosEn,
            totalCalificados: resultado.totalCalificados,
        });
    },
);

// Público: la pantalla del evento y /resultados leen esto sin autenticarse.
// Manda el puntaje TOTAL de cada lado (ej. 40 vs 45) pero NUNCA el desglose
// por rubro — ver Consulta individual de desglose: ese detalle es exclusivo
// de cada competidor desde /mi-desglose, no debe poder bajarse de ningún
// endpoint público, ni siquiera uno que la pantalla ya no renderiza.
competenciaRouter.get("/enfrentamientos", async (req, res) => {
    const categoriaId = req.query.categoriaId;
    if (categoriaId !== undefined && typeof categoriaId !== "string") {
        return res.status(400).json({ error: "categoriaId inválido" });
    }

    const eventoActivo = await resolverEventoActivo();
    if (!eventoActivo) {
        return res.json({ enfrentamientos: [] });
    }

    const enfrentamientos = await prisma.enfrentamiento.findMany({
        where: { eventoId: eventoActivo.id, ...(categoriaId ? { categoriaId } : {}) },
        include: { competidorA: COMPETIDOR_SELECT, competidorB: COMPETIDOR_SELECT, ganador: COMPETIDOR_SELECT },
        orderBy: [{ categoriaId: "asc" }, { orden: "asc" }],
    });

    const conPuntaje = await conPuntajes(enfrentamientos);
    const sinDesglose = conPuntaje.map(({ desgloseA, desgloseB, ...resto }) => resto);
    return res.json({ enfrentamientos: sinDesglose });
});

// Solo staff/jueces: las batallas activas ahora mismo (estatus EN_CURSO), con
// cuántos jueces ya calificaron cada una y si el juez que pregunta ya lo hizo
// — así su pantalla sabe si mostrar el formulario o "esperando a los demás".
competenciaRouter.get(
    "/enfrentamientos/en-curso",
    requireRole("JUEZ", "SUPER_ADMIN", "STAFF_JUECEO"),
    async (req, res) => {
        const eventoActivo = await resolverEventoActivo();
        if (!eventoActivo) {
            return res.json({ enfrentamientos: [] });
        }

        const todos = await prisma.enfrentamiento.findMany({
            where: { eventoId: eventoActivo.id, estatus: "EN_CURSO" },
            include: { competidorA: COMPETIDOR_SELECT, competidorB: COMPETIDOR_SELECT, ganador: COMPETIDOR_SELECT },
            orderBy: [{ categoriaId: "asc" }, { orden: "asc" }],
        });

        // Jueces aplicables por categoría (ver juecesAplicablesCategoria): un
        // JUEZ solo ve/cuenta para las categorías a las que está asignado (o
        // todas, si esa categoría no tiene ninguna asignación configurada) —
        // ya no hace falta desactivarlo a mano para que "no le toque" una
        // categoría que no es la suya.
        const categoriaIds = [...new Set(todos.map((e) => e.categoriaId).filter((id): id is string => !!id))];
        const aplicablesPorCategoria = new Map<string, string[]>(
            await Promise.all(
                categoriaIds.map(async (categoriaId) => [categoriaId, await juecesAplicablesCategoria(categoriaId)] as const),
            ),
        );
        const aplicablesSinCategoria = await juecesAplicablesCategoria(null, eventoActivo.id);
        const aplicablesDe = (e: (typeof todos)[number]) =>
            e.categoriaId ? (aplicablesPorCategoria.get(e.categoriaId) ?? []) : aplicablesSinCategoria;

        const juezId = req.admin!.id;
        const esJuez = req.admin!.rol === "JUEZ";
        const enfrentamientos = esJuez ? todos.filter((e) => aplicablesDe(e).includes(juezId)) : todos;

        const ids = enfrentamientos.map((e) => e.id);
        const numeroDesempatePorId = new Map(enfrentamientos.map((e) => [e.id, e.numeroDesempate]));

        const [misCalificaciones, conteos] = await Promise.all([
            prisma.calificacionJuez.findMany({
                where: { juezId, enfrentamientoId: { in: ids } },
                select: { enfrentamientoId: true, numeroDesempate: true },
            }),
            prisma.calificacionJuez.groupBy({
                by: ["enfrentamientoId", "numeroDesempate"],
                where: { enfrentamientoId: { in: ids } },
                _count: { id: true },
            }),
        ]);

        // Ambos filtrados a la ronda de desempate VIGENTE de cada
        // enfrentamiento — si hubo una ronda de desempate, un juez que ya
        // había calificado el intento anterior (ya empatado) debe volver a
        // ver el formulario, no "ya calificaste".
        const yaCalifique = new Set(
            misCalificaciones
                .filter((c) => c.numeroDesempate === numeroDesempatePorId.get(c.enfrentamientoId))
                .map((c) => c.enfrentamientoId),
        );
        const conteoPorId = new Map(
            conteos
                .filter((c) => c.numeroDesempate === numeroDesempatePorId.get(c.enfrentamientoId))
                .map((c) => [c.enfrentamientoId, c._count.id]),
        );

        const resultado = enfrentamientos.map((e) => ({
            ...e,
            yaCalifique: yaCalifique.has(e.id),
            calificacionesRecibidas: conteoPorId.get(e.id) ?? 0,
            juecesActivos: aplicablesDe(e).length,
        }));

        return res.json({ enfrentamientos: resultado });
    },
);

// Solo jueces: calificar una batalla en curso. Si con esta calificación ya
// respondieron todos los jueces activos, resuelve el ganador (o lanza una
// ronda de desempate si empatan, ver intentarResolverEnfrentamiento).
competenciaRouter.post("/enfrentamientos/:id/calificar", requireRole("JUEZ"), async (req, res) => {
    const { id } = req.params;
    if (typeof id !== "string") {
        return res.status(400).json({ error: "Falta id" });
    }

    const enfrentamiento = await prisma.enfrentamiento.findUnique({ where: { id } });
    if (!enfrentamiento) {
        return res.status(404).json({ error: "Enfrentamiento no encontrado" });
    }
    if (enfrentamiento.estatus !== "EN_CURSO") {
        return res.status(400).json({ error: "Esta batalla no está en curso" });
    }
    if (!enfrentamiento.competidorAId || !enfrentamiento.competidorBId) {
        return res.status(400).json({ error: "Esta batalla no tiene dos competidores (¿es un bye?)" });
    }

    const aplicables = await juecesAplicablesCategoria(enfrentamiento.categoriaId, enfrentamiento.eventoId);
    if (!aplicables.includes(req.admin!.id)) {
        return res.status(403).json({ error: "No estás asignado para calificar esta categoría" });
    }

    const parsed = calificarSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    try {
        await prisma.calificacionJuez.create({
            data: {
                enfrentamientoId: id,
                juezId: req.admin!.id,
                numeroDesempate: enfrentamiento.numeroDesempate,
                ...parsed.data,
            },
        });
    } catch (error: any) {
        if (error.code === "P2002") {
            return res.status(409).json({ error: "Ya calificaste esta batalla" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo guardar la calificación" });
    }

    const resultado = await intentarResolverEnfrentamiento(id);
    return res.status(201).json(resultado);
});

competenciaRouter.post("/enfrentamientos", requireRole("SUPER_ADMIN", "STAFF_JUECEO"), async (req, res) => {
    const parsed = crearEnfrentamientoSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    const categoriaEvento = await prisma.categoriaEvento.findUnique({ where: { id: parsed.data.categoriaId } });
    if (!categoriaEvento) {
        return res.status(404).json({ error: "Categoría desconocida" });
    }

    const enfrentamiento = await prisma.enfrentamiento.create({
        data: { ...sinIndefinidos(parsed.data), eventoId: categoriaEvento.eventoId },
        include: { competidorA: COMPETIDOR_SELECT, competidorB: COMPETIDOR_SELECT, ganador: COMPETIDOR_SELECT },
    });

    return res.status(201).json({ enfrentamiento });
});

// Solo SUPER_ADMIN: es quien controla las pantallas en vivo durante el
// evento y puede cortar el turno de un competidor antes de que se agote el
// tiempo (ej. terminó a los 45s de un turno de 60s), para que pase el
// contrincante sin esperar el resto del cronómetro. Ver
// frontend/src/app/pantalla/SecuenciaBatalla.tsx para cómo se usa el timestamp.
competenciaRouter.post("/enfrentamientos/:id/cortar-turno", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { id } = req.params;
    if (typeof id !== "string") {
        return res.status(400).json({ error: "Falta id" });
    }
    const turno = req.body?.turno;
    if (turno !== "A" && turno !== "B") {
        return res.status(400).json({ error: "turno debe ser 'A' o 'B'" });
    }

    const enfrentamiento = await prisma.enfrentamiento.findUnique({ where: { id } });
    if (!enfrentamiento) {
        return res.status(404).json({ error: "Enfrentamiento no encontrado" });
    }
    if (enfrentamiento.estatus !== "EN_CURSO") {
        return res.status(400).json({ error: "Esta batalla no está en curso" });
    }

    // No se bloquea si ya había un corte previo: en Semifinal/Final
    // (rondasBaile 2-3) el mismo lado (A o B) presenta varias vueltas
    // seguidas, y el staff debe poder cortar CADA vuelta por separado. Este
    // campo es un solo timestamp por lado (no uno por vuelta) a propósito —
    // calcularLimites en frontend/src/app/pantalla/SecuenciaBatalla.tsx le
    // asigna el corte a la vuelta cuya ventana (sin cortar) lo contiene, así
    // que sobreescribirlo con el corte más reciente es lo correcto: la
    // vuelta ya resuelta no necesita su valor viejo, y el botón "Finalizar
    // rondas de baile" sigue disponible como respaldo si hace falta.
    const campo = turno === "A" ? "turnoACortadoEn" : "turnoBCortadoEn";

    const actualizado = await prisma.enfrentamiento.update({
        where: { id },
        data: { [campo]: new Date() },
        include: { competidorA: COMPETIDOR_SELECT, competidorB: COMPETIDOR_SELECT, ganador: COMPETIDOR_SELECT },
    });

    return res.json({ enfrentamiento: actualizado });
});

// Solo SUPER_ADMIN: marca que YA terminaron de bailar las dos partes en
// TODAS las vueltas de este intento (una Final llega a tener hasta 3) y
// habilita de inmediato el envío de calificación de los jueces, sin esperar
// el tiempo nominal completo — arregla el error donde cortar un turno no
// acortaba la espera real de los jueces (ver iniciadoEn en schema.prisma).
// Si nunca se usa este botón, el sistema sigue funcionando igual que antes:
// los jueces pueden enviar en cuanto se agota el tiempo nominal de la última
// vuelta.
competenciaRouter.post("/enfrentamientos/:id/finalizar-baile", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { id } = req.params;
    if (typeof id !== "string") {
        return res.status(400).json({ error: "Falta id" });
    }

    const enfrentamiento = await prisma.enfrentamiento.findUnique({ where: { id } });
    if (!enfrentamiento) {
        return res.status(404).json({ error: "Enfrentamiento no encontrado" });
    }
    if (enfrentamiento.estatus !== "EN_CURSO") {
        return res.status(400).json({ error: "Esta batalla no está en curso" });
    }
    if (enfrentamiento.bailesFinalizadosEn) {
        return res.status(409).json({ error: "Ya se marcaron las rondas de baile como finalizadas" });
    }

    const actualizado = await prisma.enfrentamiento.update({
        where: { id },
        data: { bailesFinalizadosEn: new Date() },
        include: { competidorA: COMPETIDOR_SELECT, competidorB: COMPETIDOR_SELECT, ganador: COMPETIDOR_SELECT },
    });

    return res.json({ enfrentamiento: actualizado });
});

// Solo SUPER_ADMIN: pausa técnica (ej. falla de sonido) — congela el
// cronómetro en vivo de /pantalla y de Competencia a la mitad de la batalla
// sin perder en qué punto iba. Ver pausadoEn/pausaAcumuladaMs en
// schema.prisma y calcularLimites en frontend/src/app/pantalla/SecuenciaBatalla.tsx.
competenciaRouter.post("/enfrentamientos/:id/pausar", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { id } = req.params;
    if (typeof id !== "string") {
        return res.status(400).json({ error: "Falta id" });
    }

    const enfrentamiento = await prisma.enfrentamiento.findUnique({ where: { id } });
    if (!enfrentamiento) {
        return res.status(404).json({ error: "Enfrentamiento no encontrado" });
    }
    if (enfrentamiento.estatus !== "EN_CURSO") {
        return res.status(400).json({ error: "Esta batalla no está en curso" });
    }
    if (enfrentamiento.pausadoEn) {
        return res.status(409).json({ error: "Esta batalla ya está pausada" });
    }

    const actualizado = await prisma.enfrentamiento.update({
        where: { id },
        data: { pausadoEn: new Date() },
        include: { competidorA: COMPETIDOR_SELECT, competidorB: COMPETIDOR_SELECT, ganador: COMPETIDOR_SELECT },
    });

    return res.json({ enfrentamiento: actualizado });
});

// Solo SUPER_ADMIN: reanuda una batalla pausada — suma la duración real de
// la pausa a pausaAcumuladaMs (se resta del tiempo transcurrido en
// calcularLimites) y limpia pausadoEn.
competenciaRouter.post("/enfrentamientos/:id/reanudar", requireRole("SUPER_ADMIN"), async (req, res) => {
    const { id } = req.params;
    if (typeof id !== "string") {
        return res.status(400).json({ error: "Falta id" });
    }

    const enfrentamiento = await prisma.enfrentamiento.findUnique({ where: { id } });
    if (!enfrentamiento) {
        return res.status(404).json({ error: "Enfrentamiento no encontrado" });
    }
    if (!enfrentamiento.pausadoEn) {
        return res.status(400).json({ error: "Esta batalla no está pausada" });
    }

    const duracionPausaMs = Date.now() - enfrentamiento.pausadoEn.getTime();
    const actualizado = await prisma.enfrentamiento.update({
        where: { id },
        data: {
            pausadoEn: null,
            pausaAcumuladaMs: enfrentamiento.pausaAcumuladaMs + Math.max(0, duracionPausaMs),
        },
        include: { competidorA: COMPETIDOR_SELECT, competidorB: COMPETIDOR_SELECT, ganador: COMPETIDOR_SELECT },
    });

    return res.json({ enfrentamiento: actualizado });
});

competenciaRouter.patch("/enfrentamientos/:id", requireRole("SUPER_ADMIN", "STAFF_JUECEO"), async (req, res) => {
    const { id } = req.params;
    if (typeof id !== "string") {
        return res.status(400).json({ error: "Falta id" });
    }

    const parsed = editarEnfrentamientoSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ errors: parsed.error.flatten() });
    }

    try {
        // Referencia fija de tiempo para calcularLimites en el frontend — a
        // diferencia de updatedAt, no se mueve al cortar un turno después.
        const data = { ...sinIndefinidos(parsed.data), ...(parsed.data.estatus === "EN_CURSO" ? { iniciadoEn: new Date() } : {}) };

        const enfrentamiento = await prisma.enfrentamiento.update({
            where: { id },
            data,
            include: { competidorA: COMPETIDOR_SELECT, competidorB: COMPETIDOR_SELECT, ganador: COMPETIDOR_SELECT },
        });

        if (enfrentamiento.estatus === "FINALIZADO" && enfrentamiento.ganadorId) {
            await intentarAvanzarRonda(enfrentamiento.categoriaId!, enfrentamiento.rondaNumero);
        }

        return res.json({ enfrentamiento });
    } catch (error: any) {
        if (error.code === "P2025") {
            return res.status(404).json({ error: "Enfrentamiento no encontrado" });
        }
        console.error(error);
        return res.status(500).json({ error: "No se pudo actualizar el enfrentamiento" });
    }
});

const buscarMiDesgloseSchema = z.object({
    nombre: z.string().trim().min(1),
});

// Público: busca por nombre de competidor (Bboy/Bgirl name) — ya es
// información pública (aparece en el bracket, /resultados y la pantalla del
// evento), así que esto NO es una puerta de privacidad, solo encuentra el id
// interno para pedir el detalle (ver GET /mi-desglose de abajo). "Contiene"
// en vez de exacto para tolerar mayúsculas/espacios al escribir desde el
// celular; si hay coincidencias exactas se listan primero (puede haber más
// de un competidor con el mismo nombre artístico, sobre todo entre
// categorías distintas).
competenciaRouter.get("/mi-desglose/buscar", miDesgloseLimiter, async (req, res) => {
    const parsed = buscarMiDesgloseSchema.safeParse(req.query);
    if (!parsed.success) {
        return res.status(400).json({ error: "Falta el nombre de competidor" });
    }
    const { nombre } = parsed.data;

    const eventoActivo = await resolverEventoActivo();
    if (!eventoActivo) {
        return res.json({ resultados: [] });
    }

    const registros = await prisma.registration.findMany({
        where: {
            eventoId: eventoActivo.id,
            estatusPago: "PAGADO",
            nombreArtistico: { contains: nombre, mode: "insensitive" },
        },
        select: { id: true, nombreArtistico: true, nombres: true, apellidos: true, categoria: true, competidorId: true },
        orderBy: { nombreArtistico: "asc" },
        take: 10,
    });

    const nombreLower = nombre.toLowerCase();
    registros.sort((a, b) => {
        const aExacto = a.nombreArtistico.toLowerCase() === nombreLower ? 0 : 1;
        const bExacto = b.nombreArtistico.toLowerCase() === nombreLower ? 0 : 1;
        return aExacto - bExacto;
    });

    return res.json({
        resultados: registros.map((r) => ({
            id: r.id,
            nombre: r.nombreArtistico || `${r.nombres} ${r.apellidos}`,
            categoria: r.categoria,
            competidorId: r.competidorId,
        })),
    });
});

// Público: detalle de desglose de UN competidor por su id interno (ver
// GET /mi-desglose/buscar de arriba). El puntaje/desglose por rubro ya no
// se proyecta en la pantalla pública (ver Simplificación del resultado en
// pantalla principal) — se consulta acá desde el propio teléfono.
//
// TODO(privacidad): esto se busca solo por id (obtenido vía nombre artístico
// público en /mi-desglose/buscar), sin ninguna segunda credencial — pendiente
// a propósito por ahora, ver conversación del 2026-10-16.
competenciaRouter.get("/mi-desglose", miDesgloseLimiter, async (req, res) => {
    const idParam = req.query.id;
    if (typeof idParam !== "string" || idParam.length === 0) {
        return res.status(400).json({ error: "Falta el id del competidor" });
    }

    const eventoActivo = await resolverEventoActivo();
    if (!eventoActivo) {
        return res.status(404).json({ error: "No encontramos ese competidor" });
    }
    const registro = await prisma.registration.findFirst({
        where: {
            id: idParam,
            eventoId: eventoActivo.id,
            estatusPago: "PAGADO",
        },
    });
    if (!registro) {
        return res.status(404).json({ error: "No encontramos ese competidor" });
    }

    // Preselección (si esta categoría la usó): misma privacidad que el resto
    // del sistema — el desglose solo se revela una vez que la categoría ya
    // salió de Preselección/Repechaje (Top Bracket generado), no apenas
    // porque ya calificaron todos los jueces (ver preseleccionRevelada).
    let preseleccion: { puntajeTotal: number; desglose: DesglosePuntaje } | null = null;
    if (registro.preseleccionEscenarioId && registro.categoriaId) {
        const revelado = await preseleccionRevelada(registro.categoriaId);
        if (revelado) {
            const { puntajeTotal, desglose } = await puntajePreseleccion(registro.id, registro.preseleccionNumeroDesempate);
            if (puntajeTotal != null && desglose) {
                preseleccion = { puntajeTotal, desglose };
            }
        }
    }

    const enfrentamientos = await prisma.enfrentamiento.findMany({
        where: {
            estatus: "FINALIZADO",
            OR: [{ competidorAId: registro.id }, { competidorBId: registro.id }],
        },
        include: { competidorA: COMPETIDOR_SELECT, competidorB: COMPETIDOR_SELECT },
        orderBy: { rondaNumero: "asc" },
    });
    const conDesglose = await conPuntajes(enfrentamientos);

    const batallas = conDesglose.map((e) => {
        const soyA = e.competidorAId === registro.id;
        const rival = soyA ? e.competidorB : e.competidorA;
        return {
            id: e.id,
            ronda: e.ronda,
            rivalNombre: rival ? rival.nombreArtistico || `${rival.nombres} ${rival.apellidos}` : null,
            gane: e.ganadorId === registro.id,
            miPuntaje: soyA ? e.puntajeA : e.puntajeB,
            miDesglose: soyA ? e.desgloseA : e.desgloseB,
        };
    });

    return res.json({
        competidor: {
            nombre: registro.nombreArtistico || `${registro.nombres} ${registro.apellidos}`,
            competidorId: registro.competidorId,
            categoria: registro.categoria,
        },
        preseleccion,
        batallas,
    });
});
