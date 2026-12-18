import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const ignored = new Set(['.gitkeep', '.ds_store', 'thumbs.db', 'readme.md']);
export const avatarExts = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
export const wallpaperExts = new Set(['.png', '.jpg', '.jpeg', '.webp']);

export function baseUrl(value) {
  if (!value) throw new Error('Falta PAGES_BASE_URL. Define la URL HTTPS de GitHub Pages.');
  const u = new URL(value);
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash)
    throw new Error('PAGES_BASE_URL debe ser HTTPS, sin credenciales, query ni fragmento.');
  return u.href.replace(/\/+$/, '');
}
export function assetUrl(base, parts) {
  const url = base + '/' + parts.map(encodeURIComponent).join('/');
  if (url.length > 2048) throw new Error('URL demasiado larga: ' + parts.join('/'));
  return url;
}
export function pretty(value) {
  return value.replace(/[_-]+/gu, ' ').replace(/\s+/gu, ' ').trim()
    .replace(/(^|\s)\p{L}/gu, c => c.toLocaleUpperCase('es'));
}
export function compare(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
export async function entries(dir) {
  const stat = await fs.lstat(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Carpeta inválida: ' + dir);
  const list = (await fs.readdir(dir, { withFileTypes: true }))
    .filter(item => !ignored.has(item.name.toLowerCase()))
    .sort((a,b) => compare(a.name,b.name));
  const names = new Set();
  for (const e of list) {
    if (e.isSymbolicLink()) throw new Error('No se permiten enlaces simbólicos: ' + path.join(dir,e.name));
    if (/[<>:"/\\|?*\x00-\x1f]/u.test(e.name) || /[ .]$/u.test(e.name))
      throw new Error('Nombre incompatible con Windows: ' + path.join(dir,e.name));
    const key = e.name.normalize('NFC').toLowerCase();
    if (names.has(key)) throw new Error('Nombres duplicados (mayúsculas/Unicode): ' + path.join(dir,e.name));
    names.add(key);
  }
  return list;
}
export async function inspectImage(file, allowed, maxBytes) {
  const ext = path.extname(file).toLowerCase();
  if (!allowed.has(ext)) throw new Error('Extensión no admitida: ' + file);
  const stat = await fs.lstat(file);
  if (!stat.isFile() || stat.isSymbolicLink() || !stat.size || stat.size > maxBytes)
    throw new Error('Imagen vacía, inválida o excede límite: ' + file);
  const bytes = await fs.readFile(file);
  const png = bytes.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
  const jpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const webp = bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP';
  const gif = ['GIF87a','GIF89a'].includes(bytes.toString('ascii',0,6));
  if (!(ext === '.png' ? png : ['.jpg','.jpeg'].includes(ext) ? jpg : ext === '.webp' ? webp : gif))
    throw new Error('El contenido no corresponde a la extensión: ' + file);
  return createHash('sha256').update(bytes).digest('hex');
}
export function jsonText(data) { return JSON.stringify(data, null, 2) + '\n'; }
export function requireNotEmpty(length, name, allowEmpty) {
  if (!length && !allowEmpty)
    throw new Error('Catálogo ' + name + ' vacío. Agrega imágenes o autoriza explícitamente ALLOW_EMPTY_CATALOGS=1.');
}
