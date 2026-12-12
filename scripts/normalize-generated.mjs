import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const generatedDirectory = join('src', 'app', 'generated', 'api');

async function normalizeDirectory(directory) {
  const entries = await readdir(directory, { withFileTypes: true });

  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await normalizeDirectory(path);
    } else if (/\.(md|ts)$/.test(entry.name)) {
      const source = await readFile(path, 'utf8');
      const normalized = source.replace(/[ \t]+$/gm, '').replace(/\n*$/, '\n');
      if (normalized !== source) {
        await writeFile(path, normalized, 'utf8');
      }
    }
  }
}

await normalizeDirectory(generatedDirectory);
