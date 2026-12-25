// Color e intensidad de cada grupo de luz por mapa. L0 luna y cielo, L1 lámparas, L2 fuego (el horneado es neutro).
export const LUCES = {
  casa: { L0: [.44, .66, .86], k0: 1.7, L1: [1, .6, .26], k1: 4, L2: [1, .45, .15], k2: 4.4, com: .5, amb: [.02, .024, .026], cielo: [.022, .034, .042], hor: [.016, .023, .026], fue: [-.66, -.75, .3], dens: .026, alba: [.26, .8, .45], expo: 3, fondo: [.016, .023, .026] },
  ingenio: { L0: [.44, .66, .86], k0: 1.7, L1: [1, .76, .46], k1: 2.6, L2: [1, .43, .13], k2: 3.6, com: .5, amb: [.02, .024, .026], cielo: [.022, .034, .044], hor: [.016, .024, .028], fue: [.55, -.83, .3], dens: .024, alba: [.17, .5, .4], expo: 3, fondo: [.016, .024, .028] },
};
// Aplica los colores del mapa a los uniformes. enc = 0..1 qué tanto están encendidas las lámparas
import { U } from './luz.js'; import { NIE } from './post.js'; import { CIE } from './mapa.js';
export function ilumina(l, post, enc = 1) { const v = (u, a, k = 1) => u.value.set(a[0] * k, a[1] * k, a[2] * k); v(U.L0, l.L0, l.k0); v(U.L1, l.L1, l.k1 * enc); v(U.L2, l.L2, l.k2); v(U.amb, l.amb); U.uCom.value = l.com; v(CIE.luz, l.cielo); v(CIE.hor, l.hor); CIE.fue.value.set(l.fue[0], l.fue[1], 0, l.fue[2]); NIE.dens.value = l.dens; v(NIE.alba, l.alba); v(NIE.fondo, l.fondo); if (post) post.fi.uniforms.expo.value = l.expo; }
