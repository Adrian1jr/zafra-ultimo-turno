# ZAFRA: Último Turno

Shooter de supervivencia por turnos para el navegador, hecho con three.js. El ingenio azucarero cerró hace veinte años y el turno de noche no se enteró.

Juego original para un jugador: seis salas, dinero, ventanas que se reparan, puertas, cinco tragos con ventajas, la Tómbola (arma al azar), el Trapiche (mejora de armas), premios y un Capataz cada cinco turnos.

## Jugar en local

```
npm install
npm run dev
```

Abre http://localhost:5199. `npm test` prueba las reglas y la navegación. `npm run build` deja el sitio estático en `dist/`.

## Controles

WASD moverte, Shift correr, Espacio saltar, clic disparar, clic derecho apuntar, R recargar, F comprar/abrir/reparar, V cuchillo, G dinamita, Q cambiar arma, Esc pausa.

## Código

- `src/rules.js`: armas, precios, vida y dificultad
- `src/layout.js`: plano del mapa
- `src/nav.js`: navegación y colisiones
- `src/world.js`, `src/zombies.js`, `src/guns.js`: mundo, enemigos y armas en 3D
- `src/game.js`: partida, dinero y compras

## Créditos

- Modelos de armas: [Weapons Pack Lowpoly Pro](https://sketchfab.com/3d-models/weapons-pack-lowpoly-pro-094a428a5dc54bb1a7a06eabae6b7f87) de [00amza](https://sketchfab.com/00amza), [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/). Se usan 17 modelos con texturas reducidas a 512 px en WebP.
- Tipografías Big Shoulders Stencil Display y Barlow Condensed, licencia OFL 1.1.
- Mapa, zombies, máquinas, texturas y sonido se generan por código en este repositorio.
