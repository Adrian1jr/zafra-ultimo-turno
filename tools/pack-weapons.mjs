// Extrae del paquete original solo las armas usadas y reduce sus texturas.
// Uso: npm run weapons -- "ruta/weapons_pack_lowpoly_pro.glb"
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress, flatten } from '@gltf-transform/functions';
import sharp from 'sharp';
const KEEP = ['M9','M1917','DesertEagle','MiniUzi','M1014','AK47','M4A1','SCARL','AN94','GROZA','G36','M249','KAR98K','M14','AWP','M82B','Knife_01'];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
await doc.transform(flatten());
for (const n of doc.getRoot().listNodes()) {
  if (!n.getMesh()) { n.dispose(); continue; }
  const id = KEEP.find(k => n.getName().startsWith(`ThirdPerson${k}_`) || n.getName().startsWith(`${k}_`));
  if (!id) { n.dispose(); continue; }
  n.setName(id); n.setTranslation([0,0,0]).setRotation([0,0,0,1]).setScale([1,1,1]);
  n.getMesh().setName(id);
}
await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512,512], quality: 82 }));
await io.write('public/models/weapons.glb', doc);
console.log(doc.getRoot().listNodes().map(n => n.getName()).join(' '));
