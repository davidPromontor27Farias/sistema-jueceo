"use client";

import { z } from "zod";
import { useEffect, useState } from "react";
import Image from "next/image";
import { FormProvider, useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { buildRegistrationFormSchema, type RegistrationFormValues } from "@/types/registrationForm";
import {
    postRegistration,
    getCatalogoEventoActivo,
    type RegistrationPayload,
    type PreventaEstado,
    type CatalogoEventoActivo,
    type EventoActivo,
} from "@/lib/api";
import { usePreventaEstado } from "@/lib/usePreventaEstado";
import { CatalogoEventoProvider } from "./CatalogoEventoContext";
import { StepDatosPersonales } from "./steps/StepDatosPersonales";
import { StepCategoria } from "./steps/StepCategoria";
import { StepContacto } from "./steps/StepContacto";
import { StepLegal } from "./steps/StepLegal";
import { StepResumen } from "./steps/StepResumen";

type FieldName = keyof RegistrationFormValues;

// PENDIENTE: confirmar la sede exacta con el cliente.
const SEDE_EVENTO = "Ciudad de México (sede por confirmar)";

const STEPS: { title: string; fields: FieldName[] }[] = [
    {
        title: "Datos personales",
        fields: ["tipoParticipacion", "nombres", "apellidos", "nombreArtistico", "fechaNacimiento", "sexo", "nacionalidad"],
    },
    {
        title: "Categoría",
        fields: [
            "categoriaId",
            "estado",
            "ciudad",
            "academiaCrew",
            "paqueteId",
            "workshopsSeleccionados",
            "workshopsOpenStyleSeleccionados",
            "agregarOpenStyle",
            "pagarPorAnticipo",
        ],
    },
    { title: "Contacto y foto", fields: ["correo", "telefono", "instagram", "contactoEmergencia", "fotoUrl"] },
    { title: "Legal", fields: ["aceptaReglamento", "aceptaAvisoPrivacidad", "aceptaPoliticaCancelacion"] },
    { title: "Resumen", fields: [] },
];

// Antes de montar el formulario se carga el catálogo del evento ABIERTO
// ahora mismo (categorías/paquetes/workshops/precios) — ver
// getCatalogoEventoActivo. Sin esto, el formulario seguía mostrando datos
// de una edición vieja o hardcodeados aunque el admin ya hubiera creado y
// activado un evento nuevo con precios distintos (Sub-fase B, "Eventos
// dinámicos").
export function RegistroWizard() {
    const [catalogo, setCatalogo] = useState<CatalogoEventoActivo | null>(null);
    const [errorCatalogo, setErrorCatalogo] = useState<string | null>(null);

    useEffect(() => {
        getCatalogoEventoActivo().then((resultado) => {
            if (resultado.ok) {
                setCatalogo(resultado.data);
            } else {
                setErrorCatalogo(resultado.error);
            }
        });
    }, []);

    if (errorCatalogo) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-boss-black px-4 text-center">
                <p className="max-w-md rounded-md border border-red-500/40 bg-red-950/40 p-4 text-sm font-medium text-red-300">
                    {errorCatalogo}
                </p>
            </main>
        );
    }

    if (!catalogo) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-boss-black px-4">
                <p className="text-sm text-boss-gray">Cargando...</p>
            </main>
        );
    }

    if (!catalogo.evento) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-boss-black px-4 text-center">
                <p className="max-w-md text-sm text-boss-gray">
                    No hay ningún evento abierto para registro en este momento. Vuelve a intentarlo más adelante.
                </p>
            </main>
        );
    }

    return (
        <CatalogoEventoProvider catalogo={catalogo}>
            <RegistroWizardForm catalogo={catalogo} />
        </CatalogoEventoProvider>
    );
}

function RegistroWizardForm({ catalogo }: { catalogo: CatalogoEventoActivo }) {
    const preventaEstado = usePreventaEstado();

    const registrationFormSchema = buildRegistrationFormSchema(catalogo);
    const methods = useForm<z.input<typeof registrationFormSchema>, unknown, RegistrationFormValues>({
        mode: "onChange",
        resolver: zodResolver(registrationFormSchema),
        defaultValues: {
            workshopsSeleccionados: [],
            workshopsOpenStyleSeleccionados: [],
            agregarOpenStyle: false,
            pagarPorAnticipo: false,
        },
    });
    const {
        handleSubmit,
        trigger,
        formState: { isSubmitting },
    } = methods;

    const [currentStep, setCurrentStep] = useState(0);
    const [isLeaving, setIsLeaving] = useState(false);
    const [serverError, setServerError] = useState<string | null>(null);

    const goToStep = (step: number) => {
        setIsLeaving(true);
        setTimeout(() => {
            setCurrentStep(step);
            setIsLeaving(false);
        }, 320);
    };

    const goNext = async () => {
        const isStepValid = await trigger(STEPS[currentStep].fields);
        if (!isStepValid) return;
        goToStep(Math.min(currentStep + 1, STEPS.length - 1));
    };

    const goBack = () => {
        goToStep(Math.max(currentStep - 1, 0));
    };

    const onSubmit = async (formValues: RegistrationFormValues) => {
        setServerError(null);

        const payload: RegistrationPayload = {
            ...formValues,
            fechaNacimiento: formValues.fechaNacimiento.toISOString().slice(0, 10),
            instagram: formValues.instagram?.trim() ? formValues.instagram.trim() : undefined,
            academiaCrew: formValues.academiaCrew?.trim() ? formValues.academiaCrew.trim() : undefined,
            contactoEmergencia: formValues.contactoEmergencia?.trim() ? formValues.contactoEmergencia.trim() : undefined,
            fotoUrl: formValues.fotoUrl?.trim() ? formValues.fotoUrl.trim() : undefined,
            codigoDescuento: formValues.codigoDescuento?.trim() ? formValues.codigoDescuento.trim() : undefined,
        };

        const resultado = await postRegistration(payload);
        if (!resultado.ok) {
            setServerError(resultado.error);
            return;
        }
        window.location.assign(resultado.data.checkoutUrl);
    };

    // Si el envío falla la validación, el error puede estar en un campo de una
    // sección anterior que ya no está visible. Regresamos a la primera sección
    // (en orden) que contenga un campo con error, para que se pueda corregir.
    const onInvalid = (formErrors: FieldErrors<z.input<typeof registrationFormSchema>>) => {
        const fieldsWithError = Object.keys(formErrors) as FieldName[];
        const stepWithError = STEPS.findIndex((step) =>
            step.fields.some((field) => fieldsWithError.includes(field)),
        );
        if (stepWithError !== -1) {
            setCurrentStep(stepWithError);
        }
    };

    const esUltimoPaso = currentStep === STEPS.length - 1;

    return (
        <main className="min-h-screen bg-boss-black lg:flex">
            {currentStep === 0 && <BrandPanel preventaEstado={preventaEstado} evento={catalogo.evento} />}

            <div className="px-4 py-12 sm:py-16 lg:flex lg:flex-1 lg:items-center lg:justify-center lg:px-12 lg:py-16">
                <div className="mx-auto w-full max-w-2xl">
                    {currentStep === 0 && (
                        <div className="mb-8 flex flex-col items-center text-center lg:hidden">
                            <HeroBody preventaEstado={preventaEstado} evento={catalogo.evento} />
                        </div>
                    )}

                    <StepTracker total={STEPS.length} current={currentStep} onSelect={goToStep} />

                    <div className="min-h-[420px] rounded-xl border border-boss-border bg-boss-panel/60 p-6 shadow-2xl shadow-black/60 sm:p-8">
                        {serverError && (
                            <p className="mb-6 rounded-md border border-red-500/40 bg-red-950/40 p-3 text-sm font-medium text-red-300">
                                {serverError}
                            </p>
                        )}

                        <FormProvider {...methods}>
                            <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate>
                                <div className={isLeaving ? "animate-section-out" : "animate-section-in"}>
                                    <h2 className="mb-5 flex items-center gap-2 font-display text-lg uppercase tracking-wide text-white">
                                        <span className="h-4 w-1 bg-boss-red" />
                                        {STEPS[currentStep].title}
                                    </h2>

                                    <div className="space-y-5 text-start">
                                        {currentStep === 0 && <StepDatosPersonales />}
                                        {currentStep === 1 && <StepCategoria />}
                                        {currentStep === 2 && <StepContacto />}
                                        {currentStep === 3 && <StepLegal />}
                                        {currentStep === 4 && <StepResumen preventaEstado={preventaEstado} />}
                                    </div>

                                    <div className="mt-6 flex gap-3">
                                        {currentStep > 0 && (
                                            <button
                                                type="button"
                                                onClick={goBack}
                                                className="w-full rounded-md border border-boss-border px-4 py-3.5 font-display text-lg uppercase tracking-wider text-foreground transition-colors hover:border-boss-red"
                                            >
                                                Atrás
                                            </button>
                                        )}
                                        {esUltimoPaso ? (
                                            <button
                                                type="submit"
                                                disabled={isSubmitting}
                                                className="w-full rounded-md bg-boss-red px-4 py-3.5 font-display text-lg uppercase tracking-wider text-white transition-colors hover:bg-boss-red-dark disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {isSubmitting
                                                    ? "Procesando..."
                                                    : catalogo.evento?.esPrueba
                                                      ? "Confirmar registro"
                                                      : "Confirmar y Pagar"}
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={goNext}
                                                className="w-full rounded-md bg-boss-red px-4 py-3.5 font-display text-lg uppercase tracking-wider text-white transition-colors hover:bg-boss-red-dark"
                                            >
                                                Siguiente
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </form>
                        </FormProvider>
                    </div>
                </div>
            </div>
        </main>
    );
}

// Texto/imagen por defecto cuando el evento no tiene contenido propio
// configurado desde el admin (tab "Textos", ver PanelContenido en
// admin/eventos/page.tsx) — Evento.heroTitulo/heroBullets/heroImagenUrl.
const HERO_TITULO_DEFAULT = "¡Sé parte del evento que revolucionará el Breaking en México!";
const HERO_BULLETS_DEFAULT = [
    "8 categorías oficiales",
    "Jueceo y resultados digitales.",
    "Workshops con invitados internacionales.",
];
const HERO_IMAGEN_DEFAULT = "/the-boss-logo.png";

// Bloque de marca (logo, mensaje de bienvenida y preventa). Se muestra una sola
// vez, solo en el primer paso del registro, tanto en el panel lateral de
// escritorio (BrandPanel) como arriba del formulario en móvil.
function HeroBody({ preventaEstado, evento }: { preventaEstado: PreventaEstado | null; evento: EventoActivo | null }) {
    const preventaActiva = preventaEstado?.activa ?? false;
    const titulo = evento?.heroTitulo?.trim() || HERO_TITULO_DEFAULT;
    const bullets = evento?.heroBullets && evento.heroBullets.length > 0 ? evento.heroBullets : HERO_BULLETS_DEFAULT;
    const imagenUrl = evento?.heroImagenUrl || HERO_IMAGEN_DEFAULT;
    const esImagenPersonalizada = Boolean(evento?.heroImagenUrl);

    return (
        <>
            <Image
                src={imagenUrl}
                alt="THE BOSS — Breaking Battles"
                width={271}
                height={180}
                priority
                unoptimized={esImagenPersonalizada}
                className="mx-auto object-contain drop-shadow-[0_0_30px_rgba(226,9,26,0.3)] lg:mx-0"
            />

            <h1 className="mt-4 font-display text-2xl uppercase leading-[1.05] tracking-wide text-white sm:text-3xl">
                {titulo}
            </h1>

            <ul className="mt-4 space-y-1.5 text-left">
                {bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5 text-foreground">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-boss-red/20 text-[10px] text-boss-red">
                            ✓
                        </span>
                        {bullet}
                    </li>
                ))}
            </ul>

            <p className="mt-5 font-display text-base uppercase tracking-wide text-white">
                Tu lugar en la historia empieza <span className="text-boss-red">aquí</span> →
            </p>

            {preventaActiva && (
                <div className="mt-6 rounded-md border border-boss-green/40 bg-boss-green/10 px-4 py-3 text-left">
                    <p className="font-display text-sm uppercase tracking-widest text-boss-green">
                        Preventa Fundadores · 20% OFF
                    </p>
                    <p className="mt-1 text-xs text-boss-gray">
                        El 20% se descuenta sobre el total de tu compra (cualquier paquete, workshops y extras
                        incluidos). Únicamente a los primeros 50 lugares{" "}
                        {typeof preventaEstado?.lugaresRestantes === "number" && (
                            <>
                                (quedan <span className="font-semibold text-boss-green">{preventaEstado.lugaresRestantes}</span>{" "}
                                disponibles)
                            </>
                        )}
                        . Solo durante julio o hasta agotar existencias.
                    </p>
                </div>
            )}
        </>
    );
}

function BrandPanel({
    preventaEstado,
    evento,
}: {
    preventaEstado: PreventaEstado | null;
    evento: EventoActivo | null;
}) {
    return (
        <aside className="relative hidden border-r border-boss-border bg-boss-black lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[44%] lg:flex-col lg:justify-center lg:overflow-hidden lg:px-10 lg:py-8 xl:px-14">
            <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-boss-red/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-boss-green/10 blur-3xl" />

            <div className="relative">
                <HeroBody preventaEstado={preventaEstado} evento={evento} />
            </div>
        </aside>
    );
}

function StepTracker({
    total,
    current,
    onSelect,
}: {
    total: number;
    current: number;
    onSelect: (step: number) => void;
}) {
    return (
        <div className="mb-8 flex flex-wrap items-center justify-center gap-y-2">
            {Array.from({ length: total }).map((_, i) => {
                const isDone = i < current;
                const isActive = i === current;
                const isReachable = i <= current;
                return (
                    <div key={i} className="flex items-center">
                        <button
                            type="button"
                            disabled={!isReachable}
                            onClick={() => onSelect(i)}
                            aria-label={`Ir a la sección ${i + 1}`}
                            aria-current={isActive ? "step" : undefined}
                            className={[
                                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 font-display text-sm transition-colors",
                                isReachable ? "cursor-pointer" : "cursor-not-allowed",
                                isDone
                                    ? "border-boss-red bg-boss-red text-white hover:bg-boss-red-dark"
                                    : isActive
                                        ? "border-boss-red text-boss-red shadow-[0_0_12px_rgba(226,9,26,0.6)]"
                                        : "border-boss-border text-boss-gray",
                            ].join(" ")}
                        >
                            {i + 1}
                        </button>
                        {i < total - 1 && (
                            <div
                                className={`h-[2px] w-6 transition-colors sm:w-10 ${
                                    isDone ? "bg-boss-red" : "bg-boss-border"
                                }`}
                            />
                        )}
                    </div>
                );
            })}
        </div>
    );
}
