// El navegador avisa aquí que el usuario está usando la app (escribe, toca).
// No hace nada más: el proxy, que corre antes, ya renovó la cookie de actividad
// o cerró la sesión si estaba vencida.
export function POST() {
  return new Response(null, { status: 204 });
}
