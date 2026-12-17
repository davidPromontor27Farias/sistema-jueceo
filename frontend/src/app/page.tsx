import Image from "next/image";
import { Suspense } from "react";
import InicioContenido from "@/components/home/InicioContenido";
import { ChispasFondo } from "./pantalla/SecuenciaBatalla";

// Home pública (sin login): sección PRINCIPAL del sitio al entrar a
// thebossbreaking.com. Tabs 2026 (resultados cerrados, activo por default) /
// 2027 (todavía no existe edición, placeholder). Mismo patrón visual que
// /resultados — fondo "aurora" + chispas fijo detrás, contenido scrollea
// normal para que funcione bien en celular.
export default function Home() {
    return (
        <main className="relative min-h-screen bg-boss-black pb-16">
            {/* Header a todo lo ancho (ver public/header-breaking.jpg) — va
                FUERA del padding del resto del contenido (ese padding vive en
                el div de abajo) para que la foto llegue borde a borde, con el
                logo y el título encima de una capa oscura. z-20 para quedar
                por encima de las manchas "aurora" fixed de más abajo. */}
            <header className="relative z-20 flex h-screen w-full items-center overflow-hidden">
                {/* bg-fixed (no next/image) a propósito: es lo que da el parallax —
                    el fondo queda fijo al viewport y el resto del contenido se
                    desplaza "encima" al hacer scroll. Un <img> no puede hacer eso,
                    solo background-image vía CSS. */}
                <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-[url('/header-breaking.jpg')] bg-cover bg-center bg-fixed"
                />
                <div className="absolute inset-0 bg-boss-black/65" />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-boss-black" />

                <div className="relative mx-auto flex w-full max-w-6xl flex-col items-start gap-2 px-4 sm:px-8">
                    <Image
                        src="/the-boss-logo-transparente.png"
                        alt="THE BOSS — Breaking Battles"
                        width={1537}
                        height={1023}
                        priority
                        className="h-16 w-auto drop-shadow-[0_4px_16px_rgba(0,0,0,0.7)] sm:h-20 md:h-24"
                    />
                    <h1
                        className="font-display text-5xl uppercase italic leading-none text-white sm:text-7xl md:text-8xl"
                        style={{
                            WebkitTextStroke: "1.5px var(--color-boss-red)",
                            textShadow: "0 0 18px var(--color-boss-red), 0 0 40px var(--color-boss-red)",
                        }}
                    >
                        The Boss Breaking
                    </h1>
                </div>
            </header>

            <div className="pointer-events-none fixed -left-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-boss-blue/20 blur-[130px] animate-deriva-a" />
            <div className="pointer-events-none fixed -bottom-48 -right-32 h-[34rem] w-[34rem] rounded-full bg-boss-red/20 blur-[130px] animate-deriva-b" />
            <div className="pointer-events-none fixed inset-0">
                <ChispasFondo />
            </div>

            <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center px-4 pt-8 sm:px-8">
                <p
                    className="mt-[40px] w-full text-left font-display text-3xl uppercase italic leading-none text-white sm:text-5xl"
                    style={{
                        WebkitTextStroke: "1.5px var(--color-boss-red)",
                        textShadow: "0 0 16px var(--color-boss-red), 0 0 32px var(--color-boss-red)",
                    }}
                >
                    Resultados por edición
                </p>

                <Suspense fallback={<p className="mt-8 text-boss-gray">Cargando...</p>}>
                    <InicioContenido />
                </Suspense>
            </div>
        </main>
    );
}
