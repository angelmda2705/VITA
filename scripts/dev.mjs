// Arranca el servidor de VITA (API) y Vite (front-end con recarga en caliente) a la vez.
import { spawn } from 'node:child_process';

const procs = [
  spawn('node', ['server/server.mjs'], { stdio: 'inherit', env: { ...process.env, PORT: '8787' } }),
  spawn('npx', ['vite', '--host'], { stdio: 'inherit' }),
];
const stop = () => procs.forEach((p) => p.kill());
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
procs.forEach((p) => p.on('exit', (code) => code && stop()));
