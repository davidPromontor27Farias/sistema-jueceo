// Nombres/slugs compartidos entre specs — en un archivo aparte (no *.spec.ts)
// a propósito: Playwright trata cada *.spec.ts como un archivo de test por sí
// mismo, así que importar constantes desde OTRO archivo *.spec.ts (en vez de
// desde un módulo plano como este) volvería a ejecutar los `test(...)` de
// ese archivo también dentro de este.
export const NOMBRE_EVENTO_QADIC26 = "QA Playwright Diciembre";
export const SLUG_QADIC26 = "QADIC26";

export const NOMBRE_CATEGORIA_BBOYS = "BBOYS";
export const NOMBRE_CATEGORIA_BGIRLS = "BGIRLS";
export const NOMBRE_CATEGORIA_OPEN = "OPEN 1v1";
export const NOMBRE_CATEGORIA_PUBLICO = "PÚBLICO GENERAL";

export const NOMBRE_PAQUETE_COMPETIDOR = "Pase Competidor";
export const NOMBRE_PAQUETE_PUBLICO = "Acceso General";

export const NOMBRE_WORKSHOP = "Power Moves";
export const NOMBRE_ESCENARIO = "Escenario Principal";
