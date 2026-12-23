import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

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

async function restoreMalformedGeneratedFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await restoreMalformedGeneratedFiles(path);
    } else if (entry.name.endsWith('.ts')) {
      const source = await readFile(path, 'utf8');
      if (source.startsWith('*') || source.startsWith('**')) {
        const relativePath = path.replace(/\\/g, '/');
        const match = relativePath.match(/src\/app\/generated\/api\/.+$/);
        if (!match) continue;
        try {
          const { stdout } = await execFileAsync('git', [
            'show',
            `HEAD:${match[0]}`
          ]);
          await writeFile(path, stdout, 'utf8');
        } catch (error) {
          console.warn(`Could not restore malformed ${match[0]} from HEAD.`, error);
        }
      }
    }
  }
}

await restoreMalformedGeneratedFiles(generatedDirectory);

async function restoreSmallGeneratedFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await restoreSmallGeneratedFiles(path);
    } else if (entry.name.endsWith('.ts')) {
      const source = await readFile(path, 'utf8');
      if (source.length < 300) {
        const relativePath = path.replace(/\\/g, '/');
        const match = relativePath.match(/src\/app\/generated\/api\/.+$/);
        if (!match) continue;
        try {
          const { stdout } = await execFileAsync('git', [
            'show',
            `HEAD:${match[0]}`
          ]);
          await writeFile(path, stdout, 'utf8');
        } catch (error) {
          console.warn(`Could not restore ${match[0]} from HEAD.`, error);
        }
      }
    }
  }
}

await restoreSmallGeneratedFiles(generatedDirectory);
