export const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7,
  VISTA = 8, MENU = 9, L3 = 10, R3 = 11, ARRIBA = 12, ABAJO = 13, IZQ = 14, DER = 15;
export const LS_MOVE = 'ls-move', RS_MOVE = 'rs-move';

export const BTN_ICON = {
  [A]: 'A', [B]: 'B', [X]: 'X', [Y]: 'Y',
  [LB]: 'LB', [RB]: 'RB', [LT]: 'LT', [RT]: 'RT',
  [VISTA]: 'view', [MENU]: 'menu',
  [L3]: 'stick-l-click', [R3]: 'stick-r-click',
  [ARRIBA]: 'dpad-up', [ABAJO]: 'dpad-down', [IZQ]: 'dpad-left', [DER]: 'dpad-right',
};

// Contexto de juego: totalmente personalizable.
export const DEFAULT_MAP = {
  aim: LT,
  fire: RT,
  nade: LB,
  nade2: RB,
  swap: Y,
  reload: X,
  slide: B,
  jump: A,
  sprint: L3,
  knife: R3,
  light: ARRIBA,
};

// Contexto de menú/interfaz: fijo e independiente del mapeo de juego.
export const MENU_BINDINGS = {
  confirm: A,
  back: B,
  prevTab: LB,
  nextTab: RB,
  up: ARRIBA,
  down: ABAJO,
  left: IZQ,
  right: DER,
};

export const ACTION_LABELS = {
  aim: 'Apuntar',
  fire: 'Disparar',
  nade: 'Dinamita',
  nade2: 'Dinamita',
  swap: 'Cambiar arma',
  reload: 'Recargar · mantén para interactuar',
  slide: 'Deslizarte al correr',
  jump: 'Saltar',
  sprint: 'Correr',
  knife: 'Cuchillo',
  light: 'Linterna',
};

export const getPadMap = custom => ({ ...DEFAULT_MAP, ...(custom || {}) });

export function findConflict(current, action, btn) {
  if (!(action in DEFAULT_MAP) || btn === MENU || btn === VISTA || !BTN_ICON[btn]) return null;
  return Object.keys(current).find(k => k !== action && current[k] === btn) || null;
}

export function assignButton(current, action, btn, mode = 'replace') {
  if (!(action in DEFAULT_MAP) || btn === MENU || btn === VISTA || !BTN_ICON[btn]) return current;
  const next = { ...current };
  const prev = next[action];
  if (prev === btn) return next;
  const other = findConflict(next, action, btn);
  if (other) {
    next[other] = mode === 'swap' ? prev : null;
  }
  next[action] = btn;
  return next;
}

// Acciones de juego agrupadas según su posición física en el mando Xbox.
export function accionesXbox(dev = false, customMap = null) {
  const showDev = import.meta.env.DEV && dev;
  const m = getPadMap(customMap);
  const iconFor = btn => btn == null ? '' : BTN_ICON[btn] || '';
  const left = [
    [
      [m.aim, iconFor(m.aim), ACTION_LABELS.aim, 'aim'],
      [m.nade, iconFor(m.nade), ACTION_LABELS.nade, 'nade'],
    ],
    [
      [LS_MOVE, 'stick-l', 'Moverte'],
      [m.sprint, iconFor(m.sprint), ACTION_LABELS.sprint, 'sprint'],
    ],
    [
      [m.light, iconFor(m.light), ACTION_LABELS.light, 'light'],
    ],
  ];
  const right = [
    [
      [m.fire, iconFor(m.fire), ACTION_LABELS.fire, 'fire'],
      [m.nade2, iconFor(m.nade2), ACTION_LABELS.nade2, 'nade2'],
    ],
    [
      [m.swap, iconFor(m.swap), ACTION_LABELS.swap, 'swap'],
      [m.reload, iconFor(m.reload), ACTION_LABELS.reload, 'reload'],
      [m.slide, iconFor(m.slide), ACTION_LABELS.slide, 'slide'],
      [m.jump, iconFor(m.jump), ACTION_LABELS.jump, 'jump'],
    ],
    [
      [RS_MOVE, 'stick-r', 'Mirar'],
      [m.knife, iconFor(m.knife), ACTION_LABELS.knife, 'knife'],
    ],
    [
      [MENU, 'menu', 'Pausa y ajustes'],
    ],
  ];
  if (showDev) left.push([[VISTA, 'view', 'Menú de dev']]);
  return { left, right };
}
