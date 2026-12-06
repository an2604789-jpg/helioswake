// HELIOSWAKE 竞赛提交入口（Node 22+ 标准库）：确定性拷贝静态资源并生成 dossier.json
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

export const SUBMISSION_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDeterministic(srcDir: string, dstDir: string): number {
  rmSync(dstDir, { recursive: true, force: true });
  mkdirSync(dstDir, { recursive: true });
  let count = 0;
  const entries = readdirSync(srcDir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const srcPath = join(srcDir, entry.name);
    const dstPath = join(dstDir, entry.name);
    const stat = lstatSync(srcPath);
    if (stat.isDirectory()) {
      count += copyDeterministic(srcPath, dstPath);
    } else if (stat.isFile()) {
      mkdirSync(dirname(dstPath), { recursive: true });
      copyFileSync(srcPath, dstPath);
      count += 1;
    }
  }
  return count;
}

export function packageEntry(repoRoot: string, outputDir: string): void {
  const srcGame = join(repoRoot, 'game');
  const srcShots = join(repoRoot, 'screenshots');
  const outGame = join(outputDir, 'game');
  const outShots = join(outputDir, 'screenshots');

  mkdirSync(outputDir, { recursive: true });
  const gameFiles = copyDeterministic(srcGame, outGame);
  const shotFiles = existsSync(srcShots) ? copyDeterministic(srcShots, outShots) : 0;

  try {
    const dossierBytes = buildDossier(outputDir, SUBMISSION_CAPS);
    if (dossierBytes.byteLength > 1572864) {
      throw new Error(`dossier.json exceeds 1.5 MiB cap (${dossierBytes.byteLength} bytes)`);
    }
    writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
    console.log(
      `HELIOSWAKE staged: ${gameFiles} game files, ${shotFiles} screenshots, dossier=${dossierBytes.byteLength} bytes -> ${outputDir}`,
    );
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`HELIOSWAKE dossier failed (${err.limit ?? 'gate'}): ${err.message}`);
    process.exitCode = 1;
  }
}

const repoRoot = resolve(import.meta.dirname ?? '.');
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
packageEntry(repoRoot, outputDir);
