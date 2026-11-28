// Arranca el servidor de VITA (API) y Vite (front-end con recarga en caliente) a la vez.
// Usa el mismo ejecutable de Node y la ruta directa de Vite para funcionar igual en Windows, macOS y Linux
// (en Windows, `spawn('npx')` sin shell falla porque npx es un archivo .cmd).
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');

const procs = [
  spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { stdio: 'inherit', env: { ...process.env, PORT: '8787' } }),
  spawn(process.execPath, [viteBin, '--host'], { stdio: 'inherit' }),
];
const stop = () => procs.forEach((p) => p.kill());
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
procs.forEach((p) => p.on('exit', (code) => code && stop()));
