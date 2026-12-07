import { z } from "zod";
import { ESTADOS_MEXICO } from "@/config/catalog";
import type { CatalogoEventoActivo } from "@/lib/api";

const SOLO_LETRAS = /^[A-Za-zÁÉÍÓÚÑáéíóúñ'\-\s]+$/;
const TELEFONO_10_DIGITOS = /^\d{10}$/;
const INSTAGRAM_USUARIO = /^@[A-Za-z0-9._]{1,30}$/;

function calcularEdad(fechaNacimiento: Date): number {
    const hoy = new Date();
    let edad = hoy.getFullYear() - fechaNacimiento.getFullYear();
    const noHaCumplidoAnios =
        hoy.getMonth() < fechaNacimiento.getMonth() ||
        (hoy.getMonth() === fechaNacimiento.getMonth() && hoy.getDate() < fechaNacimiento.getDate());
    if (noHaCumplidoAnios) edad--;
    return edad;
}

export function calcularEdadDesde(fechaNacimiento: Date): number {
    return calcularEdad(fechaNacimiento);
}

// Mismas reglas de negocio que backend/src/types/registration.ts +
// backend/src/routes/registrations.ts, pero evaluadas contra el catálogo del
// evento ACTIVO ya cargado en el wizard (ver getCatalogoEventoActivo) en vez
// de tablas estáticas de catalog.ts — así, cambiar categorías/paquetes/
// workshops desde el admin se refleja aquí sin tocar código (Sub-fase B,
// "Eventos dinámicos"). El backend sigue siendo la fuente de verdad: esto
// solo mejora la experiencia antes de enviar.
export function buildRegistrationFormSchema(catalogo: CatalogoEventoActivo) {
    return z
        .object({
            tipoParticipacion: z.enum(["COMPETIDOR", "PUBLICO"], { message: "Selecciona cómo participarás" }),
            nombres: z.string().trim().min(1, "Requerido").regex(SOLO_LETRAS, "Solo letras"),
            apellidos: z.string().trim().min(1, "Requerido").regex(SOLO_LETRAS, "Solo letras"),
            nombreArtistico: z.string().trim().max(50).optional().or(z.literal("")),
            fechaNacimiento: z.coerce.date({ message: "Fecha inválida" }),
            categoriaId: z.string().min(1, "Selecciona una categoría"),
            sexo: z.enum(["MASCULINO", "FEMENINO"], { message: "Selecciona una opción" }),
            nacionalidad: z.string().trim().min(1, "Requerido"),
            estado: z.enum(ESTADOS_MEXICO, { message: "Selecciona un estado" }),
            ciudad: z.string().trim().min(1, "Requerido"),
            correo: z.string().trim().email("Correo inválido"),
            telefono: z.string().regex(TELEFONO_10_DIGITOS, "Debe tener 10 dígitos"),
            instagram: z.string().regex(INSTAGRAM_USUARIO, "Formato @usuario").optional().or(z.literal("")),
            academiaCrew: z.string().trim().optional(),
            contactoEmergencia: z.string().trim().optional(),
            fotoUrl: z.string().url("Sube tu foto para continuar").optional().or(z.literal("")),
            paqueteId: z.string().min(1, "Selecciona un paquete"),
            workshopsSeleccionados: z.array(z.number().int().min(1).max(3)).max(3).default([]),
            workshopsOpenStyleSeleccionados: z.array(z.number().int().min(1).max(3)).max(3).default([]),
            agregarOpenStyle: z.boolean().default(false),
            // Solo aplica si la categoría elegida tiene permiteAnticipo=true
            // (ver StepCategoria.tsx) — paga 1/3 ahora, el resto se da
            // seguimiento después desde Admin > Anticipos.
            pagarPorAnticipo: z.boolean().default(false),
            codigoDescuento: z.string().trim().max(50).optional().or(z.literal("")),
            aceptaReglamento: z.boolean().optional(),
            aceptaAvisoPrivacidad: z.boolean().optional(),
            aceptaPoliticaCancelacion: z.boolean().optional(),
        })
        .superRefine((data, ctx) => {
            const categoria = catalogo.categorias.find((c) => c.id === data.categoriaId);
            const paquete = catalogo.paquetes.find((p) => p.id === data.paqueteId);
            const edad = calcularEdad(data.fechaNacimiento);

            if (!categoria) {
                ctx.addIssue({ code: "custom", path: ["categoriaId"], message: "Selecciona una categoría válida" });
            } else {
                const esCompetidor = categoria.tipoParticipacion === "COMPETIDOR";

                if (data.tipoParticipacion !== categoria.tipoParticipacion) {
                    ctx.addIssue({ code: "custom", path: ["categoriaId"], message: "Selecciona una categoría válida" });
                }
                if (categoria.minEdad !== null && edad < categoria.minEdad) {
                    ctx.addIssue({
                        code: "custom",
                        path: ["categoriaId"],
                        message: `Esta categoría requiere una edad mínima de ${categoria.minEdad} años`,
                    });
                }
                if (categoria.maxEdad !== null && edad > categoria.maxEdad) {
                    ctx.addIssue({
                        code: "custom",
                        path: ["categoriaId"],
                        message: `Esta categoría requiere una edad máxima de ${categoria.maxEdad} años`,
                    });
                }
                if (categoria.sexoPermitido.length > 0 && !categoria.sexoPermitido.includes(data.sexo)) {
                    ctx.addIssue({
                        code: "custom",
                        path: ["categoriaId"],
                        message: "Esta categoría no está disponible para el sexo seleccionado",
                    });
                }
                if (esCompetidor && !data.nombreArtistico) {
                    ctx.addIssue({ code: "custom", path: ["nombreArtistico"], message: "Requerido" });
                }
                if (esCompetidor && !data.fotoUrl) {
                    ctx.addIssue({ code: "custom", path: ["fotoUrl"], message: "Sube tu foto para continuar" });
                }
                if (esCompetidor && !data.aceptaReglamento) {
                    ctx.addIssue({ code: "custom", path: ["aceptaReglamento"], message: "Debes aceptar el reglamento" });
                }
                if (data.agregarOpenStyle && (categoria.esOpenStyle || !esCompetidor)) {
                    ctx.addIssue({
                        code: "custom",
                        path: ["agregarOpenStyle"],
                        message: "El extra de Open Style no aplica aquí",
                    });
                }
                if (data.pagarPorAnticipo && !categoria.permiteAnticipo) {
                    ctx.addIssue({
                        code: "custom",
                        path: ["pagarPorAnticipo"],
                        message: "El pago en 3 partes no aplica para esta categoría",
                    });
                }
            }

            if (!paquete) {
                ctx.addIssue({ code: "custom", path: ["paqueteId"], message: "Selecciona un paquete válido" });
            } else if (categoria && paquete.tipoParticipacion !== categoria.tipoParticipacion) {
                ctx.addIssue({
                    code: "custom",
                    path: ["paqueteId"],
                    message: "Ese paquete no aplica para la categoría seleccionada",
                });
            }

            if (edad < 18 && !data.contactoEmergencia) {
                ctx.addIssue({
                    code: "custom",
                    path: ["contactoEmergencia"],
                    message: "El contacto de emergencia es obligatorio para menores de edad",
                });
            }
            if (!data.aceptaAvisoPrivacidad) {
                ctx.addIssue({
                    code: "custom",
                    path: ["aceptaAvisoPrivacidad"],
                    message: "Debes aceptar el aviso de privacidad",
                });
            }
            if (!data.aceptaPoliticaCancelacion) {
                ctx.addIssue({
                    code: "custom",
                    path: ["aceptaPoliticaCancelacion"],
                    message: "Debes aceptar la política de cancelación",
                });
            }
        });
}

export type RegistrationFormValues = z.infer<ReturnType<typeof buildRegistrationFormSchema>>;
