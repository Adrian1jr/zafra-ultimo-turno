export const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7,
  VISTA = 8, MENU = 9, L3 = 10, R3 = 11, ARRIBA = 12, ABAJO = 13, IZQ = 14, DER = 15;
export const LS_MOVE = 'ls-move', RS_MOVE = 'rs-move';

// Acciones de ZAFRA agrupadas según su posición física en el mando Xbox.
export const acciones = {
  left: [
    [
      [LT, 'LT', 'Apuntar'],
      [LB, 'LB', 'Dinamita'],
    ],
    [
      [LS_MOVE, 'stick-l', 'Moverte'],
      [L3, 'stick-l-click', 'Correr'],
    ],
    [
      [ARRIBA, 'dpad-up', 'Linterna · menú arriba'],
      [ABAJO, 'dpad-down', 'Menú abajo'],
      [IZQ, 'dpad-left', 'Menú a la izquierda'],
      [DER, 'dpad-right', 'Menú a la derecha'],
    ],
  ],
  right: [
    [
      [RT, 'RT', 'Disparar'],
      [RB, 'RB', 'Dinamita'],
    ],
    [
      [Y, 'Y', 'Cambiar arma'],
      [X, 'X', 'Recargar · mantén para interactuar'],
      [B, 'B', 'Deslizarte al correr · volver'],
      [A, 'A', 'Saltar · confirmar'],
    ],
    [
      [RS_MOVE, 'stick-r', 'Mirar'],
      [R3, 'stick-r-click', 'Cuchillo'],
    ],
  ],
};

export function accionesXbox(dev = false) {
  const showDev = import.meta.env.DEV && dev;
  const left = [...acciones.left];
  const right = [
    ...acciones.right,
    [[MENU, 'menu', showDev ? 'Pausa · mantén 2 s para dev' : 'Pausa y ajustes']],
  ];
  if (showDev) left.push([[VISTA, 'view', 'Menú de dev']]);
  return { left, right };
}
