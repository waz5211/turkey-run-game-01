// Gobble Run — the packager for this turkey-run-game-01 entry.
//
// What this file does, in three steps:
//   1. Stage the game: copy game/ and screenshots/ from this repository
//      into the output directory the grader reads.
//   2. Summarise it: ask the vendored make.fun library to build the
//      dossier (dossier.json) the judge reads, from what was staged.
//   3. Say what happened: print how many files went in, so a failed or
//      half-empty package is obvious instead of silent.
//
// Run it from the repository root:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// Without MAKEFUN_OUTPUT_DIR it writes to /output, which is where the
// grader expects the entry. Node 22, standard library only, no build step.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The caps the competition's gate sets for the dossier. Only
// text_max_bytes changes the bytes written; the rest make this program
// refuse an entry the scorer would refuse anyway.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** The directory this file lives in — the repository root. */
function repoRoot(): string {
  return fileURLToPath(new URL('.', import.meta.url));
}

/** Where the packaged entry goes: the grader's /output, or the directory the caller named. */
function outputDir(): string {
  return process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
}

/** Bail out with a plain message when a directory the entry needs is not there. */
function requireDirectory(path: string, what: string): void {
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    throw new Error(`Gobble Run: ${what} is missing — expected a directory at ${path}`);
  }
}

/** How many files a tree holds, and how many bytes they come to. */
function tallyTree(root: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path);
      } else if (entry.isFile()) {
        files += 1;
        bytes += statSync(path).size;
      }
    }
  };
  walk(root);
  return { files, bytes };
}

function main(): void {
  const root = repoRoot();
  const out = outputDir();
  const gameDir = join(root, 'game');
  const shotsDir = join(root, 'screenshots');

  // Fail loudly before copying anything, rather than staging a game the
  // scorer would reject for having no page or no screenshots.
  requireDirectory(gameDir, 'game/');
  if (!existsSync(join(gameDir, 'index.html'))) {
    throw new Error('Gobble Run: game/index.html is missing — a game needs its page at game/index.html');
  }
  requireDirectory(shotsDir, 'screenshots/');

  mkdirSync(out, { recursive: true });
  cpSync(gameDir, join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

  const dossier = buildDossier(out, DOSSIER_CAPS);
  writeFileSync(join(out, 'dossier.json'), dossier);

  const game = tallyTree(join(out, 'game'));
  const shots = tallyTree(join(out, 'screenshots'));
  console.log(
    `Gobble Run packaged into ${out}: ` +
      `game/ ${game.files} files (${game.bytes} bytes), ` +
      `screenshots/ ${shots.files} files (${shots.bytes} bytes), ` +
      `dossier.json ${dossier.length} bytes.`,
  );
}

main();
