import { z } from "zod";
import { ESTADOS_MEXICO } from "../config/catalog";

const SOLO_LETRAS = /^[A-Za-zÁÉÍÓÚÑáéíóúñ'\-\s]+$/;
const TELEFONO_10_DIGITOS = /^\d{10}$/;
const INSTAGRAM_USUARIO = /^@[A-Za-z0-9._]{1,30}$/;
const CLOUDINARY_URL = /^https:\/\/res\.cloudinary\.com\//;

export function calcularEdad(fechaNacimiento: Date): number {
    const hoy = new Date();
    let edad = hoy.getFullYear() - fechaNacimiento.getFullYear();
    const noHaCumplidoAnios =
        hoy.getMonth() < fechaNacimiento.getMonth() ||
        (hoy.getMonth() === fechaNacimiento.getMonth() && hoy.getDate() < fechaNacimiento.getDate());

    if (noHaCumplidoAnios) edad--;
    return edad;
}

// Solo valida FORMA (tipos, regex, uuid) — las reglas de NEGOCIO (edad/sexo
// de la categoría, si el paquete exige foto/reglamento, si el addon de Open
// Style aplica) ya no pueden vivir en un schema estático: dependen del
// catálogo del evento activo en la base de datos (Sub-fase B, "Eventos
// dinámicos"). Esas reglas se validan en el handler de la ruta, después de
// resolver categoriaId/paqueteId contra ese catálogo — ver
// backend/src/routes/registrations.ts.
export const registrationSchema = z.object({
    nombres: z.string().trim().min(1).regex(SOLO_LETRAS, "Solo letras"),
    apellidos: z.string().trim().min(1).regex(SOLO_LETRAS, "Solo letras"),
    nombreArtistico: z.string().trim().max(50).optional().or(z.literal("")),
    fechaNacimiento: z.coerce.date(),
    categoriaId: z.string().uuid(),
    sexo: z.enum(["MASCULINO", "FEMENINO"]),
    nacionalidad: z.string().trim().min(1),
    estado: z.enum(ESTADOS_MEXICO),
    ciudad: z.string().trim().min(1),
    correo: z.string().trim().email(),
    telefono: z.string().regex(TELEFONO_10_DIGITOS, "Debe tener 10 dígitos"),
    instagram: z.string().regex(INSTAGRAM_USUARIO, "Formato @usuario").optional(),
    academiaCrew: z.string().trim().optional(),
    contactoEmergencia: z.string().trim().optional(),
    fotoUrl: z
        .string()
        .url()
        .regex(CLOUDINARY_URL, "La foto debe subirse desde el formulario")
        .optional()
        .or(z.literal("")),
    paqueteId: z.string().uuid(),
    workshopsSeleccionados: z.array(z.number().int().min(1).max(3)).max(3).default([]),
    workshopsOpenStyleSeleccionados: z.array(z.number().int().min(1).max(3)).max(3).default([]),
    agregarOpenStyle: z.boolean().default(false),
    codigoDescuento: z.string().trim().max(50).optional().or(z.literal("")),
    aceptaReglamento: z.boolean().default(false),
    aceptaAvisoPrivacidad: z.literal(true),
    aceptaPoliticaCancelacion: z.literal(true),
    // Solo se honra si la categoría seleccionada tiene permiteAnticipo === true
    // (validado server-side en el handler, ver backend/src/routes/registrations.ts)
    // — no confiamos en este flag del cliente sin esa validación.
    pagarPorAnticipo: z.boolean().optional(),
});

export type RegistrationInput = z.infer<typeof registrationSchema>;
