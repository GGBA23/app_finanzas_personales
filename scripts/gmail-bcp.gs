/**
 * Envía los correos de notificación del BCP, los avisos de yapeo y las boletas de Kambista
 * a la app de finanzas.
 * Corre en Google Apps Script, dentro de tu propia cuenta de Gmail:
 * los correos no pasan por ningún servicio de terceros.
 *
 * INSTALACIÓN (una sola vez)
 * 1. https://script.google.com → Nuevo proyecto → pega este archivo.
 * 2. Configuración del proyecto (engranaje) → Propiedades del script → agrega:
 *      URL_INGESTA    https://TU-APP.vercel.app/api/ingesta/correo
 *      INGESTA_TOKEN  (el mismo valor que INGESTA_TOKEN en Vercel)
 * 3. Configuración del proyecto → marca "Mostrar el archivo de manifiesto" y
 *    reemplaza appsscript.json por scripts/appsscript.json: así el script pide
 *    solo LEER el correo (sin ese archivo Google pide leer, enviar y borrar).
 * 4. Ejecuta `probar` y acepta los permisos (leer Gmail, conectarse a internet).
 *    Revisa el registro: debe mostrar la respuesta de la app por cada correo.
 * 5. Ejecuta `instalar` para que corra solo cada 10 minutos.
 *
 * No modifica ni borra tus correos. Si un envío falla, lo reintenta en la
 * siguiente corrida; la app ignora los correos que ya recibió.
 */

const REMITENTE = 'notificaciones@notificacionesbcp.com.pe';
// Kambista no detalla el cambio en el correo: lo trae la boleta en PDF adjunta.
const REMITENTE_KAMBISTA = 'contacto@kambista.com';
// Yape avisa cada yapeo enviado; el asunto filtra sus promociones.
const REMITENTE_YAPE = 'notificaciones@yape.pe';
const MAX_ADJUNTO_BYTES = 2 * 1024 * 1024;
const DIAS_INICIALES = 7;           // primera corrida: cuántos días hacia atrás
const SOLAPE_SEGUNDOS = 60 * 60;    // margen por correos que llegan con retraso
const MAX_POR_CORRIDA = 50;

function procesarCorreos() {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty('URL_INGESTA');
  const token = props.getProperty('INGESTA_TOKEN');
  if (!url || !token) throw new Error('Faltan URL_INGESTA o INGESTA_TOKEN en las propiedades del script.');

  const ahora = Math.floor(Date.now() / 1000);
  const ultima = Number(props.getProperty('ULTIMA_REVISION')) || ahora - DIAS_INICIALES * 86400;
  const desde = ultima - SOLAPE_SEGUNDOS;

  // Los correos del BCP con el mismo asunto se agrupan en un mismo hilo:
  // por eso se filtra por fecha de cada mensaje, no por etiquetas del hilo.
  const consulta = '(from:' + REMITENTE +
    ' OR (from:' + REMITENTE_KAMBISTA + ' has:attachment)' +
    ' OR (from:' + REMITENTE_YAPE + ' subject:yapeo)) after:' + desde;
  const hilos = GmailApp.search(consulta, 0, MAX_POR_CORRIDA);
  const mensajes = [];
  hilos.forEach(function (hilo) {
    hilo.getMessages().forEach(function (m) {
      const fecha = Math.floor(m.getDate().getTime() / 1000);
      const de = m.getFrom();
      const conocido = [REMITENTE, REMITENTE_KAMBISTA, REMITENTE_YAPE].some(function (r) {
        return de.indexOf(r) !== -1;
      });
      if (fecha >= desde && conocido) {
        mensajes.push(m);
      }
    });
  });
  mensajes.sort(function (a, b) { return a.getDate() - b.getDate(); });

  let hasta = ultima;
  for (let i = 0; i < mensajes.length; i++) {
    const m = mensajes[i];
    const respuesta = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + token },
      payload: JSON.stringify({
        mensaje_id: m.getId(),
        asunto: m.getSubject(),
        remitente: m.getFrom(),
        recibido_en: m.getDate().toISOString(),
        html: m.getBody(),
        adjuntos: adjuntosPdf(m),
      }),
      muteHttpExceptions: true,
    });

    const codigo = respuesta.getResponseCode();
    Logger.log('%s | %s | %s', codigo, m.getSubject(), respuesta.getContentText().slice(0, 300));

    // 401/5xx o sin conexión: se detiene y reintenta desde aquí la próxima vez.
    if (codigo === 401 || codigo >= 500) {
      props.setProperty('ULTIMA_REVISION', String(hasta));
      throw new Error('La app respondió ' + codigo + '. Se reintentará en la próxima corrida.');
    }
    hasta = Math.max(hasta, Math.floor(m.getDate().getTime() / 1000));
  }

  props.setProperty('ULTIMA_REVISION', String(Math.max(hasta, ahora - SOLAPE_SEGUNDOS)));
}

/** PDFs adjuntos (la boleta de Kambista), en base64. El BCP no adjunta nada. */
function adjuntosPdf(m) {
  if (m.getFrom().indexOf(REMITENTE_KAMBISTA) === -1) return [];
  return m.getAttachments({ includeInlineImages: false })
    .filter(function (a) {
      if (a.getSize() > MAX_ADJUNTO_BYTES) return false;
      const b = a.getBytes();
      // %PDF: la boleta llega sin extensión en el nombre.
      return b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;
    })
    .map(function (a) {
      return { nombre: a.getName(), base64: Utilities.base64Encode(a.getBytes()) };
    });
}

/** Corre una vez y muestra en el registro qué respondió la app. */
function probar() {
  procesarCorreos();
}

/** Programa la ejecución automática cada 10 minutos. */
function instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'procesarCorreos') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('procesarCorreos').timeBased().everyMinutes(10).create();
  Logger.log('Listo: procesarCorreos correrá cada 10 minutos.');
}

/** Vuelve a revisar los últimos días desde cero (la app ignora duplicados). */
function reiniciar() {
  PropertiesService.getScriptProperties().deleteProperty('ULTIMA_REVISION');
  Logger.log('Se revisarán de nuevo los últimos ' + DIAS_INICIALES + ' días en la próxima corrida.');
}
