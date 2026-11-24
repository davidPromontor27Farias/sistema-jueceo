import { Router } from "express";
import { prisma } from "../lib/prisma";
import { vistaRegistrosLimiter } from "../lib/rateLimit";
import { nombreRonda } from "../lib/brackets";
import { resolverEventoActivo } from "../lib/modoEvento";

export const vistaRegistrosRouter = Router();

// El bracket se muestra siempre con la forma completa desde Dieciseisavos de
// Final (32 lugares), sin importar cuántos haya inscritos todavía — los
// lugares sin inscrito quedan como casillas vacías, y las rondas 2 en
// adelante siempre están vacías (nadie ha jugado nada aún).
const TAMANO_BRACKET = 32;
const TOTAL_RONDAS = 5;
const PARTIDOS_POR_RONDA = [16, 8, 4, 2, 1];

type CompetidorVista = {
    id: string;
    competidorId: string | null;
    nombreArtistico: string;
    nombres: string;
    apellidos: string;
    fotoUrl: string | null;
};

type EnfrentamientoVista = {
    id: string;
    categoriaId: string;
    ronda: string;
    rondaNumero: number;
    orden: number;
    competidorA: CompetidorVista | null;
    competidorB: CompetidorVista | null;
    ganador: null;
    estatus: "PENDIENTE";
    updatedAt: string;
    turnoACortadoEn: null;
    turnoBCortadoEn: null;
};

// Posiciones fijas: quien se inscribió primero ocupa el lugar 1, y así en
// orden — no se vuelve a barajar en cada consulta (si fuera al azar cada
// vez, la gente ya inscrita cambiaría de lugar solo con recargar la
// página).
function construirBracketFijo(categoriaId: string, competidores: CompetidorVista[]): EnfrentamientoVista[] {
    const enfrentamientos: EnfrentamientoVista[] = [];

    for (let orden = 0; orden < PARTIDOS_POR_RONDA[0]!; orden++) {
        enfrentamientos.push({
            id: `${categoriaId}-1-${orden}`,
            categoriaId,
            ronda: nombreRonda(1, TOTAL_RONDAS),
            rondaNumero: 1,
            orden,
            competidorA: competidores[orden * 2] ?? null,
            competidorB: competidores[orden * 2 + 1] ?? null,
            ganador: null,
            estatus: "PENDIENTE",
            updatedAt: "",
            turnoACortadoEn: null,
            turnoBCortadoEn: null,
        });
    }

    for (let ronda = 2; ronda <= TOTAL_RONDAS; ronda++) {
        const cantidad = PARTIDOS_POR_RONDA[ronda - 1]!;
        for (let orden = 0; orden < cantidad; orden++) {
            enfrentamientos.push({
                id: `${categoriaId}-${ronda}-${orden}`,
                categoriaId,
                ronda: nombreRonda(ronda, TOTAL_RONDAS),
                rondaNumero: ronda,
                orden,
                competidorA: null,
                competidorB: null,
                ganador: null,
                estatus: "PENDIENTE",
                updatedAt: "",
                turnoACortadoEn: null,
                turnoBCortadoEn: null,
            });
        }
    }

    return enfrentamientos;
}

// Vista de solo lectura, sin login, para que el dueño del evento vea cómo
// van los registros pagados por categoría. NO son los enfrentamientos
// reales (esos se sortean cuando cierra el registro, ver POST
// /competencia/categorias/:categoria/generar-bracket) — aquí solo se
// acomoda a los ya inscritos y pagados en el bracket de 32 lugares, sin
// guardar nada en la base de datos.
vistaRegistrosRouter.get("/", vistaRegistrosLimiter, async (req, res) => {
    const tokenEsperado = process.env.VISTA_REGISTROS_TOKEN;
    const tokenRecibido = typeof req.query.token === "string" ? req.query.token : "";

    if (!tokenEsperado || tokenRecibido !== tokenEsperado) {
        return res.status(403).json({ error: "No autorizado" });
    }

    const eventoActivo = await resolverEventoActivo();
    if (!eventoActivo) {
        return res.json({ categorias: [], generadoEn: new Date().toISOString() });
    }

    // Solo categorías de COMPETIDOR (quien se registra como espectador no
    // entra a ningún bracket) — igual que antes, pero resuelto contra el
    // catálogo real del evento en vez de un enum fijo.
    const categoriasEvento = await prisma.categoriaEvento.findMany({
        where: { eventoId: eventoActivo.id, tipoParticipacion: "COMPETIDOR" },
        orderBy: { orden: "asc" },
    });

    const registros = await prisma.registration.findMany({
        where: {
            eventoId: eventoActivo.id,
            estatusPago: "PAGADO",
            categoriaId: { in: categoriasEvento.map((c) => c.id) },
        },
        select: {
            id: true,
            competidorId: true,
            categoriaId: true,
            nombreArtistico: true,
            nombres: true,
            apellidos: true,
            fotoUrl: true,
            createdAt: true,
        },
        orderBy: { createdAt: "asc" },
    });

    const categorias = categoriasEvento.map((categoriaEvento) => {
        const competidores: CompetidorVista[] = registros
            .filter((r) => r.categoriaId === categoriaEvento.id)
            .map((r) => ({
                id: r.id,
                competidorId: r.competidorId,
                nombreArtistico: r.nombreArtistico,
                nombres: r.nombres,
                apellidos: r.apellidos,
                fotoUrl: r.fotoUrl,
            }))
            .slice(0, TAMANO_BRACKET);

        return {
            categoriaId: categoriaEvento.id,
            label: categoriaEvento.nombre,
            totalInscritos: competidores.length,
            enfrentamientos: construirBracketFijo(categoriaEvento.id, competidores),
        };
    });

    return res.json({ categorias, generadoEn: new Date().toISOString() });
});
