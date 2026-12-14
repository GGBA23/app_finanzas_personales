"use client";

/**
 * Último recurso si falla el layout raíz. No carga los estilos de la app,
 * por eso lleva los suyos (mismos colores).
 */
export default function ErrorGlobal({
  error,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#e8eef0",
          color: "#0f2230",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
          padding: 24,
        }}
      >
        <div>
          <h1 style={{ fontSize: 20, margin: 0 }}>No se pudo cargar la app</h1>
          <p style={{ color: "#5d6e79", fontSize: 14 }}>
            Puede ser la conexión o la sesión. Vuelve a cargar la página.
          </p>
          {/* Recarga completa: también renueva la sesión en el servidor. */}
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              border: 0,
              cursor: "pointer",
              display: "inline-block",
              marginTop: 8,
              padding: "10px 18px",
              borderRadius: 12,
              background: "#0f2230",
              color: "#e8eef0",
              fontSize: 14,
            }}
          >
            Volver a cargar
          </button>
          {error.digest && (
            <p style={{ color: "#8796a0", fontSize: 12, marginTop: 24 }}>Código: {error.digest}</p>
          )}
        </div>
      </body>
    </html>
  );
}
