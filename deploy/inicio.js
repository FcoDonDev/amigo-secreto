// Lanzador de "Amigo Secreto" para el selector de Node.js de cPanel (LiteSpeed).
//
// No usa `startServer` de Next (el `server.js` del standalone): este hosting
// lanza las apps con su propio integrador de mod_passenger y con el arranque
// estándar de Next la app muere antes de responder ("could not be started").
// Este archivo crea el servidor http directamente, igual que la app demo que
// genera el selector, que sí funciona aquí.
//
// Detalle importante: el standalone no incluye las fuentes, por lo que
// next.config.compiled.js no puede resolverse; la configuración se lee de
// .next/required-server-files.json y se pasa ya resuelta (igual que hace el
// server.js del standalone con __NEXT_PRIVATE_STANDALONE_CONFIG).
process.chdir(__dirname);
process.env.NODE_ENV = 'production';

const fs = require('fs');
const http = require('http');
const path = require('path');
const next = require('next');

const requeridos = JSON.parse(
  fs.readFileSync(path.join(__dirname, '.next', 'required-server-files.json'), 'utf8'),
);
process.env.__NEXT_PRIVATE_STANDALONE_CONFIG = JSON.stringify(requeridos.config);

const app = next({ dev: false, dir: __dirname, conf: requeridos.config });
const manejar = app.getRequestHandler();

app.prepare().then(() => {
  const puerto = process.env.PORT;
  const servidor = http.createServer((req, res) => manejar(req, res));

  servidor.on('listening', () => {
    console.log('Amigo Secreto escuchando en: ' + JSON.stringify(servidor.address()));
  });
  servidor.on('error', (error) => {
    console.error('Error al escuchar:', error);
    process.exit(1);
  });

  if (puerto && !/^\d+$/.test(String(puerto).trim())) {
    // El integrador pasa la ruta de un socket unix en PORT.
    servidor.listen(String(puerto).trim());
  } else {
    servidor.listen(parseInt(puerto, 10) || 3000, '0.0.0.0');
  }
}).catch((error) => {
  console.error('Error al preparar la aplicación:', error);
  process.exit(1);
});
