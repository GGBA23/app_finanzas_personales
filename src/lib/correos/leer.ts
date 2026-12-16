import { leerCorreoBCP, type ResultadoLectura } from "./parser";
import { leerCorreoYape } from "./yape";

/** Lee el texto de un correo según quién lo envió (columna `banco` del evento). */
export function leerCorreo(banco: string, texto: string): ResultadoLectura {
  return banco === "Yape" ? leerCorreoYape(texto) : leerCorreoBCP(texto);
}
