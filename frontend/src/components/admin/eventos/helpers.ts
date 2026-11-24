export function centavosAPesos(centavos: number): string {
    return (centavos / 100).toFixed(2);
}

export function pesosACentavos(pesos: string): number {
    return Math.round(Number(pesos) * 100);
}

export function fechaInputValue(iso: string): string {
    return iso.slice(0, 10);
}
