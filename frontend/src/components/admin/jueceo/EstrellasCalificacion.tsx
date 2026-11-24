export function EstrellasCalificacion({ valor, onCambio }: { valor: number; onCambio: (valor: number) => void }) {
    return (
        <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((estrella) => (
                <button
                    key={estrella}
                    type="button"
                    onClick={() => onCambio(estrella)}
                    aria-label={`${estrella} estrella${estrella > 1 ? "s" : ""}`}
                    aria-pressed={valor >= estrella}
                    className="p-0.5 text-2xl leading-none transition-colors"
                >
                    <span className={valor >= estrella ? "text-boss-red" : "text-boss-border"}>★</span>
                </button>
            ))}
        </div>
    );
}
