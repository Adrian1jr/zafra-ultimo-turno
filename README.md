# ZAFRA: Último Turno

Shooter de supervivencia por turnos para el navegador, hecho con three.js. El ingenio azucarero cerró hace veinte años y el turno de noche no se enteró.

Juego original para un jugador: ventanas que se tapan con tablas, dinero, puertas, diecinueve armas (tres son míticas), una caja misteriosa, dinamita, premios y un Capataz cada cinco turnos. La horda son los jornaleros del ingenio: muchos conservan el sombrero de palma y el paliacate, y un tiro a la cabeza se los tumba.

## Mapas

- **Casa de Raya**: dos plantas en ruinas entre cañas quemadas. Tres escombros por quitar, dos escaleras y un hueco en el piso de arriba. Sin luz y sin tragos.
- **Ingenio San Lázaro**: la fábrica completa, con seis salas. Enciende la caldera, abre las tres válvulas de vapor y tendrás tragos con ventajas, trampas eléctricas y el Trapiche, que mejora armas.

## Dinero, ventanas y caja misteriosa

- Cada tabla que clavas paga $10. En un turno se pueden juntar hasta $50 por el número de turno, con tope de $500, como en World at War.
- La caja misteriosa cuesta $950 y da un arma al azar de las que no traes. Tienes 12 segundos para tomarla. Un rayo de luz marca dónde está.
- Después de tres usos puede salir el oso: te devuelve el dinero y la caja se muda a otra sala.
- Las armas míticas sólo salen de aquí. Al principio toca una de cada diez veces, y cada vez que te sale otra cosa la suerte sube, hasta cuatro de cada diez. Cuando sale una, suena distinto, la luz de la caja cambia de color y su nombre aparece en grande.

## Armas míticas

- **El Cocuyo**: pistola de peltre azul con un globo lleno de luciérnagas. Tira una bola verde que revienta donde pega. De cerca también te quema a ti. A quien mata lo deshace en luces y sólo queda el sombrero.
- **La Centella**: un rayo que brinca de un zombie a otro, hasta nueve. Trae cuatro descargas; los cuatro pilotos de atrás dicen cuántas quedan.
- **El Norte**: cañón de aire que avienta todo lo que tengas enfrente. Mata hasta unos diez metros; un poco más lejos sólo empuja. Se recarga bombeando y la aguja marca la presión.

Al Capataz no lo matan de un golpe, pero le quitan mucho. Las tres pasan por el Trapiche: salen Lumbre Colorada, Santa Bárbara y Huracán, con otro color y más carga.

El daño y el alcance están en `WEAPONS` de `src/rules.js`, y la suerte, en `suerteMitica`.

## Jugar en local

```
npm install
npm run dev
```

Abre http://localhost:5199. `npm test` prueba las reglas y los dos mapas: que todo se alcance, que ningún zombie se atore y que las balas respeten los muros. `npm run build` deja el sitio estático en `dist/`.

La primera carga baja unos 45 MB (ingenio) o 35 MB (casa). Los gráficos se ajustan en la pausa: altos, medios o bajos. La resolución baja sola si la computadora no llega a 48 cuadros por segundo.

## Cooperativo en red local · 2 a 4 jugadores

### Alojar una partida

1. Descarga el servidor desde [la última versión de GitHub Releases](https://github.com/D4nGuerrero/zombies/releases/latest). Solo la persona que aloja la partida necesita descargarlo. El ejecutable incluye el juego y sus recursos. No requiere instalar Bun, Node.js ni npm.
2. En Windows abre el archivo `zafra-windows-x64.exe`. En Linux o macOS extrae el archivo `.tar.gz` y ejecuta el binario desde una terminal.
3. Deja la consola abierta. Abre primero `http://localhost:3000` en tu equipo. El primer navegador conectado es el anfitrión y elige el mapa.
4. Comparte la dirección de tu adaptador Wi-Fi o Ethernet que imprime la consola, por ejemplo `http://192.168.1.25:3000`. Cada amigo abre esa URL en su navegador. La dirección `localhost` solo funciona en el equipo del servidor.
5. Cada jugador pulsa **Estoy listo**. Cuando haya entre dos y cuatro personas listas, el anfitrión pulsa **Entrar al turno**. Si cambias el mapa, todos deben volver a confirmar. Pulsa **Seguir jugando** si el navegador necesita un clic para capturar el ratón.
6. Para terminar el servidor, pulsa Ctrl+C en su consola.

| Sistema | Descarga de la última versión | Inicio |
| --- | --- | --- |
| Windows x64 | [zafra-windows-x64.exe](https://github.com/D4nGuerrero/zombies/releases/latest/download/zafra-windows-x64.exe) | Doble clic |
| Linux x64 | [zafra-linux-x64.tar.gz](https://github.com/D4nGuerrero/zombies/releases/latest/download/zafra-linux-x64.tar.gz) | `./zafra-linux-x64` |
| macOS con Apple Silicon | [zafra-darwin-arm64.tar.gz](https://github.com/D4nGuerrero/zombies/releases/latest/download/zafra-darwin-arm64.tar.gz) | `./zafra-darwin-arm64` |

Los enlaces de descarga estarán disponibles cuando se publique la primera versión LAN. Los ejecutables se generan sin firma de plataforma.

### Unirse y jugar

Abre la URL del anfitrión en un navegador con WebGL 2. El juego entra en **Red local** automáticamente y muestra la lista de jugadores. Una instancia del servidor admite una partida. Para entrar cuando ya empezó, espera al final y pulsa **Volver a conectar**. Si el anfitrión cierra su pestaña, el siguiente jugador conectado toma el control. La partida continúa mientras quede alguien conectado y el servidor siga abierto. Si todos salen, el servidor queda listo para un grupo nuevo.

La pausa es individual: mientras alguien siga jugando, tu personaje sigue expuesto a los ataques y la partida se sigue viendo detrás del menú. Si todos los conectados están en pausa, la partida se detiene por completo y continúa en cuanto uno vuelva. Cada jugador lleva su propio dinero y puede comprar tragos, abrir la caja misteriosa y mejorar sus armas en el Trapiche. Solo quien paga puede recoger su arma. Si caes, puedes arrastrarte y disparar con la pistola. Tu compañero puede acercarse y mantener F o X para reanimarte. Al final pulsa **Volver al grupo** para preparar otro turno.

**1 Jugador** y **2 Jugadores** (pantalla dividida) funcionan sin servidor. El sitio estático de GitHub Pages incluye las instrucciones y el enlace de descarga en **Red local**. Para jugar en red, abre la dirección del servidor.

### Red y solución de problemas

- Usa una red local de confianza que permita la comunicación entre dispositivos. Las redes de invitados con aislamiento, algunas VPN y los adaptadores virtuales pueden impedir la conexión. Si aparecen varias IP, elige la del adaptador que comparte la red con los demás.
- En Windows permite el acceso del ejecutable en **redes privadas** cuando lo pida el Firewall. Si lo rechazaste, ve a **Seguridad de Windows → Firewall y protección de red → Permitir una aplicación a través del firewall** y habilita el servidor en la red privada. Comprueba que el puerto TCP seleccionado esté permitido.
- El servidor escucha en `0.0.0.0:3000` y usa el mismo puerto para HTTP y WebSocket. Cambia el puerto con `zafra-windows-x64.exe --port 3001`, `./zafra-linux-x64 --port 3001` o la variable de entorno `PORT`. El argumento tiene prioridad. Abre `/status` en esa dirección para consultar el mapa, la versión del protocolo y los jugadores conectados.
- La conexión LAN usa HTTP sin cifrado ni cuentas. Evita exponer el puerto a Internet. Los equipos que abren la URL reciben el cliente directamente del mismo servidor.

### Desarrollo y distribución

Para desarrollar usa Node.js 24 o posterior, npm y Bun 1.4.2. Desde la raíz del repositorio ejecuta los comandos que necesites.

| Comando | Función |
| --- | --- |
| `npm ci` | Instala las dependencias del proyecto |
| `npm run dev` | Ejecuta el cliente estático con Vite |
| `npm run lan` | Compila el cliente y arranca el servidor Bun desde `dist/` |
| `npm run typecheck` | Comprueba los tipos de las entradas del servidor, sesión y empaquetado |
| `npm test` | Prueba mapas, reglas, sesiones y simulación sin navegador |
| `npm run build` | Genera el sitio estático con rutas relativas |
| `npm run build:server` | Compila el cliente y lo integra en un ejecutable nativo en `release/` mediante `bun build --compile` |
| `npm run smoke:server` | Arranca el ejecutable desde otro directorio, compara los archivos integrados y conecta cuatro clientes |

Para compilar desde otro sistema, indica el destino con `npm run build:server -- linux-x64`, `npm run build:server -- darwin-arm64` o `npm run build:server -- windows-x64`. La prueba del ejecutable requiere el sistema de destino.

El flujo `.github/workflows/lan-release.yml` compila y prueba los tres sistemas por separado. Una etiqueta como `v1.0.0` publica los binarios en GitHub Releases. Una ejecución manual genera artefactos de prueba y permite publicar al elegir una etiqueta de versión y activar `publish`. Los cambios en `main` no publican versiones. El flujo es independiente del despliegue de Pages.

### Arquitectura LAN

`server/start.ts` sirve el cliente y acepta WebSockets en `/lan` con el protocolo de `shared/protocol.js`. Solo el servidor Bun marca la página como LAN. El cliente estático no busca servidores ni abre conexiones automáticamente. `server/session.ts` asigna los puestos, comprueba quién puede iniciar y mantiene el estado de preparación.

Un jugador, pantalla dividida y red local usan los mismos sistemas. Lo único que cambia es quién decide:

| Sistema | Código | En LAN decide |
| --- | --- | --- |
| Movimiento, salto, barrida | `shared/survivor.js` | El cliente lo anticipa y el servidor lo repite y corrige |
| Disparo, recarga, cuchillo, dinamita, míticas | `src/tiro.js`, `src/miticas.js` | El cliente dispara al momento y el servidor comprueba el tiro, gasta la bala y cobra el daño |
| Retroceso, balanceo, animaciones, sonido, humo y sangre | `src/retroceso.js`, `src/arsenal.js`, `src/fx.js`, `src/audio.js` | Cada navegador, sin esperar a la red |
| Zombies | `shared/zombie-ai.js` | El servidor; `src/zombies.js` les pone cuerpo |
| Turnos, compras, premios y máquinas | `shared/rounds.js`, `shared/shop.js` | El servidor |

`Game.update` (`src/game.js`) es el único ciclo de la partida. `G.red` es su autoridad: vacío fuera de LAN y, en LAN, la conexión de `src/net.js`. Lo que haces se manda como controles y órdenes numeradas (`tiro`, `recarga`, `carga`, `arma`, `tajo`, `mecha`, `lanza`, `barre`). `server/match.js` corre a 60 pasos por segundo y manda 30 fotos por segundo con la última orden atendida. El cliente repite encima las que faltan, así que ni la munición ni la posición brincan. Nunca se aceptan posiciones, dinero, vida ni daño del cliente.

`server/shooter.js` revisa cada tiro: arma, cadencia, munición, dirección, pared de por medio y que el zombie estuviera en la línea. `src/tirador.js` permite que varios jugadores usen el mismo `Tiro`: el jugador 2 local, tus compañeros (`src/companero.js`) y cada jugador en el servidor.

Al agregar algo al juego, ponlo en el sistema compartido. Si cambia vida, dinero, munición, zombies o mapa, el servidor debe decidirlo. `tests/lan-paridad.test.mjs` conecta clientes sin pantalla a un servidor con retraso y los compara con un jugador.

## Controles

WASD moverte, Shift correr, C deslizarte (corriendo), Espacio saltar, clic disparar, clic derecho apuntar, R recargar, F comprar/abrir/reparar, V cuchillo, G dinamita, Q o rueda cambiar arma, L linterna, Esc pausa.

La barrida se hace corriendo: sales más rápido de lo que corres y la fricción te frena en poco más de cuatro metros. Mientras puedes mirar, apuntar y disparar. Con un salto la cortas sin perder el impulso.

### Retroceso

Cada tiro da dos golpes por separado, como en Call of Duty: uno a la cámara, que sube y se va de lado, y otro al arma, que brinca en las manos y se asienta. Las diecinueve armas tienen el suyo.

- En casi todas las automáticas los primeros tiros son suaves, y luego la mira sube siguiendo un dibujo propio de cada arma. Convienen las ráfagas cortas.
- Para controlarla, baja la mira mientras disparas. Al soltar el gatillo casi todo regresa solo.
- Al apuntar, la bala va a donde marca la mira del arma, no al centro de la pantalla.
- El arma pesa: se queda atrás cuando giras, se ladea cuando caminas de lado y respira contigo, más si estás cansado.

Los números están en la tabla `RETRO` de `src/retroceso.js`; los de la barrida, en `RULES.barrida` de `src/rules.js`.

### Control de Xbox

Todo el juego, con sus menús, se maneja con un control de Xbox One con Bluetooth, Series X, Series S o Elite Series 2. No hay que instalar nada: lo lee el navegador.

1. Enciende el control con el botón Xbox y mantén presionado unos 3 segundos el botón de conexión, el chiquito de la orilla de arriba, hasta que el botón Xbox parpadee rápido.
2. En la Mac abre Configuración del Sistema, Bluetooth, y conecta «Xbox Wireless Controller».
3. Abre el juego y presiona cualquier botón del control. El navegador no lo ve hasta que presionas uno.

Palanca izquierda moverte (con clic corres), palanca derecha mirar, RT disparar, LT apuntar, A saltar, X recargar, mantén X comprar/abrir/reparar, Y cambiar arma, B deslizarte (corriendo), clic de la palanca derecha cuchillo, RB o LB dinamita, cruceta arriba linterna, ☰ pausa. En los menús: cruceta para moverte, A elige, B regresa.

En el menú principal o en pausa, abre «Controles» → «Mando Xbox» para ajustar la sensibilidad, las zonas muertas, la ayuda para apuntar, la vibración y la mirada invertida. LB y RB cambian de pestaña. En «Probar mando» se iluminan los botones sin activar el menú. Suelta B para terminar la prueba. Conviene usar Chrome: Safari no arranca el sonido sólo con el control, hace falta un clic o una tecla.

## Menú de dev

Con `npm run dev`, la tecla M abre el menú de dev durante la partida o en la pausa. Tiene dinero infinito, balas infinitas, invencible, armas, turnos, zombies, la caja (con el arma o el oso que elijas), ventanas, el final, velocidad del juego, botones para ir a cualquier lugar y barras para subir o bajar el retroceso, el movimiento del arma y la barrida. Con el control se abre con el botón Vista, y puede enseñar en vivo qué botones y palancas recibe el juego. «Copiar reporte» copia al portapapeles el estado de la partida y los errores.

El menú no entra en `npm run build`. Una partida donde lo usaste no guarda récord. Está en `src/dev.js`.

## Cambiar la música

Cada archivo de `public/snd/musica/` se puede cambiar por otro MP3 con el mismo nombre. Si falta alguno, suena uno de reserva.

- `tonada-caja.mp3`: tonada de la caja misteriosa. Las armas cambian en los segundos de la lista `NOTAS` de `src/misterio.js`, así que con otra tonada hay que ajustarlos.
- `turno-inicia.mp3` y `turno-termina.mp3`: principio y final de cada turno. El número aparece un segundo después de que empieza la primera.
- `fin.mp3`: cuando mueres.

Todas son composiciones propias, hechas con `tools/musica.py`.

Si además pones un `caja.mp3` en esa carpeta, la caja usa ése mientras exista, pero sólo con `npm run dev`: git lo ignora y `npm run build` lo quita de `dist/`, así que nunca se publica. Sus segundos están en la lista `caja` de `NOTAS`. Para comparar sin mover el archivo, el menú de dev tiene «Usar la tonada publicada» en la sección de la caja.

## Código

Reglas y mapas, sin three.js (son los que usan las pruebas):

- `src/rules.js`: armas, precios, vida y dificultad
- `src/maps/`: plano de cada mapa: muros, puertas, ventanas, armas en la pared, máquinas
- `src/level.js`: convierte un plano en cajas de choque
- `src/nav.js`: navegación en varias alturas, choques y rayos

Partida:

- `src/main.js`: carga, menú, ajustes y ratón
- `src/mando.js`: control de Xbox: botones, ayuda para apuntar, vibración y menús
- `src/game.js`: ciclo de la partida, jugador y cámara
- `src/net.js`, `src/companero.js`: red local: conexión, corrección y los demás jugadores
- `src/coop.js`, `src/tirador.js`: pantalla dividida y el `Tiro` de quien no es dueño de la pantalla
- `src/tiro.js`: disparos, recargas, cuchillo, dinamita y tambos
- `src/miticas.js`: lo que hacen las tres armas míticas: bola, rayo y ventarrón
- `src/retroceso.js`: retroceso de cada arma y su peso en las manos, sin three.js
- `src/tienda.js`: compras, ventanas, Trapiche, tragos y premios
- `src/misterio.js`: la caja misteriosa y el oso
- `src/hud.js`, `src/audio.js`: pantalla y sonido
- `src/dev.js`: menú de dev

Imagen:

- `src/mapa.js`, `src/luz.js`, `src/luces.js`, `src/mats.js`: mapa horneado, sus tres grupos de luz (luna, lámparas y fuego) y materiales
- `src/world.js`, `src/taller.js`: lo que cambia durante la partida: tablas, puertas, máquinas
- `src/zombies.js`, `src/anim.js`: la horda, sus movimientos y desmembramientos
- `src/ropa.js`: sombreros y paliacates
- `src/arsenal.js`: brazos, armas en primera persona y sus animaciones de recarga
- `src/mecanismos.js`, `src/arcos.js`: lo que se mueve en las armas míticas (luciérnagas, pilotos, aguja) y el dibujo de los rayos
- `src/fx.js`, `src/carne.js`, `src/post.js`: fuego, humo, sangre, trozos, niebla con volumen y color final

Para probar sin capturar el ratón: `http://localhost:5199/?test&mapa=casa&q=media` (solo con `npm run dev`).

## Cambiar un mapa

Mover armas en la pared, máquinas o precios se hace en `src/maps/` y se ve al momento. Si cambias muros, muebles o lámparas hay que volver a armar el escenario y hornear su luz. Hace falta Python con `bpy` (Blender) y `numpy`, y un paquete de Node que no viene en el proyecto:

```
npm install --no-save meshoptimizer
node tools/mapas/arma.mjs casa /tmp/zafra
python tools/mapas/hornea.py /tmp/zafra/casa 256
node tools/mapas/empaca.mjs casa /tmp/zafra
```

El escenario se describe en `tools/mapas/casa.mjs` y `tools/mapas/ingenio.mjs`. `tools/sonidos.py` y `tools/mapas/texturas.mjs` son las recetas con que se prepararon sonidos y texturas a partir de los originales, que no están en el repositorio. La sangre, los fogonazos, la palma de los sombreros y los paliacates se generan con los programas de `tools/efectos/`; `pano.py` simula la caída de la tela sobre cada cuerpo y también necesita `bpy`.

## Créditos

Lo que no es de este proyecto viene de recursos libres (CC BY 4.0, CC0 y OFL). La lista completa, con autoría y licencia, está en [CREDITOS.md](CREDITOS.md) y en el menú del juego. La licencia CC BY pide conservarla si publicas el juego.
