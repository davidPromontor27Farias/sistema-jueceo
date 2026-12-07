import type { Categoria, EstadoAcceso } from "@/config/catalog";
import { resolveApiUrl } from "./apiUrl";

const API_URL = resolveApiUrl();

export type RolAdmin = "SUPER_ADMIN" | "STAFF_ACCESO" | "STAFF_JUECEO" | "JUEZ";
export type AdminInfo = {
    id: string;
    nombre: string;
    correo: string;
    rol: RolAdmin;
    activo?: boolean;
    createdAt?: string;
    // Solo tiene sentido para rol JUEZ: a qué escenario físico pertenece
    // durante la fase de Preselección. Ver Escenario.
    escenarioId?: string | null;
    escenario?: { id: string; nombre: string } | null;
};

export type Escenario = {
    id: string;
    nombre: string;
    orden: number;
    activo: boolean;
    createdAt: string;
    updatedAt: string;
};

export type EstatusEvento = "BORRADOR" | "ACTIVO" | "FINALIZADO" | "ARCHIVADO";
export type Evento = {
    id: string;
    nombre: string;
    slug: string;
    estatus: EstatusEvento;
    fechaInicio: string;
    fechaFin: string;
    ubicacion: string | null;
    // Si está en true, los registros de este evento se confirman de
    // inmediato sin pasar por Stripe — ver backend/src/routes/registrations.ts.
    esPrueba: boolean;
    precioWorkshopBundle3MXNCentavos: number | null;
    precioOpenStyleAddonMXNCentavos: number | null;
    preventaFechaInicio: string | null;
    preventaFechaFin: string | null;
    preventaCupoMaximo: number | null;
    preventaPorcentajeDescuento: number | null;
    // Contenido del panel de marca en /registro — null/[] = usa el texto e
    // imagen por defecto del frontend (ver HeroBody en RegistroWizard.tsx).
    heroTitulo: string | null;
    heroBullets: string[];
    heroImagenUrl: string | null;
    createdAt: string;
    updatedAt: string;
};

export type TipoParticipacion = "COMPETIDOR" | "PUBLICO";

export type EstatusCompetencia = "NO_INICIADA" | "PRESELECCION" | "REPECHAJE_DESEMPATE" | "EN_CURSO" | "FINALIZADA";
// Categoría de UN evento (reemplaza el enum fijo Categoria) + su estado en
// vivo de competencia. Ver CategoriaEvento en el backend.
export type CategoriaEvento = {
    id: string;
    eventoId: string;
    nombre: string;
    comentario: string | null;
    minEdad: number | null;
    maxEdad: number | null;
    sexoPermitido: ("MASCULINO" | "FEMENINO")[];
    tipoParticipacion: TipoParticipacion;
    usaPreseleccion: boolean;
    esOpenStyle: boolean;
    orden: number;
    estatus: EstatusCompetencia;
    totalRondas: number | null;
    // Solo se puede fijar mientras estatus sigue en NO_INICIADA (ver PATCH
    // /categorias/:categoriaId en el backend) — una vez arrancada la
    // Preselección queda fijo para esa categoría.
    preseleccionDosRondas: boolean;
    // Habilita, para esta categoría, la opción de pagar el acceso en 3 partes
    // (anticipo) al registrarse — ver pagarPorAnticipo en el POST de
    // /registro y la sección Admin > Anticipos.
    permiteAnticipo: boolean;
};
// Versión liviana que manda GET /api/competencia/categorias (pantalla/resultados/competencia).
export type CategoriaEstado = {
    id: string;
    nombre: string;
    estatus: EstatusCompetencia;
    preseleccionDosRondas: boolean;
    usaPreseleccion: boolean;
};

export type EstatusEnfrentamiento = "PENDIENTE" | "EN_CURSO" | "FINALIZADO";
export type CompetidorResumen = {
    id: string;
    nombreArtistico: string;
    nombres: string;
    apellidos: string;
    competidorId: string | null;
    fotoUrl: string | null;
} | null;

// Suma por criterio (Art. 35 del reglamento) entre todos los jueces que ya
// calificaron a ese competidor. Ver desgloseA/desgloseB en Enfrentamiento.
export type DesglosePuntaje = {
    tecnica: number;
    ejecucion: number;
    vocabulario: number;
    musicalidad: number;
    originalidad: number;
};

export type Enfrentamiento = {
    id: string;
    categoriaId: string;
    ronda: string;
    rondaNumero: number;
    orden: number;
    competidorA: CompetidorResumen;
    competidorB: CompetidorResumen;
    ganador: CompetidorResumen;
    estatus: EstatusEnfrentamiento;
    updatedAt: string;
    // Momento real en que arrancó este intento (fijo, a diferencia de
    // updatedAt que se mueve con cualquier cambio) — lo usa calcularLimites
    // en SecuenciaBatalla.tsx como referencia de tiempo.
    iniciadoEn: string | null;
    // Si el SUPER_ADMIN cortó el turno de un competidor antes de tiempo, ver
    // POST /enfrentamientos/:id/cortar-turno y useSecuenciaBatalla.
    turnoACortadoEn: string | null;
    turnoBCortadoEn: string | null;
    // Si el SUPER_ADMIN marcó que ya terminaron de bailar TODAS las vueltas
    // (botón "Finalizar rondas de baile") — habilita el envío de
    // calificación de los jueces sin esperar el tiempo nominal completo. Ver
    // POST /enfrentamientos/:id/finalizar-baile.
    bailesFinalizadosEn: string | null;
    // Pausa técnica en vivo (ej. falla de sonido): no-nulo mientras está
    // pausada ahora mismo. Ver POST .../pausar, .../reanudar y
    // calcularLimites en SecuenciaBatalla.tsx.
    pausadoEn: string | null;
    // Suma de todas las pausas ya terminadas de este intento, en ms — se
    // resta del tiempo transcurrido en calcularLimites.
    pausaAcumuladaMs: number;
    // Cuántas veces se ha repetido esta pelea por empate (0 = todavía no
    // hubo empate). Ver useSecuenciaBatalla / fase "empate".
    numeroDesempate: number;
    // Cuántas veces presenta cada competidor antes de que los jueces
    // califiquen (1 = lo normal; Semifinal 2, Final 3). Ver calcularLimites
    // en SecuenciaBatalla.tsx.
    rondasBaile: number;
    // Solo vienen en GET /enfrentamientos (lo usa /pantalla); en-curso no las
    // manda porque una batalla activa todavía no tiene puntaje que mostrar.
    puntajeA?: number | null;
    puntajeB?: number | null;
    desgloseA?: DesglosePuntaje | null;
    desgloseB?: DesglosePuntaje | null;
    // Con cuántos puntos empataron en el intento ANTERIOR (numeroDesempate -
    // 1) — puntajeA/puntajeB ya están en 0 para el intento nuevo que recién
    // arrancó. Null si nunca hubo empate (numeroDesempate === 0). Ver fase
    // "empate" en SecuenciaBatalla.tsx.
    puntajeEmpateA?: number | null;
    puntajeEmpateB?: number | null;
};

export type VistaPantalla = "APAGADA" | "BRACKETS" | "RESULTADOS" | "ENFRENTAMIENTOS" | "GANADORES";
export type PantallaEstado = { id: number; vista: VistaPantalla; categoriaEnfocadaId: string | null; updatedAt: string };

// paqueteBaseLabel/academiaCrew/workshopsSeleccionados/agregarOpenStyle solo
// vienen en las respuestas para staff (verify, historial); la vista pública
// de /pantalla (recientes) no las manda.
type DetallePaqueteStaff = {
    paqueteBaseLabel?: string;
    academiaCrew?: string | null;
    workshopsSeleccionados?: number[];
    workshopsOpenStyleSeleccionados?: number[];
    agregarOpenStyle?: boolean;
};

export type TipoEventoAcceso = "ENTRADA" | "SALIDA_TEMPORAL" | "REINGRESO" | "INTENTO_BLOQUEADO" | "BLOQUEO" | "DESBLOQUEO";

type DatosPersonaStaff = {
    nombres: string;
    apellidos: string;
    nombreArtistico: string;
    tipoBoleto: string;
    categoriaLabel: string;
    competidorId: string | null;
    fotoUrl: string | null;
    estadoAcceso: EstadoAcceso;
    estadoAccesoLabel: string;
};

export type AccessVerifyResult =
    | ({
          ok: true;
          tipoEvento: TipoEventoAcceso;
          posibleDuplicado: boolean;
          segundosDesdeUltimoEvento: number | null;
      } & DatosPersonaStaff &
          DetallePaqueteStaff)
    | { ok: false; motivo: "QR_INVALIDO" }
    | ({ ok: false; motivo: "BLOQUEADO" } & DatosPersonaStaff & DetallePaqueteStaff)
    | ({ ok: false; motivo: "CONFLICTO" } & DatosPersonaStaff & DetallePaqueteStaff);

export type HistorialAccesoItem = {
    id: string;
    qrEscaneadoEn: string;
} & DatosPersonaStaff &
    DetallePaqueteStaff;

type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function parseJsonSafely(response: Response): Promise<unknown> {
    try {
        return await response.json();
    } catch {
        return null;
    }
}

async function adminFetch<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
    try {
        const response = await fetch(`${API_URL}${path}`, {
            credentials: "include",
            headers: init?.body ? { "Content-Type": "application/json" } : undefined,
            ...init,
        });
        const data = await parseJsonSafely(response);

        if (!response.ok) {
            const error = (data as { error?: string } | null)?.error ?? "Ocurrió un error inesperado.";
            return { ok: false, error };
        }

        return { ok: true, data: data as T };
    } catch (error) {
        console.error(`Error al conectar con ${path}`, error);
        return { ok: false, error: "No se pudo conectar con el servidor." };
    }
}

export function login(correo: string, password: string) {
    return adminFetch<{ admin: AdminInfo }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ correo, password }),
    });
}

export function logout() {
    return adminFetch<{ ok: true }>("/api/auth/logout", { method: "POST" });
}

export function getMe() {
    return adminFetch<{ admin: AdminInfo }>("/api/auth/me");
}

export function listAdmins(eventoId?: string) {
    const query = eventoId ? `?eventoId=${eventoId}` : "";
    return adminFetch<{ admins: AdminInfo[] }>(`/api/admins${query}`);
}

export function createAdmin(data: {
    nombre: string;
    correo: string;
    password: string;
    rol: RolAdmin;
    escenarioId?: string | null;
    eventoId?: string | null;
}) {
    return adminFetch<{ admin: AdminInfo }>("/api/admins", { method: "POST", body: JSON.stringify(data) });
}

export function updateAdmin(
    id: string,
    data: Partial<{
        nombre: string;
        rol: RolAdmin;
        activo: boolean;
        password: string;
        escenarioId: string | null;
        eventoId: string | null;
    }>,
) {
    return adminFetch<{ admin: AdminInfo }>(`/api/admins/${id}`, { method: "PATCH", body: JSON.stringify(data) });
}

// Eventos: CRUD completo solo para SUPER_ADMIN — ver backend/src/routes/eventos.ts.
export function listEventos() {
    return adminFetch<{ eventos: Evento[] }>("/api/eventos");
}

// Público/staff: el evento con estatus ACTIVO ahora mismo (null si no hay
// ninguno abierto) — ver decisión de producto "un solo evento a la vez".
export function getEventoActivo() {
    return adminFetch<{ evento: Evento | null }>("/api/eventos/activo");
}

export function createEvento(data: {
    nombre: string;
    slug: string;
    fechaInicio: string;
    fechaFin: string;
    ubicacion?: string;
    esPrueba?: boolean;
}) {
    return adminFetch<{ evento: Evento }>("/api/eventos", { method: "POST", body: JSON.stringify(data) });
}

// Checklist de completitud antes de activar un evento (ver botón "Pasar a
// Activo" en FilaEvento.tsx) — el backend bloquea la activación si falta
// alguno de estos, esto solo es para mostrarlo de antemano.
export type CompletitudEvento = { categorias: number; paquetes: number; workshops: number; escenarios: number };

export function getCompletitudEvento(id: string) {
    return adminFetch<CompletitudEvento>(`/api/eventos/${id}/completitud`);
}

// Clona categorías, paquetes, workshops y precios de preventa de un evento
// existente hacia un evento nuevo en BORRADOR — ver FormularioNuevoEvento.tsx
// (modo "duplicar"). No clona registros reales ni escenarios.
export function duplicarEvento(
    id: string,
    data: { nombre: string; slug: string; fechaInicio: string; fechaFin: string; ubicacion?: string },
) {
    return adminFetch<{ evento: Evento }>(`/api/eventos/${id}/duplicar`, { method: "POST", body: JSON.stringify(data) });
}

export function updateEvento(
    id: string,
    data: Partial<{
        nombre: string;
        fechaInicio: string;
        fechaFin: string;
        ubicacion: string | null;
        estatus: EstatusEvento;
        esPrueba: boolean;
        precioWorkshopBundle3MXNCentavos: number | null;
        precioOpenStyleAddonMXNCentavos: number | null;
        preventaFechaInicio: string | null;
        preventaFechaFin: string | null;
        preventaCupoMaximo: number | null;
        preventaPorcentajeDescuento: number | null;
        heroTitulo: string | null;
        heroBullets: string[];
        heroImagenUrl: string | null;
    }>,
) {
    return adminFetch<{ evento: Evento }>(`/api/eventos/${id}`, { method: "PATCH", body: JSON.stringify(data) });
}

// Categorías de un evento — catálogo configurable + estado en vivo.
export function getCategoriasEvento(eventoId: string) {
    return adminFetch<{ categorias: CategoriaEvento[] }>(`/api/eventos/${eventoId}/categorias`);
}

export function createCategoriaEvento(
    eventoId: string,
    data: {
        nombre: string;
        comentario?: string | null;
        minEdad?: number | null;
        maxEdad?: number | null;
        sexoPermitido?: ("MASCULINO" | "FEMENINO")[];
        tipoParticipacion?: TipoParticipacion;
        usaPreseleccion?: boolean;
        esOpenStyle?: boolean;
        orden?: number;
        permiteAnticipo?: boolean;
    },
) {
    return adminFetch<{ categoria: CategoriaEvento }>(`/api/eventos/${eventoId}/categorias`, {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function updateCategoriaEvento(
    eventoId: string,
    categoriaId: string,
    data: Partial<{
        nombre: string;
        comentario: string | null;
        minEdad: number | null;
        maxEdad: number | null;
        sexoPermitido: ("MASCULINO" | "FEMENINO")[];
        tipoParticipacion: TipoParticipacion;
        usaPreseleccion: boolean;
        esOpenStyle: boolean;
        orden: number;
        permiteAnticipo: boolean;
    }>,
) {
    return adminFetch<{ categoria: CategoriaEvento }>(`/api/eventos/${eventoId}/categorias/${categoriaId}`, {
        method: "PATCH",
        body: JSON.stringify(data),
    });
}

// Paquetes (ej. "The Boss Entry") de un evento — reemplaza las tablas fijas
// de precios en catalog.ts. Ver PaqueteEvento en el backend.
export type PaqueteEvento = {
    id: string;
    eventoId: string;
    nombre: string;
    descripcion: string;
    tipoParticipacion: TipoParticipacion;
    precioMXNCentavos: number;
    incluyeWorkshops: boolean;
    esSoloWorkshops: boolean;
    elegiblePreventa: boolean;
    orden: number;
    activo: boolean;
};

export function getPaquetesEvento(eventoId: string) {
    return adminFetch<{ paquetes: PaqueteEvento[] }>(`/api/eventos/${eventoId}/paquetes`);
}

export function createPaqueteEvento(
    eventoId: string,
    data: {
        nombre: string;
        descripcion?: string;
        tipoParticipacion: TipoParticipacion;
        precioMXNCentavos: number;
        incluyeWorkshops?: boolean;
        esSoloWorkshops?: boolean;
        elegiblePreventa?: boolean;
        orden?: number;
    },
) {
    return adminFetch<{ paquete: PaqueteEvento }>(`/api/eventos/${eventoId}/paquetes`, {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function updatePaqueteEvento(
    eventoId: string,
    paqueteId: string,
    data: Partial<{
        nombre: string;
        descripcion: string;
        tipoParticipacion: TipoParticipacion;
        precioMXNCentavos: number;
        incluyeWorkshops: boolean;
        esSoloWorkshops: boolean;
        elegiblePreventa: boolean;
        orden: number;
        activo: boolean;
    }>,
) {
    return adminFetch<{ paquete: PaqueteEvento }>(`/api/eventos/${eventoId}/paquetes/${paqueteId}`, {
        method: "PATCH",
        body: JSON.stringify(data),
    });
}

// Workshops (ej. "Powermoves — Bboy Lil G") de un evento, agrupados por tipo
// ("BREAKING" | "OPEN_STYLE"). Ver WorkshopEvento en el backend.
export type TipoWorkshop = "BREAKING" | "OPEN_STYLE";
export type WorkshopEvento = {
    id: string;
    eventoId: string;
    tipo: TipoWorkshop;
    numero: number;
    nombre: string;
    instructor: string;
    precioIndividualMXNCentavos: number;
    orden: number;
};

export function getWorkshopsEvento(eventoId: string) {
    return adminFetch<{ workshops: WorkshopEvento[] }>(`/api/eventos/${eventoId}/workshops`);
}

export function createWorkshopEvento(
    eventoId: string,
    data: {
        tipo: TipoWorkshop;
        numero: number;
        nombre: string;
        instructor: string;
        precioIndividualMXNCentavos: number;
        orden?: number;
    },
) {
    return adminFetch<{ workshop: WorkshopEvento }>(`/api/eventos/${eventoId}/workshops`, {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function updateWorkshopEvento(
    eventoId: string,
    workshopId: string,
    data: Partial<{
        tipo: TipoWorkshop;
        numero: number;
        nombre: string;
        instructor: string;
        precioIndividualMXNCentavos: number;
        orden: number;
    }>,
) {
    return adminFetch<{ workshop: WorkshopEvento }>(`/api/eventos/${eventoId}/workshops/${workshopId}`, {
        method: "PATCH",
        body: JSON.stringify(data),
    });
}

export function deleteWorkshopEvento(eventoId: string, workshopId: string) {
    return adminFetch<{ ok: true }>(`/api/eventos/${eventoId}/workshops/${workshopId}`, { method: "DELETE" });
}

// Público: todo lo que necesita /registro para el evento ABIERTO ahora
// mismo — categorías, paquetes, workshops. Reemplaza los imports estáticos
// de catalog.ts (Sub-fase B, "Eventos dinámicos").
export function getCatalogoEventoActivo() {
    return adminFetch<{
        evento: Evento | null;
        categorias: CategoriaEvento[];
        paquetes: PaqueteEvento[];
        workshops: WorkshopEvento[];
    }>("/api/eventos/activo/catalogo");
}

// Academias/crews conocidas — lista GLOBAL (no por evento, ver
// AcademiaConocida en el backend), editable por SUPER_ADMIN; el picklist de
// "Academia / Crew" en /registro la consume vía getAcademias en lib/api.ts.
export type AcademiaConocida = { id: string; nombre: string; createdAt: string };

export function getAcademiasAdmin() {
    return adminFetch<{ academias: AcademiaConocida[] }>("/api/academias");
}

export function createAcademia(nombre: string) {
    return adminFetch<{ academia: AcademiaConocida }>("/api/academias", {
        method: "POST",
        body: JSON.stringify({ nombre }),
    });
}

export function deleteAcademia(id: string) {
    return adminFetch<{ ok: true }>(`/api/academias/${id}`, { method: "DELETE" });
}

// Borrado físico de una cuenta. Solo funciona si nunca calificó ni escaneó
// accesos (el backend lo bloquea con 409 si ya tiene historial) — para esos
// casos la vía correcta es desactivarla con updateAdmin(id, {activo:false}).
export function deleteAdmin(id: string) {
    return adminFetch<{ ok: true }>(`/api/admins/${id}`, { method: "DELETE" });
}

// Escenarios físicos (tarimas) donde se corre la Preselección en paralelo.
// GET lo usan SUPER_ADMIN y STAFF_JUECEO (para poblar selects y sub-paneles);
// POST/PATCH solo SUPER_ADMIN.
export function getEscenarios(eventoId: string) {
    return adminFetch<{ escenarios: Escenario[] }>(`/api/escenarios?eventoId=${eventoId}`);
}

export function createEscenario(data: { eventoId: string; nombre: string; orden?: number; activo?: boolean }) {
    return adminFetch<{ escenario: Escenario }>("/api/escenarios", { method: "POST", body: JSON.stringify(data) });
}

// Solo staff: quién compró al menos un Workshop (Breaking u Open Style),
// competidor o público en general — para identificarlos en el evento. El
// filtro por nombre se hace en el frontend sobre esta misma lista.
export type WorkshopComprador = {
    id: string;
    nombres: string;
    apellidos: string;
    nombreArtistico: string;
    categoria: Categoria | null;
    categoriaLabel: string | null;
    tipo: "COMPETIDOR" | "PUBLICO";
    competidorId: string | null;
    telefono: string;
    correo: string;
    workshopsSeleccionados: number[];
    workshopsOpenStyleSeleccionados: number[];
    estadoAcceso: EstadoAcceso;
};

export function getWorkshops() {
    return adminFetch<{ workshops: WorkshopComprador[] }>("/api/workshops");
}

export function updateEscenario(id: string, data: Partial<{ nombre: string; orden: number; activo: boolean }>) {
    return adminFetch<{ escenario: Escenario }>(`/api/escenarios/${id}`, { method: "PATCH", body: JSON.stringify(data) });
}

// eventoId opcional: el panel de admin lo manda explícito (puede estar
// viendo un evento que no es el ACTIVO, ej. uno en Borrador); las pantallas
// públicas no mandan nada y se resuelven contra el evento ACTIVO.
export function getCategoriasEstado(eventoId?: string) {
    const query = eventoId ? `?eventoId=${eventoId}` : "";
    return adminFetch<{ categorias: CategoriaEstado[] }>(`/api/competencia/categorias${query}`);
}

export function patchCategoriaEstado(categoriaId: string, estatus: EstatusCompetencia) {
    return adminFetch<{ estado: CategoriaEvento }>(`/api/competencia/categorias/${categoriaId}`, {
        method: "PATCH",
        body: JSON.stringify({ estatus }),
    });
}

// Solo se puede llamar mientras la categoría sigue en NO_INICIADA — el
// backend lo rechaza en cuanto arranca Preselección (ver PATCH
// /categorias/:categoriaId).
export function patchCategoriaDosRondas(categoriaId: string, preseleccionDosRondas: boolean) {
    return adminFetch<{ estado: CategoriaEvento }>(`/api/competencia/categorias/${categoriaId}`, {
        method: "PATCH",
        body: JSON.stringify({ preseleccionDosRondas }),
    });
}

export function getCompetidoresPorCategoria(categoriaId: string) {
    return adminFetch<{ competidores: NonNullable<CompetidorResumen>[] }>(
        `/api/competencia/competidores?categoriaId=${categoriaId}`,
    );
}

export function getEnfrentamientos(categoriaId?: string) {
    const query = categoriaId ? `?categoriaId=${categoriaId}` : "";
    return adminFetch<{ enfrentamientos: Enfrentamiento[] }>(`/api/competencia/enfrentamientos${query}`);
}

export function generarBracket(categoriaId: string) {
    return adminFetch<{ enfrentamientos: Enfrentamiento[] }>(`/api/competencia/categorias/${categoriaId}/generar-bracket`, {
        method: "POST",
    });
}

// Fase de Preselección (Filtro/Cypher estilo Red Bull BC One): cada juez
// puntúa individualmente a cada competidor pagado con los mismos 5 criterios
// del reglamento, sin comparar A vs B. Ver PanelPreseleccion en
// admin/competencia y la sección de preselección en admin/jueceo.
export type ParticipantePreseleccion = {
    id: string;
    nombreArtistico: string;
    nombres: string;
    apellidos: string;
    competidorId: string | null;
    fotoUrl: string | null;
    calificacionesRecibidas: number;
    // Cuántas presentaciones hacen falta en total para "completo" — igual a
    // juecesActivos salvo en categorías "dos rondas" en preselección normal,
    // donde se duplica.
    calificacionesEsperadas: number;
    puntajeTotal: number | null;
    yaCalifique: boolean;
    // 1 o 2: en qué ronda cae esta fila para el juez que pregunta (ver
    // dosRondas/rondaJuez más abajo) — siempre 1 fuera de una categoría "dos
    // rondas" o en repechaje.
    rondaVigente: 1 | 2;
};

export function getParticipantesPreseleccion(categoriaId: string, escenarioId: string) {
    return adminFetch<{
        participantes: ParticipantePreseleccion[];
        juecesActivos: number;
        // true si la categoría se marcó "dos rondas" antes de arrancar
        // Preselección (ver CategoriaEvento.preseleccionDosRondas).
        dosRondas: boolean;
        // En qué ronda está AHORA el juez que pregunta para su escenario (1
        // hasta terminar toda su ronda 1, luego 2) — 1 siempre si dosRondas
        // es false, o si quien pregunta no es JUEZ (admin/staff).
        rondaJuez: 1 | 2;
    }>(`/api/competencia/preseleccion/participantes?categoriaId=${categoriaId}&escenarioId=${escenarioId}`);
}

export type PuntajesPreseleccion = {
    tecnica: number;
    ejecucion: number;
    vocabulario: number;
    musicalidad: number;
    originalidad: number;
};

export function calificarPreseleccion(registrationId: string, puntajes: PuntajesPreseleccion) {
    return adminFetch<{ ok: true; rondaPreseleccion: 1 | 2 }>(`/api/competencia/preseleccion/${registrationId}/calificar`, {
        method: "POST",
        body: JSON.stringify(puntajes),
    });
}

// Arranca la Preselección de una categoría: reparte a los competidores
// pagados entre los escenarios con jueces activos. Reemplaza el uso de
// patchCategoriaEstado(categoria, "PRESELECCION"), que ahora el backend
// rechaza explícitamente.
export function iniciarPreseleccion(categoriaId: string) {
    return adminFetch<{ estatus: "PRESELECCION"; reparto: { escenarioId: string; escenarioNombre: string; cantidad: number }[] }>(
        `/api/competencia/categorias/${categoriaId}/preseleccion/iniciar`,
        { method: "POST" },
    );
}

// Precarga de qué jueces del evento califican esta categoría (Preselección y
// 1v1) — ver JuezCategoria en schema.prisma. hayAsignacion: false significa
// que esta categoría no tiene precarga propia y cae al comportamiento por
// defecto (todos los jueces activos del evento cuentan para ella).
export type JuezAsignable = { id: string; nombre: string; correo: string; activo: boolean; asignado: boolean };

export function getJuecesCategoria(categoriaId: string) {
    return adminFetch<{ jueces: JuezAsignable[]; hayAsignacion: boolean }>(
        `/api/competencia/categorias/${categoriaId}/jueces`,
    );
}

// Reemplaza por completo la precarga de esta categoría; mandar [] la borra
// (vuelve a "todos los jueces activos aplican").
export function setJuecesCategoria(categoriaId: string, juezIds: string[]) {
    return adminFetch<{ ok: true }>(`/api/competencia/categorias/${categoriaId}/jueces`, {
        method: "PUT",
        body: JSON.stringify({ juezIds }),
    });
}

// Ranking completo de Preselección (todos los pagados, calificados o no).
// Lo usa /pantalla para el recorrido de resultados uno por uno una vez que
// se acaba la fila de turnos, ver frontend/src/app/pantalla/SecuenciaPreseleccion.tsx.
export type ResultadoPreseleccionItem = {
    id: string;
    nombreArtistico: string;
    nombres: string;
    apellidos: string;
    competidorId: string | null;
    fotoUrl: string | null;
    // A qué escenario quedó asignado en el reparto proporcional, y en qué
    // ronda de repechaje está (0 = preselección normal).
    escenarioId: string | null;
    escenarioNombre: string | null;
    numeroDesempate: number;
    calificacionesRecibidas: number;
    // Jueces activos DE SU ESCENARIO (ya no es un solo número global, cada
    // fila puede tener uno distinto — ver Preselección Paralela Multiescenario).
    juecesActivos: number;
    // Cuántas presentaciones hacen falta en total para "completo" — igual a
    // juecesActivos salvo en categorías "dos rondas" en preselección normal.
    calificacionesEsperadas: number;
    puntajeTotal: number | null;
    // Cadena de desempate cuando dos o más empatan en puntajeTotal (ver
    // calcularCorte en el backend): Musicalidad -> Ejecución -> Originalidad
    // -> Técnica — se expone para que /resultados pueda mostrar con qué se
    // desempató en el límite del corte.
    musicalidadTotal: number | null;
    ejecucionTotal: number | null;
    originalidadTotal: number | null;
    tecnicaTotal: number | null;
    completo: boolean;
};

// incluirNoEscaneados: SOLO para /resultados (listado público informativo de
// quién se registró) — /pantalla y /pantalla/tablero (el roster en vivo que
// guía a los jueces) deben seguir llamando esto sin el flag, para que solo
// aparezca quién de verdad está en el venue.
export function getResultadosPreseleccion(categoriaId: string, incluirNoEscaneados = false) {
    const query = incluirNoEscaneados ? "?incluirNoEscaneados=1" : "";
    return adminFetch<{ resultados: ResultadoPreseleccionItem[] }>(
        `/api/competencia/categorias/${categoriaId}/preseleccion/resultados${query}`,
    );
}

// Solo staff: mismo ranking, pero con los puntajes reales SIEMPRE (el
// endpoint público de arriba los oculta mientras falte alguien por
// calificar, ver Privacidad de calificaciones en filtros). Lo usa el panel
// de Admin > Competencia para seguir el avance en vivo.
export function getResultadosPreseleccionStaff(categoriaId: string) {
    return adminFetch<{ resultados: ResultadoPreseleccionItem[] }>(
        `/api/competencia/categorias/${categoriaId}/preseleccion/resultados-staff`,
    );
}


export type RankingPreseleccionItem = {
    id: string;
    nombre: string;
    puntajeTotal: number;
    musicalidadTotal: number;
    ejecucionTotal: number;
    originalidadTotal: number;
    tecnicaTotal: number;
    clasificado: boolean;
};

export type FaltantePreseleccion = {
    id: string;
    nombre: string;
    calificacionesRecibidas: number;
    juecesActivos: number;
    calificacionesEsperadas: number;
};

export type ParticipanteEmpatado = { id: string; nombre: string; puntajeTotal: number };

export type GenerarTopBracketResultado =
    | {
          ok: true;
          enfrentamientos: Enfrentamiento[];
          ranking: RankingPreseleccionItem[];
          cortadosEn: number;
          totalCalificados: number;
      }
    // Empate exacto en la frontera de corte: el backend ya lanzó
    // automáticamente la ronda extra de repechaje (categoría pasó a
    // REPECHAJE_DESEMPATE) — no requiere ninguna acción manual del admin,
    // solo informarle quiénes van a repetir presentación.
    | { ok: false; motivo: "REPECHAJE_DESEMPATE"; empatados: ParticipanteEmpatado[] }
    | { ok: false; motivo: "FALTAN_CALIFICACIONES"; error: string; faltantes: FaltantePreseleccion[] }
    | { ok: false; motivo: "ERROR"; error: string };

// No reusa adminFetch (como verificarAcceso): la respuesta 202 (repechaje) y
// el 409 (faltantes) traen cuerpos con detalle que necesita el panel de
// admin, y adminFetch descarta todo salvo `error` en las respuestas no-ok.
export async function generarTopBracket(categoriaId: string): Promise<GenerarTopBracketResultado> {
    try {
        const response = await fetch(`${API_URL}/api/competencia/categorias/${categoriaId}/generar-top-bracket`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
        });
        const data = await parseJsonSafely(response);

        if (response.status === 202) {
            const body = data as { empatados?: ParticipanteEmpatado[] } | null;
            return { ok: false, motivo: "REPECHAJE_DESEMPATE", empatados: body?.empatados ?? [] };
        }

        if (response.ok) {
            const body = data as {
                enfrentamientos: Enfrentamiento[];
                ranking: RankingPreseleccionItem[];
                cortadosEn: number;
                totalCalificados: number;
            };
            return { ok: true, ...body };
        }

        const body = data as { error?: string; faltantes?: FaltantePreseleccion[] } | null;
        if (body?.faltantes) {
            return {
                ok: false,
                motivo: "FALTAN_CALIFICACIONES",
                error: body.error ?? "Faltan calificaciones de preselección.",
                faltantes: body.faltantes,
            };
        }
        return { ok: false, motivo: "ERROR", error: body?.error ?? "Ocurrió un error inesperado." };
    } catch (error) {
        console.error("Error al conectar con generar-top-bracket", error);
        return { ok: false, motivo: "ERROR", error: "No se pudo conectar con el servidor." };
    }
}

export type EnfrentamientoEnCurso = Enfrentamiento & {
    yaCalifique: boolean;
    calificacionesRecibidas: number;
    juecesActivos: number;
};

export function getBatallasEnCurso() {
    return adminFetch<{ enfrentamientos: EnfrentamientoEnCurso[] }>("/api/competencia/enfrentamientos/en-curso");
}

export type PuntajesCalificacion = {
    tecnicaA: number;
    ejecucionA: number;
    vocabularioA: number;
    musicalidadA: number;
    originalidadA: number;
    tecnicaB: number;
    ejecucionB: number;
    vocabularioB: number;
    musicalidadB: number;
    originalidadB: number;
};

export type ResultadoCalificacion =
    | { completo: false; faltan: number }
    | { completo: true; empatado: true; numeroDesempate: number }
    | { completo: true; empatado: false; ganadorId: string };

export function calificarEnfrentamiento(id: string, puntajes: PuntajesCalificacion) {
    return adminFetch<ResultadoCalificacion>(`/api/competencia/enfrentamientos/${id}/calificar`, {
        method: "POST",
        body: JSON.stringify(puntajes),
    });
}

export function createEnfrentamiento(data: {
    categoriaId: string;
    ronda: string;
    orden?: number;
    competidorAId?: string;
    competidorBId?: string;
}) {
    return adminFetch<{ enfrentamiento: Enfrentamiento }>("/api/competencia/enfrentamientos", {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export function updateEnfrentamiento(
    id: string,
    data: Partial<{
        ronda: string;
        orden: number;
        competidorAId: string | null;
        competidorBId: string | null;
        ganadorId: string | null;
        estatus: EstatusEnfrentamiento;
    }>,
) {
    return adminFetch<{ enfrentamiento: Enfrentamiento }>(`/api/competencia/enfrentamientos/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
    });
}

export function cortarTurno(id: string, turno: "A" | "B") {
    return adminFetch<{ enfrentamiento: Enfrentamiento }>(`/api/competencia/enfrentamientos/${id}/cortar-turno`, {
        method: "POST",
        body: JSON.stringify({ turno }),
    });
}

// Solo SUPER_ADMIN: marca que ya terminaron de bailar todas las vueltas de
// este intento — habilita el envío de calificación de los jueces sin
// esperar el tiempo nominal completo.
export function finalizarBaile(id: string) {
    return adminFetch<{ enfrentamiento: Enfrentamiento }>(`/api/competencia/enfrentamientos/${id}/finalizar-baile`, {
        method: "POST",
    });
}

// Solo SUPER_ADMIN: pausa técnica — congela el cronómetro en vivo de
// /pantalla y de Competencia a la mitad de la batalla (ver pausadoEn).
export function pausarEnfrentamiento(id: string) {
    return adminFetch<{ enfrentamiento: Enfrentamiento }>(`/api/competencia/enfrentamientos/${id}/pausar`, {
        method: "POST",
    });
}

export function reanudarEnfrentamiento(id: string) {
    return adminFetch<{ enfrentamiento: Enfrentamiento }>(`/api/competencia/enfrentamientos/${id}/reanudar`, {
        method: "POST",
    });
}

export function getPantallaEstado() {
    return adminFetch<{ estado: PantallaEstado }>("/api/pantalla");
}

export function patchPantallaEstado(data: { vista: VistaPantalla; categoriaEnfocadaId?: string | null }) {
    return adminFetch<{ estado: PantallaEstado }>("/api/pantalla", { method: "PATCH", body: JSON.stringify(data) });
}

// /api/access/verify usa 200/404/409 con cuerpos propios (ok/motivo), no el
// patrón error genérico del resto de la API admin, así que no reutiliza
// adminFetch (que trataría 404/409 como error genérico y perdería el motivo).
export async function verificarAcceso(
    qrToken: string,
): Promise<{ ok: true; data: AccessVerifyResult } | { ok: false; error: string }> {
    try {
        const response = await fetch(`${API_URL}/api/access/verify`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ qrToken }),
        });

        if (response.status === 401 || response.status === 403) {
            return { ok: false, error: "No tienes permiso para escanear accesos." };
        }

        const data = (await parseJsonSafely(response)) as AccessVerifyResult | null;
        if (!data) {
            return { ok: false, error: "No se pudo leer la respuesta del servidor." };
        }

        return { ok: true, data };
    } catch (error) {
        console.error("Error al conectar con /api/access/verify", error);
        return { ok: false, error: "No se pudo conectar con el servidor." };
    }
}

export function getHistorialAcceso() {
    return adminFetch<{ historial: HistorialAccesoItem[] }>("/api/access/historial");
}

export function bloquearAcceso(qrToken: string, bloquear: boolean) {
    return adminFetch<{ ok: true; id: string } & DatosPersonaStaff & DetallePaqueteStaff>("/api/access/bloquear", {
        method: "POST",
        body: JSON.stringify({ qrToken, bloquear }),
    });
}

// Anticipo: el competidor paga su acceso en 3 cuotas en vez de una sola
// exhibición, solo disponible en categorías con permiteAnticipo activo (ver
// CategoriaEvento.permiteAnticipo arriba). Esta sección es el panel de
// seguimiento para el staff — generar un nuevo link de pago por cuota o
// marcarla como pagada manualmente (ej. transferencia/efectivo).
export type EstatusCuotaAnticipo = "PENDIENTE" | "PAGADO";
export type MetodoPagoCuota = "STRIPE" | "MANUAL" | null;

export type CuotaAnticipo = {
    numero: number;
    montoMXNCentavos: number;
    estatus: EstatusCuotaAnticipo;
    pagadoEn: string | null;
    metodoPago: MetodoPagoCuota;
};

export type Anticipo = {
    registrationId: string;
    nombres: string;
    apellidos: string;
    correo: string;
    telefono: string;
    competidorId: string | null;
    categoriaNombre: string;
    totalMXNCentavos: number;
    cuotas: CuotaAnticipo[];
};

export function getAnticipos(eventoId?: string) {
    const query = eventoId ? `?eventoId=${eventoId}` : "";
    return adminFetch<{ anticipos: Anticipo[] }>(`/api/anticipos${query}`);
}

export function generarLinkCuota(registrationId: string, numero: number) {
    return adminFetch<{ checkoutUrl: string }>(`/api/anticipos/${registrationId}/cuotas/${numero}/link`, {
        method: "POST",
    });
}

export function marcarCuotaPagada(registrationId: string, numero: number, notas?: string) {
    return adminFetch<{ cuota: CuotaAnticipo }>(`/api/anticipos/${registrationId}/cuotas/${numero}`, {
        method: "PATCH",
        body: JSON.stringify({ notas }),
    });
}
