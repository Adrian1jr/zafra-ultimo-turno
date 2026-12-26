// Archivos que sólo son para tu máquina: aunque estén en public/, no se van en la versión que publicas
import { rm } from 'node:fs/promises'; import { resolve } from 'node:path';
const LOCALES = ['snd/musica/caja.mp3'];
const soloLocal = () => { let sale; return { name: 'solo-local', apply: 'build', configResolved(c) { sale = resolve(c.root, c.build.outDir); }, async closeBundle() { for (const f of LOCALES) await rm(resolve(sale, f), { force: true }); } }; };
export default { base: './', plugins: [soloLocal()] };
