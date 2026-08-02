# Pong

Recreación del clásico videojuego Pong (1972), con dos modos de juego:

- **Local**: dos jugadores en el mismo teclado.
- **Online (LAN)**: dos jugadores desde PCs distintos en la misma red local, vía WebSockets.

Incluye menú de inicio (nombres de jugadores y puntos para ganar), un cronómetro que cuenta el tiempo de cada punto, y un modo de **ventana flotante (Picture-in-Picture)** para seguir jugando mientras usas otras aplicaciones.

## Requisitos

| Modo | Requisitos |
|---|---|
| Local | Un navegador moderno (Chrome, Edge, Firefox...). Nada más. |
| Online (LAN) | [Node.js](https://nodejs.org/) 18 o superior (probado con v22) en el PC que hace de servidor. El otro PC solo necesita un navegador. Ambos PCs deben estar en la **misma red** (mismo WiFi/router). |
| Ventana flotante (PiP) | Navegador basado en Chromium: **Chrome o Edge 116+**. No soportado en Firefox ni Safari. En el modo online además requiere HTTPS (ver más abajo). |

No hay dependencias de sistema adicionales ni base de datos. Para el modo online hace falta generar certificados locales una vez (ver [Certificados HTTPS locales](#certificados-https-locales)).

## Estructura del proyecto

```
index.html    Página del modo local
game.js       Lógica del modo local (menú, física, cronómetro, PiP)
online.html   Página del modo online
online.js     Cliente WebSocket del modo online (menú, física, cronómetro, PiP)
server.js     Servidor Node.js (HTTPS): sirve los archivos estáticos y arbitra la partida online
style.css     Estilos compartidos por todas las páginas
package.json  Dependencias del servidor (ws)
certs/        Certificados HTTPS locales (generados con mkcert, no se suben a git)
```

## Modo local (un solo PC)

No requiere instalar nada. Basta con abrir el archivo directamente en el navegador:

```
index.html
```

(doble clic sobre el archivo, o abrirlo desde el navegador con `Ctrl+O`).

### Controles

- Jugador 1: `W` / `S`
- Jugador 2: `↑` / `↓`
- Sacar: `ESPACIO`
- Pausa: `P`

En el menú inicial se elige el nombre de cada jugador y los puntos necesarios para ganar (5/7/11/15/21).

### Ventana flotante (PiP)

Con el botón **"Flotar ventana (PiP)"** (visible solo en Chrome/Edge) el tablero se separa a una ventanita independiente que se mantiene siempre visible encima de otras aplicaciones, sin pausar la partida. Pulsa el botón otra vez (o cierra esa ventanita) para devolver el juego a la pestaña normal. En `index.html` esto funciona sin configuración adicional porque se abre desde el propio archivo local.

## Modo online (LAN, dos PCs)

El servidor sirve el juego por **HTTPS** (no HTTP). Esto es necesario para que la ventana flotante (PiP) funcione también para el jugador que se conecta por IP de red: los navegadores solo permiten esa función (y otras APIs modernas) en un "contexto seguro" — `https://` o `http://localhost` — y la IP de LAN no cuenta como `localhost`. Por eso hace falta el paso de certificados de abajo antes de arrancar el servidor por primera vez.

### 1. Instalar dependencias (solo una vez, en el PC que hará de servidor)

```
npm install
```

### 2. Generar los certificados HTTPS locales (solo una vez, o si cambia la IP del PC)

Ver la sección [Certificados HTTPS locales](#certificados-https-locales) más abajo. Si la carpeta `certs/` ya tiene `localhost+1-key.pem` y `localhost+1.pem` válidos para tu IP actual, puedes saltarte este paso.

### 3. Arrancar el servidor

```
npm start
```

o directamente:

```
node server.js
```

La consola mostrará algo así:

```
Servidor Pong escuchando en el puerto 3001
Comparte una de estas direcciones con tu companero (misma red WiFi/LAN):
  https://192.168.16.179:3001
Tu mismo puedes abrir: https://localhost:3001
```

**Importante:** si aparecen varias IPs (por ejemplo direcciones `172.x.x.x` de VPN, WSL o adaptadores virtuales de Hyper-V), usa la que tenga el formato típico de tu red doméstica (normalmente `192.168.x.x` o `10.x.x.x`). Las demás no serán alcanzables desde el otro PC.

### 4. Conectarse

- **Tú (el anfitrión):** abre `https://localhost:3001` en el navegador.
- **Tu compañero (mismo WiFi):** abre `https://<IP-del-anfitrión>:3001` en su navegador.

Como el certificado es autofirmado (generado localmente con mkcert), el navegador de tu compañero mostrará un aviso de "conexión no privada" o similar la primera vez — hay que continuar igualmente (en Chrome: "Avanzado" → "Continuar a `<IP>` (no seguro)"). Es normal en certificados de desarrollo y solo hace falta aceptarlo una vez por navegador.

El primero en conectar controla la pala **izquierda**, el segundo la **derecha**. Cada uno escribe su nombre (se guarda al salir del campo o pulsar Enter) y cualquiera puede fijar los puntos para ganar; ese valor se sincroniza para los dos y se bloquea en cuanto empieza la partida.

### 5. Jugar

- Mover tu pala: `W`/`S` o `↑`/`↓` (cualquiera de los dos, controlas solo tu lado).
- Sacar: `ESPACIO` (cuando ambos tengan nombre puesto).
- Pausa: `P`.
- Flotar ventana (PiP): botón "Flotar ventana (PiP)" (Chrome/Edge). Con HTTPS ya configurado, funciona igual para ambos jugadores.
- Al terminar la partida, `ESPACIO` inicia la revancha (se mantienen los nombres y se puede volver a elegir los puntos para ganar).

### Detener el servidor

`Ctrl+C` en la terminal donde corre `node server.js`. Si alguien se desconecta durante una partida, el otro jugador queda en espera hasta que otro (o el mismo) vuelva a conectarse.

## Certificados HTTPS locales

El servidor espera encontrar estos dos archivos en `certs/` (no se incluyen en el repositorio):

```
certs/localhost+1-key.pem
certs/localhost+1.pem
```

Se generan con [mkcert](https://github.com/FiloSottile/mkcert), una herramienta que crea certificados autofirmados válidos localmente:

```
# Instalar mkcert (Windows, con winget)
winget install FiloSottile.mkcert

# Registrar una autoridad de certificación local (una sola vez por PC)
mkcert -install

# Generar el certificado para localhost y tu IP de LAN actual
cd certs
mkcert localhost 192.168.16.179
```

Sustituye `192.168.16.179` por la IP de LAN real del PC que hace de servidor (la misma que imprime `node server.js` al arrancar). Si esa IP cambia (por ejemplo, el router asigna otra por DHCP), hay que repetir el último comando con la IP nueva para que el certificado la incluya.

`mkcert -install` solo hace que **ese mismo PC** confíe en el certificado sin avisos; el PC de tu compañero no lo tendrá instalado, por eso verá el aviso de seguridad del navegador la primera vez (ver paso 4 de arriba) — es esperado y no supone ningún riesgo real en una red doméstica de confianza.

## Despliegue (resumen por escenario)

- **Solo local, un PC:** no hay "despliegue" real; es abrir `index.html`.
- **LAN (misma red):** el paso a paso de arriba es el despliegue completo. El servidor vive mientras `node server.js` esté corriendo; no necesita instalarse como servicio para jugar una partida puntual.
- **Internet (redes distintas):** actualmente el juego está pensado para LAN. Para jugar por internet haría falta uno de estos pasos adicionales (no incluidos):
  - Abrir/redirigir el puerto 3001 en el router del anfitrión (port forwarding), o
  - Alojar `server.js` en un servicio en la nube (Render, Railway, Fly.io, etc.) con un certificado real (por ejemplo emitido automáticamente por el proveedor) y que ambos jugadores se conecten a esa URL pública.

  Si se necesita, se puede añadir soporte para esto más adelante.

## Solución de problemas

- **El compañero no puede conectar:** revisa que ambos estéis en la misma red y que el firewall de Windows no esté bloqueando Node.js (la primera vez que arrancas el servidor, Windows suele preguntar si permitir el acceso en redes privadas — hay que aceptarlo).
- **"Sala llena":** ya hay dos jugadores conectados; espera a que uno se desconecte o reinicia el servidor.
- **El cronómetro o el marcador no cambian:** comprueba en la consola del servidor que no haya errores, y que la página del navegador siga conectada (mensaje "Conectado" en la parte superior).
- **El servidor no arranca / error `ENOENT` sobre `certs/...pem`:** faltan los certificados. Genera los certificados según la sección [Certificados HTTPS locales](#certificados-https-locales) antes de volver a ejecutar `node server.js`.
- **El botón "Flotar ventana (PiP)" aparece deshabilitado:** o bien el navegador no es Chrome/Edge, o bien la página no se sirve en un contexto seguro (`https://` o `http://localhost`). En el modo online, asegúrate de estar entrando por `https://` con el servidor y los certificados configurados como arriba.
- **El navegador muestra "conexión no privada" al entrar a la IP del anfitrión:** es esperado con certificados autofirmados de mkcert (ver paso 4 del modo online) — hay que aceptar continuar.
