import path from 'node:path';
import { wallpaperExts, entries, inspectImage, assetUrl, pretty, compare, requireNotEmpty } from './common.mjs';

export async function buildWallpapers(root, base, allowEmpty = false) {
  const items = [], assets = [], ids = new Set();

  for (const f of await entries(path.join(root, 'wallpapers'))) {
    if (!f.isFile())
      throw new Error('Wallpapers debe contener imágenes directamente: ' + f.name);

    const match = /^(\d{1,12})(?:[-_](.+))?$/u.exec(path.parse(f.name).name);

    if (!match || BigInt(match[1]) === 0n)
      throw new Error('Formato requerido: número positivo. Archivo: ' + f.name);

    const [, id, slug] = match;
    const key = BigInt(id).toString();

    if (ids.has(key))
      throw new Error('ID de fondo duplicado: ' + id);

    ids.add(key);

    const name = slug === undefined ? `Fondo ${key}` : pretty(slug);

    if (!name || name.length > 100)
      throw new Error('Nombre de fondo inválido: ' + f.name);

    const parts = ['wallpapers', f.name];
    const revision = await inspectImage(
      path.join(root, ...parts),
      wallpaperExts,
      16 * 1024 * 1024
    );

    const url = assetUrl(base, parts) + '?v=' + revision;

    if (url.length > 2048)
      throw new Error('URL de fondo demasiado larga: ' + f.name);

    items.push({ id, name, url });
    assets.push(parts);
  }

  items.sort((a, b) =>
    BigInt(a.id) < BigInt(b.id) ? -1 :
    BigInt(a.id) > BigInt(b.id) ? 1 :
    compare(a.id, b.id)
  );

  requireNotEmpty(items.length, 'wallpapers', allowEmpty);

  return {
    manifest: { schemaVersion: 1, items },
    assets
  };
}
