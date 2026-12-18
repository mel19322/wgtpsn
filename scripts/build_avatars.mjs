import path from 'node:path';
import { avatarExts, entries, inspectImage, assetUrl, pretty, jsonText, requireNotEmpty } from './common.mjs';

export async function buildAvatars(root, base, allowEmpty = false) {
  const groups = [], assets = [];
  const source = path.join(root, 'avatars');
  for (const dir of await entries(source)) {
    if (!dir.isDirectory()) throw new Error('Cada grupo de avatares debe ser una carpeta: ' + dir.name);
    const id = dir.name;
    const title = pretty(id);
    if (!id.trim() || id.length > 80 || !title || title.length > 100)
      throw new Error('ID o título de grupo inválido: ' + id);
    const avatars = [];
    for (const f of await entries(path.join(source,id))) {
      if (!f.isFile()) throw new Error('No se admiten subcarpetas dentro del grupo: ' + id + '/' + f.name);
      const parts = ['avatars', id, f.name];
      await inspectImage(path.join(root,...parts), avatarExts, 8 * 1024 * 1024);
      const name = pretty(path.parse(f.name).name);
      if (!name || name.length > 100) throw new Error('Nombre de avatar inválido: ' + f.name);
      avatars.push({ name, url: assetUrl(base, parts) });
      assets.push(parts);
    }
    if (avatars.length > 500) throw new Error('Grupo supera 500 avatares: ' + id);
    if (avatars.length) groups.push({ id, title, avatars });
  }
  if (groups.length > 50) throw new Error('La app actual permite hasta 50 grupos de avatares.');
  requireNotEmpty(groups.length, 'avatars', allowEmpty);
  const manifest = { schemaVersion: 1, groups };
  if (Buffer.byteLength(jsonText(manifest),'utf8') > 512 * 1024)
    throw new Error('avatars.json supera 512 KiB; elevar el límite del lector Android antes de publicar.');
  return { manifest, assets };
}
