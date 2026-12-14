/** Marca de la app: una billetera con los colores de la paleta (igual que app/icon.svg). */
export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={`shrink-0 ${className}`}>
      <rect width="64" height="64" rx="19" className="fill-marino" />
      <rect x="10" y="18" width="40" height="30" rx="7" className="fill-turquesa" />
      <path d="M14 18l24-7a3 3 0 0 1 4 3v4z" className="fill-coral" />
      <rect x="36" y="27" width="18" height="12" rx="6" className="fill-arena" />
      <circle cx="43" cy="33" r="2.5" className="fill-marino" />
    </svg>
  );
}
