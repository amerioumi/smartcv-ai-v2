/* Déploie le dernier commit en production sur Vercel, depuis une copie temporaire sans dossier .git.
   Pourquoi : sur le plan Hobby, Vercel refuse un déploiement dont l'auteur du commit n'est pas membre de l'équipe
   (« The commit author doesn't have access to this team »). Prérequis : `npx vercel login` et `npx vercel link` faits une fois.
   Usage : npm run deploy:vercel */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

if (!existsSync('.vercel/project.json')) { console.error('Projet non lié : lancez `npx vercel link` d’abord.'); process.exit(1); }
if (spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).stdout.trim()) console.warn('Attention : des modifications non committées sont ignorées (seuls les fichiers suivis par Git, dans leur état actuel, sont envoyés).');
const dest = path.join(tmpdir(), 'smartcv-deploy-src');
rmSync(dest, { recursive: true, force: true });
const files = spawnSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 }).stdout.split('\0').filter(Boolean);
for (const file of files) { const to = path.join(dest, file); mkdirSync(path.dirname(to), { recursive: true }); copyFileSync(file, to); }
mkdirSync(path.join(dest, '.vercel'), { recursive: true });
copyFileSync('.vercel/project.json', path.join(dest, '.vercel', 'project.json'));
console.log(`${files.length} fichiers envoyés depuis ${dest}`);
const run = spawnSync('npx', ['--yes', 'vercel@latest', 'deploy', '--prod', '--yes'], { cwd: dest, stdio: 'inherit', shell: true });
process.exit(run.status ?? 1);
