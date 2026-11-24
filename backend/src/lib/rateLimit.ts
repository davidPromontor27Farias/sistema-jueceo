import rateLimit from "express-rate-limit";

// Crear registro + sesión de Stripe: limita spam de registros/checkouts por IP.
export const registrationCreateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados intentos, intenta de nuevo más tarde" },
});

// Consulta de estatus de pago: el frontend hace polling (~20 veces cada 2.5s tras pagar).
export const registrationStatusLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiadas solicitudes, intenta de nuevo más tarde" },
});

// Check-in de QR en la entrada: deja escanear seguido pero frena fuerza bruta.
export const accessVerifyLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados intentos, espera un momento" },
});

// Login de administradores: frena fuerza bruta de contraseña.
export const adminLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados intentos, intenta de nuevo más tarde" },
});

// Vista de solo lectura (sin login) para que el cliente vea cómo van los
// registros: protegida por token, pero igual se limita por si el enlace se
// comparte de más o alguien intenta adivinar el token a fuerza bruta.
export const vistaRegistrosLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiadas solicitudes, intenta de nuevo más tarde" },
});

// Consulta pública de "mi desglose" (competidorId + correo, sin login):
// deja reintentar si el competidor se equivoca al escribir, pero frena
// fuerza bruta de alguien tratando de adivinar los datos de otro competidor.
export const miDesgloseLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados intentos, espera unos minutos e intenta de nuevo" },
});
