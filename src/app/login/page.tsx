import { FormularioLogin } from "./formulario-login";
import { Logo } from "@/components/logo";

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
          <Logo className="mb-5 h-11 w-11" />
          <h1 className="text-4xl leading-tight text-marino">
            Tus finanzas,
            <br />
            <span className="text-turquesa-osc">al día</span>
          </h1>
          <p className="mt-3 text-sm text-suave">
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
