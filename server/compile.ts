import { mkdir, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';

// Un índice explícito conserva los nombres públicos aunque Bun renombre archivos embebidos.
const root = resolve(import.meta.dir, '..');
const dist = resolve(root, 'dist');
const entry = resolve(import.meta.dir, '.embedded.ts');
const platform = process.platform === 'win32' ? 'windows' : process.platform;
const target = process.argv[2] ?? platform + '-' + process.arch;
if (!['windows-x64', 'linux-x64', 'darwin-arm64'].includes(target) && process.argv[2]) {
  throw Error('Destino inválido: windows-x64, linux-x64 o darwin-arm64');
}
const output = resolve(root, 'release', 'zafra-' + target + (target.startsWith('windows-') ? '.exe' : ''));
const options = process.argv[2] ? ['--target=bun-' + target] : [];
await mkdir(resolve(root, 'release'), { recursive: true });
const files = [...new Bun.Glob('**/*').scanSync({ cwd: dist, onlyFiles: true })].map(s => s.replaceAll('\\', '/')).sort();
if (!files.includes('index.html') || files.includes('snd/musica/caja.mp3')) throw Error('Recompila el cliente de producción.');
const imports = files.map((path, i) => 'import f' + i + ' from ' + JSON.stringify('../dist/' + path) + ' with { type: "file" };');
const routes = files.map((path, i) => '[' + JSON.stringify('/' + path) + ', f' + i + ']');
await Bun.write(entry, [
  'import { launch } from "./start.ts";', ...imports, 'launch(new Map([' + routes.join(',') + ']));',
].join('\n'));
try {
  const proc = Bun.spawn([process.execPath, 'build', '--compile', ...options, '--no-compile-autoload-dotenv',
    '--no-compile-autoload-bunfig', entry, '--outfile', output], { cwd: root, stdout: 'inherit', stderr: 'inherit' });
  if (await proc.exited) throw Error('Falló bun build --compile');
  console.log(files.length + ' archivos integrados en ' + output);
} finally { await unlink(entry); }
