import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

export async function ensureDir(dirPath: string): Promise<void> {
  await mkdir(dirPath, { recursive: true });
}

export async function writeJson(filePath: string, value: unknown): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export async function writeText(filePath: string, value: string): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await writeFile(filePath, value.endsWith('\n') ? value : `${value}\n`, 'utf8');
}

export function toPosixPath(filePath: string): string {
  return filePath.split(path.sep).join('/');
}

export function relativePath(fromDir: string, targetPath: string): string {
  const relative = path.relative(fromDir, targetPath);
  return toPosixPath(relative.startsWith('.') ? relative : `./${relative}`);
}
