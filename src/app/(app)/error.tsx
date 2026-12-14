"use client";

/** Error al cargar una página: se mantiene la navegación y se puede reintentar. */
export default function ErrorPagina({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="panel px-6 py-10 text-center">
      <h3 className="text-lg text-marino">No se pudo cargar esta página</h3>
      <p className="mx-auto mt-2 max-w-sm text-sm text-suave">
        Puede ser la conexión o la sesión. Reintenta; si sigue igual, vuelve a iniciar sesión.
      </p>
      <div className="mt-5 flex justify-center gap-2">
        <button type="button" onClick={() => retry()} className="btn-primario text-sm">
          Reintentar
        </button>
        <a href="/login" className="btn-secundario text-sm">
          Iniciar sesión
        </a>
      </div>
      {error.digest && <p className="mt-6 text-xs text-tenue">Código: {error.digest}</p>}
    </div>
  );
}
