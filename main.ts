import { chmodSync, cpSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const GATE_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function applyReadableModes(targetPath: string): void {
  const info = statSync(targetPath);
  if (info.isDirectory()) {
    chmodSync(targetPath, 0o755);
    for (const entry of readdirSync(targetPath)) {
      applyReadableModes(join(targetPath, entry));
    }
  } else {
    chmodSync(targetPath, 0o644);
  }
}

const repoRoot = resolve(import.meta.dirname);
const outputRoot = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
const gameDest = join(outputRoot, 'game');
const shotsDest = join(outputRoot, 'screenshots');

mkdirSync(outputRoot, { recursive: true });
rmSync(gameDest, { recursive: true, force: true });
rmSync(shotsDest, { recursive: true, force: true });

cpSync(join(repoRoot, 'game'), gameDest, { recursive: true });
cpSync(join(repoRoot, 'screenshots'), shotsDest, { recursive: true });

applyReadableModes(gameDest);
applyReadableModes(shotsDest);

const dossierBytes = buildDossier(outputRoot, GATE_CAPS);
const dossierPath = join(outputRoot, 'dossier.json');
writeFileSync(dossierPath, dossierBytes);
chmodSync(dossierPath, 0o644);
