import type { RegistrationFormValues } from "@/types/registrationForm";
import type { Categoria } from "@/config/catalog";
import { resolveApiUrl } from "./apiUrl";

const API_URL = resolveApiUrl();

// tipoParticipacion solo existe en el formulario para controlar la UI (qué
// categorías/paquetes mostrar) — el backend lo deriva de categoriaId contra
// el catálogo del evento, así que no se manda en el payload.
export type RegistrationPayload = Omit<RegistrationFormValues, "fechaNacimiento" | "tipoParticipacion"> & {
    fechaNacimiento: string;
};

type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function parseJsonSafely(response: Response): Promise<unknown> {
    try {
        return await response.json();
    } catch {
        return null;
    }
}

export async function postRegistration(
    payload: RegistrationPayload,
): Promise<ApiResult<{ checkoutUrl: string }>> {
    try {
        const response = await fetch(`${API_URL}/api/registrations`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        const data = (await parseJsonSafely(response)) as { checkoutUrl?: string; error?: string } | null;

        if (!response.ok || !data) {
            return { ok: false, error: data?.error ?? "No se pudo completar el registro, revisa tus datos." };
        }

        if (!data.checkoutUrl) {
            console.error("Respuesta de /api/registrations sin checkoutUrl", data);
            return { ok: false, error: "No se pudo iniciar el pago, intenta de nuevo." };
        }

        return { ok: true, data: { checkoutUrl: data.checkoutUrl } };
    } catch (error) {
        console.error("Error al conectar con /api/registrations", error);
        return { ok: false, error: "No se pudo conectar con el servidor. Intenta de nuevo." };
    }
}

// Catálogo del evento ABIERTO ahora mismo (categorías, paquetes, workshops,
// reglas de preventa) — reemplaza los imports estáticos de catalog.ts para
// todo lo que ahora es configurable por evento desde el admin (Sub-fase B,
// "Eventos dinámicos"). Ver GET /api/eventos/activo/catalogo en el backend.
export type TipoParticipacionCatalogo = "COMPETIDOR" | "PUBLICO";
export type TipoWorkshopCatalogo = "BREAKING" | "OPEN_STYLE";

export type EventoActivo = {
    id: string;
    nombre: string;
    slug: string;
    fechaInicio: string;
    fechaFin: string;
    ubicacion: string | null;
    preventaFechaInicio: string | null;
    preventaFechaFin: string | null;
    preventaCupoMaximo: number | null;
    preventaPorcentajeDescuento: number | null;
    precioWorkshopBundle3MXNCentavos: number | null;
    precioOpenStyleAddonMXNCentavos: number | null;
    // Contenido del panel de marca en /registro — null/[] = usa el texto e
    // imagen por defecto (ver HeroBody en RegistroWizard.tsx).
    heroTitulo: string | null;
    heroBullets: string[];
    heroImagenUrl: string | null;
    // Si está en true, el registro se confirma de inmediato sin pasar por
    // Stripe — ver backend/src/routes/registrations.ts. El botón final del
    // wizard cambia su texto en consecuencia (ver RegistroWizard.tsx).
    esPrueba: boolean;
};

export type CategoriaCatalogo = {
    id: string;
    nombre: string;
    comentario: string | null;
    minEdad: number | null;
    maxEdad: number | null;
    sexoPermitido: ("MASCULINO" | "FEMENINO")[];
    tipoParticipacion: TipoParticipacionCatalogo;
    esOpenStyle: boolean;
    usaPreseleccion: boolean;
    orden: number;
    // Si está en true, /registro ofrece pagar el acceso en 3 cuotas en vez de
    // una sola exhibición (ver pagarPorAnticipo en RegistrationPayload).
    permiteAnticipo: boolean;
};

export type PaqueteCatalogo = {
    id: string;
    nombre: string;
    descripcion: string;
    tipoParticipacion: TipoParticipacionCatalogo;
    precioMXNCentavos: number;
    incluyeWorkshops: boolean;
    esSoloWorkshops: boolean;
    elegiblePreventa: boolean;
    orden: number;
};

export type WorkshopCatalogo = {
    id: string;
    tipo: TipoWorkshopCatalogo;
    numero: number;
    nombre: string;
    instructor: string;
    precioIndividualMXNCentavos: number;
    orden: number;
};

export type CatalogoEventoActivo = {
    evento: EventoActivo | null;
    categorias: CategoriaCatalogo[];
    paquetes: PaqueteCatalogo[];
    workshops: WorkshopCatalogo[];
    // Academias/crews conocidas — a diferencia de lo anterior, esta lista es
    // GLOBAL (no depende del evento activo, ver AcademiaConocida en el
    // backend); se incluye aquí solo para que el wizard de registro resuelva
    // todo su catálogo con una sola carga/estado de loading.
    academias: string[];
};

type AcademiaConocidaApi = { nombre: string };

export async function getCatalogoEventoActivo(): Promise<ApiResult<CatalogoEventoActivo>> {
    try {
        const [catalogoRes, academiasRes] = await Promise.all([
            fetch(`${API_URL}/api/eventos/activo/catalogo`),
            fetch(`${API_URL}/api/academias`),
        ]);
        const catalogoData = (await parseJsonSafely(catalogoRes)) as Omit<CatalogoEventoActivo, "academias"> | null;
        const academiasData = (await parseJsonSafely(academiasRes)) as { academias: AcademiaConocidaApi[] } | null;

        if (!catalogoRes.ok || !catalogoData) {
            return { ok: false, error: "No se pudo cargar la información del evento." };
        }

        const academias = academiasRes.ok && academiasData ? academiasData.academias.map((a) => a.nombre) : [];
        return { ok: true, data: { ...catalogoData, academias } };
    } catch (error) {
        console.error("Error al conectar con /api/eventos/activo/catalogo", error);
        return { ok: false, error: "No se pudo conectar con el servidor." };
    }
}

function precioWorkshopsCatalogo(
    numerosSeleccionados: number[],
    catalogoWorkshops: WorkshopCatalogo[],
    precioBundle3MXNCentavos: number | null,
): number {
    const unicos = [...new Set(numerosSeleccionados)];
    if (unicos.length === 0) return 0;
    if (unicos.length >= 3 && precioBundle3MXNCentavos != null) {
        return precioBundle3MXNCentavos;
    }
    return unicos.reduce((suma, numero) => {
        const workshop = catalogoWorkshops.find((w) => w.numero === numero);
        return suma + (workshop?.precioIndividualMXNCentavos ?? 0);
    }, 0);
}

export interface OpcionesPrecioTotalCatalogo {
    agregarOpenStyle?: boolean;
    preventaActiva?: boolean;
}

// Solo para mostrar el total en vivo en el formulario — misma lógica que
// backend/src/lib/precios.ts (calcularPrecioTotalEvento); el backend siempre
// recalcula el total real al pagar, esto es solo para la vista previa.
export function calcularPrecioTotalCatalogo(
    evento: EventoActivo,
    paquete: PaqueteCatalogo,
    workshops: WorkshopCatalogo[],
    workshopsSeleccionados: number[] = [],
    workshopsOpenStyleSeleccionados: number[] = [],
    opciones: OpcionesPrecioTotalCatalogo = {},
): number {
    const workshopsBreakingCatalogo = workshops.filter((w) => w.tipo === "BREAKING");
    const workshopsOpenStyleCatalogo = workshops.filter((w) => w.tipo === "OPEN_STYLE");

    let total: number;
    if (paquete.esSoloWorkshops) {
        total = precioWorkshopsCatalogo(
            workshopsSeleccionados,
            workshopsBreakingCatalogo,
            evento.precioWorkshopBundle3MXNCentavos,
        );
    } else if (paquete.incluyeWorkshops) {
        total = paquete.precioMXNCentavos;
    } else {
        total =
            paquete.precioMXNCentavos +
            precioWorkshopsCatalogo(workshopsSeleccionados, workshopsBreakingCatalogo, evento.precioWorkshopBundle3MXNCentavos) +
            precioWorkshopsCatalogo(
                workshopsOpenStyleSeleccionados,
                workshopsOpenStyleCatalogo,
                evento.precioWorkshopBundle3MXNCentavos,
            );
    }

    if (opciones.agregarOpenStyle) {
        total += evento.precioOpenStyleAddonMXNCentavos ?? 0;
    }

    if ((opciones.preventaActiva ?? false) && paquete.elegiblePreventa) {
        const porcentaje = evento.preventaPorcentajeDescuento ?? 0;
        total = Math.round(total * (1 - porcentaje));
    }

    return total;
}

export function preventaVigentePorFechaCatalogo(evento: EventoActivo | null, ahora: Date = new Date()): boolean {
    if (!evento?.preventaFechaInicio || !evento?.preventaFechaFin) return false;
    return ahora >= new Date(evento.preventaFechaInicio) && ahora <= new Date(evento.preventaFechaFin);
}

export type PreventaEstado = { activa: boolean; lugaresRestantes: number };

export async function getPreventaEstado(): Promise<PreventaEstado> {
    try {
        const response = await fetch(`${API_URL}/api/registrations/preventa-estado`);
        const data = (await parseJsonSafely(response)) as Partial<PreventaEstado> | null;

        if (!response.ok || !data) {
            return { activa: false, lugaresRestantes: 0 };
        }

        return { activa: Boolean(data.activa), lugaresRestantes: Number(data.lugaresRestantes ?? 0) };
    } catch (error) {
        console.error("Error al conectar con /api/registrations/preventa-estado", error);
        return { activa: false, lugaresRestantes: 0 };
    }
}

export type RegistrationBySession = {
    estatusPago?: "PENDIENTE" | "PAGADO" | "FALLIDO" | "REEMBOLSADO";
    nombres?: string;
    apellidos?: string;
    nombreArtistico?: string;
    tipoBoleto?: string;
    categoriaLabel?: string;
    competidorId?: string | null;
    qrDataUrl?: string;
    fotoUrl?: string | null;
    evento?: { nombre: string; fechaInicio: string; fechaFin: string; ubicacion: string | null } | null;
    error?: string;
};

export async function getRegistrationBySession(sessionId: string): Promise<ApiResult<RegistrationBySession>> {
    try {
        const response = await fetch(`${API_URL}/api/registrations/by-session/${sessionId}`);
        const data = (await parseJsonSafely(response)) as RegistrationBySession | null;

        if (!response.ok || !data) {
            return { ok: false, error: data?.error ?? "No se encontró tu registro." };
        }

        return { ok: true, data };
    } catch (error) {
        console.error("Error al conectar con /api/registrations/by-session", error);
        return { ok: false, error: "No se pudo conectar con el servidor." };
    }
}

export type CompetidorVista = {
    id: string;
    competidorId: string | null;
    nombreArtistico: string;
    nombres: string;
    apellidos: string;
    fotoUrl: string | null;
} | null;

export type EnfrentamientoVista = {
    id: string;
    categoriaId: string;
    ronda: string;
    rondaNumero: number;
    orden: number;
    competidorA: CompetidorVista;
    competidorB: CompetidorVista;
};

export type CategoriaVistaRegistros = {
    categoriaId: string;
    label: string;
    totalInscritos: number;
    enfrentamientos: EnfrentamientoVista[];
};

export type VistaRegistros = {
    categorias: CategoriaVistaRegistros[];
    generadoEn: string;
};

export async function getVistaRegistros(token: string): Promise<ApiResult<VistaRegistros>> {
    try {
        const response = await fetch(`${API_URL}/api/vista-registros?token=${encodeURIComponent(token)}`);
        const data = (await parseJsonSafely(response)) as (VistaRegistros & { error?: string }) | null;

        if (!response.ok || !data) {
            return { ok: false, error: data?.error ?? "No se pudo cargar la información." };
        }

        return { ok: true, data };
    } catch (error) {
        console.error("Error al conectar con /api/vista-registros", error);
        return { ok: false, error: "No se pudo conectar con el servidor." };
    }
}

export type DesglosePuntajeVista = {
    tecnica: number;
    ejecucion: number;
    vocabulario: number;
    musicalidad: number;
    originalidad: number;
};

export type MiDesgloseBatalla = {
    id: string;
    ronda: string;
    rivalNombre: string | null;
    gane: boolean;
    miPuntaje: number | null;
    miDesglose: DesglosePuntajeVista | null;
};

export type MiDesglose = {
    competidor: { nombre: string; competidorId: string | null; categoria: Categoria };
    preseleccion: { puntajeTotal: number; desglose: DesglosePuntajeVista } | null;
    batallas: MiDesgloseBatalla[];
};

export type MiDesgloseResultadoBusqueda = {
    id: string;
    nombre: string;
    categoria: Categoria;
    competidorId: string | null;
};

// Busca por nombre de competidor (Bboy/Bgirl name) — devuelve candidatos
// para desambiguar si hay más de uno con nombre parecido (ver
// Consulta individual de desglose).
export async function buscarMiDesglose(nombre: string): Promise<ApiResult<{ resultados: MiDesgloseResultadoBusqueda[] }>> {
    try {
        const params = new URLSearchParams({ nombre });
        const response = await fetch(`${API_URL}/api/competencia/mi-desglose/buscar?${params.toString()}`);
        const data = (await parseJsonSafely(response)) as ({ resultados: MiDesgloseResultadoBusqueda[] } & { error?: string }) | null;

        if (!response.ok || !data) {
            return { ok: false, error: data?.error ?? "No se pudo buscar." };
        }

        return { ok: true, data };
    } catch (error) {
        console.error("Error al conectar con /api/competencia/mi-desglose/buscar", error);
        return { ok: false, error: "No se pudo conectar con el servidor." };
    }
}

// Consulta pública (sin login) del desglose detallado de un competidor por
// su id (obtenido con buscarMiDesglose) — ver Consulta individual de
// desglose: el detalle por rubro ya no se proyecta en la pantalla pública,
// se ve acá desde el teléfono.
export async function getMiDesglose(id: string): Promise<ApiResult<MiDesglose>> {
    try {
        const params = new URLSearchParams({ id });
        const response = await fetch(`${API_URL}/api/competencia/mi-desglose?${params.toString()}`);
        const data = (await parseJsonSafely(response)) as (MiDesglose & { error?: string }) | null;

        if (!response.ok || !data) {
            return { ok: false, error: data?.error ?? "No se pudo consultar el desglose." };
        }

        return { ok: true, data };
    } catch (error) {
        console.error("Error al conectar con /api/competencia/mi-desglose", error);
        return { ok: false, error: "No se pudo conectar con el servidor." };
    }
}
