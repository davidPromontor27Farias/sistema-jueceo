import { useFormContext } from "react-hook-form";
import { useState } from "react";
import { Field, inputClass } from "../components/Field";
import { ESTADOS_MEXICO, formatearMXN } from "@/config/catalog";
import { calcularPrecioTotalCatalogo, type CategoriaCatalogo, type PaqueteCatalogo } from "@/lib/api";
import { calcularEdadDesde, type RegistrationFormValues } from "@/types/registrationForm";
import { useCatalogoEvento } from "../CatalogoEventoContext";

export function StepCategoria() {
    const catalogo = useCatalogoEvento();
    const {
        register,
        watch,
        setValue,
        formState: { errors },
    } = useFormContext<RegistrationFormValues>();

    const tipoParticipacion = watch("tipoParticipacion");
    const sexo = watch("sexo");
    const fechaNacimiento = watch("fechaNacimiento");
    const categoriaId = watch("categoriaId");
    const academiaCrew = watch("academiaCrew");
    const paqueteId = watch("paqueteId");
    const workshopsSeleccionados = watch("workshopsSeleccionados") ?? [];
    const workshopsOpenStyleSeleccionados = watch("workshopsOpenStyleSeleccionados") ?? [];
    const agregarOpenStyle = watch("agregarOpenStyle") ?? false;
    const pagarPorAnticipo = watch("pagarPorAnticipo") ?? false;

    const esPublico = tipoParticipacion === "PUBLICO";

    const [otraAcademia, setOtraAcademia] = useState(
        () => !!academiaCrew && !catalogo.academias.includes(academiaCrew),
    );

    const edad = fechaNacimiento ? calcularEdadDesde(new Date(fechaNacimiento)) : NaN;

    const categoriaDisponible = (categoria: CategoriaCatalogo) => {
        if (Number.isNaN(edad)) return true;
        if (categoria.minEdad !== null && edad < categoria.minEdad) return false;
        if (categoria.maxEdad !== null && edad > categoria.maxEdad) return false;
        if (categoria.sexoPermitido.length > 0 && sexo && !categoria.sexoPermitido.includes(sexo)) return false;
        return true;
    };

    const categoriasDisponibles = catalogo.categorias
        .filter((c) => c.tipoParticipacion === (esPublico ? "PUBLICO" : "COMPETIDOR"))
        .sort((a, b) => a.orden - b.orden);

    const paquetesDelTipo = catalogo.paquetes
        .filter((p) => p.tipoParticipacion === (esPublico ? "PUBLICO" : "COMPETIDOR"))
        .sort((a, b) => a.orden - b.orden);
    // Los paquetes "solo workshops" no se eligen desde este selector (se ven en
    // el listado de costos, pero no hay todavía un flujo de compra separado
    // para ellos) — mismo comportamiento que tenía el catálogo estático.
    const paquetesSeleccionables = paquetesDelTipo.filter((p) => !p.esSoloWorkshops);

    const categoriaSeleccionada = catalogo.categorias.find((c) => c.id === categoriaId);
    const paqueteSeleccionado = catalogo.paquetes.find((p) => p.id === paqueteId);

    const permiteWorkshopsAdicionales =
        !esPublico && !!paqueteSeleccionado && !paqueteSeleccionado.incluyeWorkshops && !paqueteSeleccionado.esSoloWorkshops;
    const mostrarPreguntaOpenStyle = !esPublico && !!categoriaSeleccionada && !categoriaSeleccionada.esOpenStyle;

    const workshopsBreaking = catalogo.workshops.filter((w) => w.tipo === "BREAKING").sort((a, b) => a.numero - b.numero);
    const workshopsOpenStyle = catalogo.workshops
        .filter((w) => w.tipo === "OPEN_STYLE")
        .sort((a, b) => a.numero - b.numero);

    // Sin el 20% de preventa: en esta sección solo se refleja el descuento por
    // volumen de los 3 workshops. El 20% de "primeros 50" se muestra únicamente
    // en el Resumen (paso final), sobre el total.
    const precioTotal =
        catalogo.evento && paqueteSeleccionado
            ? calcularPrecioTotalCatalogo(
                  catalogo.evento,
                  paqueteSeleccionado,
                  catalogo.workshops,
                  workshopsSeleccionados,
                  workshopsOpenStyleSeleccionados,
                  { agregarOpenStyle },
              )
            : 0;

    const toggleWorkshop = (numero: number) => {
        const actual = workshopsSeleccionados ?? [];
        const siguiente = actual.includes(numero) ? actual.filter((n) => n !== numero) : [...actual, numero];
        setValue("workshopsSeleccionados", siguiente, { shouldValidate: true });
    };

    const toggleWorkshopOpenStyle = (numero: number) => {
        const actual = workshopsOpenStyleSeleccionados ?? [];
        const siguiente = actual.includes(numero) ? actual.filter((n) => n !== numero) : [...actual, numero];
        setValue("workshopsOpenStyleSeleccionados", siguiente, { shouldValidate: true });
    };

    const precioPaquete = (paquete: PaqueteCatalogo) => paquete.precioMXNCentavos;

    return (
        <>
            <Field label="Selecciona tu categoría" error={errors.categoriaId?.message}>
                <select
                    {...register("categoriaId", {
                        onChange: (e) => {
                            const categoria = catalogo.categorias.find((c) => c.id === e.target.value);
                            if (categoria?.esOpenStyle) {
                                setValue("agregarOpenStyle", false, { shouldValidate: false });
                            }
                            if (!categoria?.permiteAnticipo) {
                                setValue("pagarPorAnticipo", false, { shouldValidate: false });
                            }
                        },
                    })}
                    className={inputClass}
                    defaultValue=""
                >
                    <option value="">Selecciona una categoría</option>
                    {categoriasDisponibles.map((categoria) => (
                        <option key={categoria.id} value={categoria.id} disabled={!categoriaDisponible(categoria)}>
                            {categoria.nombre}
                            {categoria.comentario ? ` (${categoria.comentario})` : ""}
                            {!categoriaDisponible(categoria) ? " (no disponible)" : ""}
                        </option>
                    ))}
                </select>
            </Field>

            {mostrarPreguntaOpenStyle && catalogo.evento && (
                <Field label="¿Quieres competir en Open Style 1 vs 1?">
                    <div className="flex flex-wrap gap-4">
                        <label className="flex items-center gap-2 text-sm text-foreground">
                            <input
                                type="radio"
                                name="agregarOpenStyle"
                                className="h-4 w-4 accent-boss-red"
                                checked={agregarOpenStyle === true}
                                onChange={() => setValue("agregarOpenStyle", true, { shouldValidate: true })}
                            />
                            Sí — Agregar {formatearMXN(catalogo.evento.precioOpenStyleAddonMXNCentavos ?? 0)}
                        </label>
                        <label className="flex items-center gap-2 text-sm text-foreground">
                            <input
                                type="radio"
                                name="agregarOpenStyle"
                                className="h-4 w-4 accent-boss-red"
                                checked={agregarOpenStyle === false}
                                onChange={() => setValue("agregarOpenStyle", false, { shouldValidate: true })}
                            />
                            No
                        </label>
                    </div>
                </Field>
            )}

            <Field label="Estado" error={errors.estado?.message}>
                <select {...register("estado")} className={inputClass} defaultValue="">
                    <option value="">
                        Selecciona un estado
                    </option>
                    {ESTADOS_MEXICO.map((estado) => (
                        <option key={estado} value={estado}>
                            {estado}
                        </option>
                    ))}
                </select>
            </Field>

            <Field label="Ciudad" error={errors.ciudad?.message}>
                <input {...register("ciudad")} className={inputClass} />
            </Field>

            {!esPublico && (
                <Field label="Academia / Crew (opcional)" error={errors.academiaCrew?.message}>
                    <select
                        className={inputClass}
                        value={otraAcademia ? "__otra__" : (academiaCrew ?? "")}
                        onChange={(e) => {
                            const valor = e.target.value;
                            if (valor === "__otra__") {
                                setOtraAcademia(true);
                                setValue("academiaCrew", "", { shouldValidate: false });
                            } else {
                                setOtraAcademia(false);
                                setValue("academiaCrew", valor, { shouldValidate: true });
                            }
                        }}
                    >
                        <option value="">Ninguna</option>
                        {catalogo.academias.map((a) => (
                            <option key={a} value={a}>
                                {a}
                            </option>
                        ))}
                        <option value="__otra__">Otra… (escribir)</option>
                    </select>
                    {otraAcademia && (
                        <input
                            {...register("academiaCrew")}
                            className={`${inputClass} mt-2`}
                            placeholder="Escribe tu academia o crew"
                            autoFocus
                        />
                    )}
                </Field>
            )}

            <div className="rounded-lg border border-boss-border bg-boss-black/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-boss-gray">
                    Costos
                </h3>
                <ul className="space-y-3 text-sm text-foreground">
                    {paquetesDelTipo.map((paquete) => (
                        <li key={paquete.id}>
                            <div className="flex justify-between gap-3">
                                <span>{paquete.nombre}</span>
                                <span className="text-right">
                                    <span className="text-boss-green">{formatearMXN(precioPaquete(paquete))}</span>
                                </span>
                            </div>
                            <p className="mt-1 text-sm text-boss-gray">{paquete.descripcion}</p>
                        </li>
                    ))}
                    {!esPublico && workshopsBreaking.length > 0 && (
                        <li className="space-y-1.5 text-sm text-boss-gray">
                            <p className="font-semibold text-foreground">Breaking</p>
                            {workshopsBreaking.map((w) => (
                                <p key={w.id}>
                                    Workshop {w.numero} — {w.nombre} — {w.instructor} (
                                    {formatearMXN(w.precioIndividualMXNCentavos)})
                                </p>
                            ))}
                            {workshopsOpenStyle.length > 0 && (
                                <>
                                    <p className="pt-1.5 font-semibold text-foreground">Open Style</p>
                                    {workshopsOpenStyle.map((w) => (
                                        <p key={w.id}>
                                            Workshop {w.numero} — {w.nombre} — {w.instructor} (
                                            {formatearMXN(w.precioIndividualMXNCentavos)})
                                        </p>
                                    ))}
                                </>
                            )}
                        </li>
                    )}
                </ul>
            </div>

            <Field label="Paquete" error={errors.paqueteId?.message}>
                <select {...register("paqueteId")} className={inputClass} defaultValue="">
                    <option value="">
                        Selecciona un paquete
                    </option>
                    {paquetesSeleccionables.map((paquete) => (
                        <option key={paquete.id} value={paquete.id}>
                            {paquete.nombre}
                        </option>
                    ))}
                </select>
                {paqueteSeleccionado && <p className="mt-1.5 text-xs text-boss-gray">{paqueteSeleccionado.descripcion}</p>}
            </Field>

            {permiteWorkshopsAdicionales && workshopsBreaking.length > 0 && (
                <Field label="Workshops Breaking (opcional, 1 a 3)">
                    <div className="flex flex-wrap gap-4">
                        {workshopsBreaking.map((w) => (
                            <label key={w.id} className="flex items-center gap-2 text-sm text-foreground">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 accent-boss-red"
                                    checked={workshopsSeleccionados.includes(w.numero)}
                                    onChange={() => toggleWorkshop(w.numero)}
                                />
                                Workshop {w.numero}
                            </label>
                        ))}
                    </div>
                </Field>
            )}

            {permiteWorkshopsAdicionales && workshopsOpenStyle.length > 0 && (
                <Field label="Workshops Open Style (opcional, 1 a 3)">
                    <div className="flex flex-wrap gap-4">
                        {workshopsOpenStyle.map((w) => (
                            <label key={w.id} className="flex items-center gap-2 text-sm text-foreground">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 accent-boss-red"
                                    checked={workshopsOpenStyleSeleccionados.includes(w.numero)}
                                    onChange={() => toggleWorkshopOpenStyle(w.numero)}
                                />
                                Workshop {w.numero}
                            </label>
                        ))}
                    </div>
                </Field>
            )}

            {paqueteSeleccionado && (
                <div className="flex items-center justify-between rounded-md border border-boss-red/40 bg-boss-red/10 px-4 py-3">
                    <span className="text-sm font-semibold uppercase tracking-wide text-white">Costo total</span>
                    <span className="font-display text-lg text-boss-red">{formatearMXN(precioTotal)}</span>
                </div>
            )}

            {categoriaSeleccionada?.permiteAnticipo && (
                <div className="rounded-lg border border-boss-border bg-boss-black/40 p-4">
                    <label className="flex items-start gap-3 text-sm text-foreground">
                        <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 accent-boss-red"
                            checked={pagarPorAnticipo}
                            onChange={(e) => setValue("pagarPorAnticipo", e.target.checked, { shouldValidate: true })}
                        />
                        <span>
                            <span className="font-semibold text-white">Pagar en 3 partes (anticipo)</span>
                            <br />
                            Paga 1/3 ahora para asegurar tu lugar; te daremos seguimiento para completar las otras 2
                            cuotas más adelante. El monto total es el mismo, solo se divide en 3 pagos.
                        </span>
                    </label>
                    {pagarPorAnticipo && paqueteSeleccionado && (
                        <p className="mt-2 text-xs text-boss-gray">
                            Hoy pagarás aprox. <span className="font-semibold text-boss-green">{formatearMXN(Math.round(precioTotal / 3))}</span>{" "}
                            (1/3 del total). El monto exacto de cada cuota se confirma al generar tu pago.
                        </p>
                    )}
                </div>
            )}
        </>
    );
}
