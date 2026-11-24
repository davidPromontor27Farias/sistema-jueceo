"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { inputClass } from "@/app/registro/components/Field";
import {
    getHistorialAcceso,
    verificarAcceso,
    type AccessVerifyResult,
    type HistorialAccesoItem,
} from "@/lib/adminApi";
import { Alert, Button, PageHeader } from "@/components/admin/ui";
import { HistorialPanel } from "./HistorialPanel";
import { ModalResultado } from "./ModalResultado";

export function EscanerContenido() {
    const videoRef = useRef<HTMLVideoElement>(null);
    const bloqueadoRef = useRef(false);
    const [resultado, setResultado] = useState<AccessVerifyResult | null>(null);
    const [tokenActual, setTokenActual] = useState("");
    const [errorSistema, setErrorSistema] = useState<string | null>(null);
    const [procesando, setProcesando] = useState(false);
    const [camaraError, setCamaraError] = useState<string | null>(null);
    const [manualToken, setManualToken] = useState("");
    const [historial, setHistorial] = useState<HistorialAccesoItem[] | null>(null);

    const cargarHistorial = () => {
        getHistorialAcceso().then((resp) => {
            if (resp.ok) setHistorial(resp.data.historial);
        });
    };

    useEffect(() => {
        cargarHistorial();
        const id = setInterval(cargarHistorial, 5000);
        return () => clearInterval(id);
    }, []);

    useEffect(() => {
        let controls: { stop: () => void } | undefined;
        let cancelado = false;

        async function iniciarCamara() {
            if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
                setCamaraError(
                    "Este navegador bloquea la cámara porque la página no se abrió por HTTPS (o localhost). Usa la entrada manual de abajo.",
                );
                return;
            }

            try {
                const { BrowserQRCodeReader } = await import("@zxing/browser");
                const reader = new BrowserQRCodeReader();
                if (cancelado || !videoRef.current) return;
                controls = await reader.decodeFromVideoDevice(undefined, videoRef.current, (result) => {
                    if (result && !bloqueadoRef.current) {
                        procesarToken(result.getText());
                    }
                });
            } catch (error) {
                console.error("Error iniciando la cámara", error);
                if (!cancelado) {
                    const detalle = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
                    setCamaraError(`No se pudo acceder a la cámara (${detalle}). Usa la entrada manual de abajo.`);
                }
            }
        }

        iniciarCamara();
        return () => {
            cancelado = true;
            controls?.stop();
        };
    }, []);

    async function procesarToken(token: string) {
        const limpio = token.trim();
        if (!limpio || bloqueadoRef.current) return;

        bloqueadoRef.current = true;
        setProcesando(true);
        setErrorSistema(null);

        const respuesta = await verificarAcceso(limpio);

        setProcesando(false);
        if (!respuesta.ok) {
            setErrorSistema(respuesta.error);
            // Sin modal de confirmación que cerrar (fue un error de conexión,
            // no un resultado de escaneo) — se puede volver a intentar de una.
            bloqueadoRef.current = false;
        } else {
            setResultado(respuesta.data);
            setTokenActual(limpio);
            if (respuesta.data.ok) cargarHistorial();
            // La cámara sigue prendida y decodificando de fondo mientras el
            // modal está abierto; bloqueadoRef se mantiene en true (no
            // desbloqueado por un timer) hasta que el staff cierre el modal a
            // mano — así no se procesa un segundo escaneo por debajo mientras
            // todavía están viendo el resultado del primero.
        }
    }

    // Se llama al cerrar el modal (botón "Cerrar" o clic afuera): recién ahí
    // se vuelve a permitir procesar un nuevo escaneo.
    function cerrarModal() {
        setResultado(null);
        bloqueadoRef.current = false;
    }

    const onSubmitManual = (event: FormEvent) => {
        event.preventDefault();
        procesarToken(manualToken);
        setManualToken("");
    };

    return (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <div>
                <PageHeader title="Control de acceso" description="Escanea el QR del boleto en la entrada." />

                <div className="mt-6 overflow-hidden rounded-lg border border-boss-border bg-black">
                    <video ref={videoRef} className="aspect-square w-full max-w-sm mx-auto" muted playsInline />
                </div>

                {camaraError && <p className="mt-3 text-sm text-boss-gray">{camaraError}</p>}

                <form onSubmit={onSubmitManual} className="mt-4 flex max-w-sm gap-2">
                    <input
                        value={manualToken}
                        onChange={(e) => setManualToken(e.target.value)}
                        placeholder="Pegar código manualmente"
                        className={inputClass}
                    />
                    <Button type="submit" variant="primary" disabled={procesando} className="shrink-0 px-4 py-2.5 text-sm">
                        Verificar
                    </Button>
                </form>

                {procesando && <p className="mt-4 text-boss-gray">Verificando...</p>}
                {errorSistema && <div className="mt-4"><Alert>{errorSistema}</Alert></div>}
            </div>

            <HistorialPanel historial={historial} />

            {resultado && (
                <ModalResultado
                    resultado={resultado}
                    qrToken={tokenActual}
                    onCerrar={cerrarModal}
                    onCambioBloqueo={cargarHistorial}
                />
            )}
        </div>
    );
}