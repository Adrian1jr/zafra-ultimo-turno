import { launch } from './start.ts';
import { resolve } from 'node:path';

const dist = resolve(import.meta.dir, '../dist');
const assets = new Map<string, string>();
for (const file of new Bun.Glob('**/*').scanSync({ cwd: dist, onlyFiles: true })) {
  assets.set('/' + file.replaceAll('\\', '/'), resolve(dist, file));
}
launch(assets);
