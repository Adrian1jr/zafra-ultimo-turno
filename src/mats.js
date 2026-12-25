// Materiales del mundo. TEX: textura de origen (Poly Haven, CC0), metros por mosaico, tinte, saturación, brillo de rugosidad.
export const TEX = {
  yeso: ['concrete_wall_003', 3, [.74, .69, .6], .7], revoque: ['worn_plaster_wall', 2.2, [.8, .78, .7], .8], azul: ['blue_plaster_weathered', 2.4, [.62, .66, .6], .62], adobe: ['rough_plaster_broken', 2, [.66, .6, .52], .75], descarapelado: ['damaged_plaster', 2.2, [.72, .68, .62], .7],
  ladrillo: ['factory_brick', 1.6, [.62, .54, .48], .8], ladrillo2: ['red_brick_plaster_patch_02', 1.8, [.66, .58, .52], .75], ladrillo3: ['red_brick_03', 1.1, [.6, .52, .48], .8], ladrillo4: ['wall_bricks_plaster', 1.5, [.74, .68, .62], .75], block: ['worn_brick_wall', 2, [.66, .64, .58], .7],
  concreto: ['concrete_wall_008', 2.7, [.62, .6, .54], .6],
  piso: ['damaged_concrete_floor', 4.2, [.95, .88, .78], .7], piso2: ['damaged_concrete_floor_02', 3.5, [.7, .68, .64], .6], pisoviejo: ['cracked_concrete', 2.4, [.62, .58, .52], .7], hollin: ['hangar_concrete_floor', 2.2, [1, .96, .9], .7], cascajo: ['concrete_debris', 2, [.62, .58, .52], .7],
  empedrado: ['cobblestone_floor_08', 2, [.52, .5, .46], .6], lodo: ['brown_mud_02', 2, [.72, .64, .52], .8], barro: ['brown_mud', 2, [.74, .66, .55], .8], quemado: ['burned_ground_01', 1.9, [.62, .57, .5], .8], grava: ['gravel_ground_01', 3, [.55, .5, .42], .7],
  duela: ['weathered_planks', 2, [.86, .78, .68], .8], duela2: ['old_planks_02', 2, [.66, .6, .52], .8], viga: ['rough_wood', 0.8, [.5, .44, .37], .8], tablavieja: ['worn_planks', 1.4, [.62, .57, .5], .7], madera: ['medieval_wood', 2, [.55, .49, .42], .8],
  lamina: ['worn_corrugated_iron', 1.8, [.52, .5, .47], .7], laminarota: ['rusty_corrugated_iron', 2, [.62, .52, .46], .7], acero: ['metal_plate_02', 2, [.66, .62, .56], .8, .35], oxido: ['rusty_metal_02', 1.5, [.42, .36, .3], .7, .3], verde: ['green_metal_rust', 1.6, [.6, .62, .55], .62, .3], remache: ['rusty_metal_grid', 1.8, [.45, .45, .4], .55, .3], herrumbre: ['rusty_metal_sheet', 2, [.6, .54, .46], .8, .35], rejilla: ['metal_grate_rusty', 0.6, [.4, .35, .3], .5, .4], pintado: ['rusty_painted_metal', 2.2, [.55, .48, .44], .75, .25],
  teja: ['clay_roof_tiles_02', 2.5, [.45, .4, .36], .7], yute: ['hessian_230', 0.4, [.72, .66, .56], .8],
};
// MATS: a = capa principal, b = lo que asoma debajo, franja = pintura del guardapolvo [r,g,b,alto], r = reflejo para el horneado
export const MATS = {
  casaInt: { a: 'yeso', b: 'ladrillo2', franja: [.42, .13, .09, 1.25], r: .34 }, casaInt2: { a: 'adobe', b: 'ladrillo4', franja: [.2, .3, .27, 1.25], r: .32 }, casaAlto: { a: 'yeso', b: 'ladrillo2', franja: [.5, .4, .24, 1.1], r: .34 }, casaExt: { a: 'revoque', b: 'ladrillo4', r: .3 },
  casaPiso: { a: 'piso', b: 'cascajo', piso: 1, r: .16 }, casaDuela: { a: 'duela', b: 'duela2', piso: 1, r: .16 }, casaCielo: { a: 'duela2', b: 'duela', r: .14 },
  patioMuro: { a: 'ladrillo', b: 'ladrillo4', r: .2 }, patioPiso: { a: 'empedrado', b: 'lodo', piso: 1, charco: 1, r: .16 },
  molMuro: { a: 'descarapelado', b: 'ladrillo2', franja: [.26, .33, .3, 1.7], r: .28 }, molPiso: { a: 'piso2', b: 'pisoviejo', piso: 1, charco: 1, r: .17 },
  calMuro: { a: 'ladrillo3', b: 'block', r: .15 }, calPiso: { a: 'hollin', b: 'cascajo', piso: 1, r: .08 },
  bodMuro: { a: 'yeso', b: 'ladrillo', franja: [.5, .36, .14, 1.5], r: .3 }, bodPiso: { a: 'pisoviejo', b: 'cascajo', piso: 1, r: .18 },
  desMuro: { a: 'azul', b: 'ladrillo2', r: .26 }, desPiso: { a: 'piso', b: 'pisoviejo', piso: 1, charco: 1, r: .15 },
  canMuro: { a: 'adobe', b: 'ladrillo4', r: .28 }, canPiso: { a: 'barro', b: 'grava', piso: 1, charco: 1, r: .13 },
  extMuro: { a: 'ladrillo4', b: 'revoque', r: .24 }, concreto: { a: 'concreto', b: 'cascajo', r: .3 }, ladrillo: { a: 'ladrillo2', r: .22 }, campo: { a: 'quemado', b: 'lodo', piso: 1, charco: 1, r: .1 }, cascajo: { a: 'cascajo', r: .24 },
  viga: { a: 'viga', r: .13 }, tabla: { a: 'tablavieja', r: .16 }, madera: { a: 'madera', r: .14 }, duela: { a: 'duela', r: .14 }, acero: { a: 'acero', m: .22, tinte: [1.75, 1.68, 1.55], r: .14 }, oxido: { a: 'oxido', m: .25, r: .16 }, herrumbre: { a: 'herrumbre', m: .35, r: .2 }, verde: { a: 'verde', b: 'oxido', m: .1, r: .14 }, remache: { a: 'remache', m: .15, r: .2 }, rejilla: { a: 'rejilla', m: .2, tinte: [1.7, 1.6, 1.5], r: .12, calado: .4, ds: 1 }, pintado: { a: 'pintado', m: .1, r: .14 },
  cobre: { a: 'herrumbre', tinte: [1.5, .78, .46], m: .7, r: .2 },
  calcas: { tipo: 'calcas' }, vidrio: { tipo: 'vidrio' },
  lamina: { a: 'lamina', b: 'laminarota', m: .3, r: .18, ds: 1 }, teja: { a: 'teja', r: .16 }, yute: { a: 'yute', r: .3 },
};
