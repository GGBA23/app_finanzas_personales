import { FormularioLogin } from "./formulario-login";

export default async function PaginaLogin({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const redirectTo =
    typeof params.redirect === "string" && params.redirect.startsWith("/")
      ? params.redirect
      : "/";

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8">
          <div className="mb-5 h-9 w-9 rounded-lg border border-ambar-500/40 bg-ambar-500/10" />
          <h1 className="text-4xl leading-tight text-niebla-100">
            Tus finanzas,
            <br />
            <span className="text-ambar-400">al día</span>
          </h1>
          <p className="mt-3 text-sm text-niebla-500">
            Cuentas, movimientos y crédito disponible en un solo lugar.
          </p>
        </div>

        <div className="panel p-6">
          <FormularioLogin redirectTo={redirectTo} />
        </div>
      </div>
    </main>
  );
}
