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

Con `npm run dev`, la tecla M abre el menú de dev durante la partida o en la pausa. Tiene dinero infinito, balas infinitas, invencible, armas, turnos, zombies, la caja (con el arma o el oso que elijas), ventanas, el final, velocidad del juego, botones para ir a cualquier lugar y barras para subir o bajar el retroceso, el movimiento del arma y la barrida. Con el control se abre con el botón Vista o manteniendo presionado Menú (Start) durante dos segundos, y puede enseñar en vivo qué botones y palancas recibe el juego. «Copiar reporte» copia al portapapeles el estado de la partida y los errores.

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
