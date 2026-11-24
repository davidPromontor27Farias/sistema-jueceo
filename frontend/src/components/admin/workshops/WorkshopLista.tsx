export function WorkshopLista({
    etiqueta,
    numeros,
    catalogo,
}: {
    etiqueta: string;
    numeros: number[];
    catalogo: Record<number, string>;
}) {
    return (
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-boss-red">{etiqueta}:</span>
            <span className="text-white">
                {[...numeros]
                    .sort((a, b) => a - b)
                    .map((n) => catalogo[n] ?? `Workshop ${n}`)
                    .join(" · ")}
            </span>
        </div>
    );
}
