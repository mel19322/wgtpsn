import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { baseUrl, jsonText } from './common.mjs';
import { buildAvatars } from './build_avatars.mjs';
import { buildWallpapers } from './build_wallpapers.mjs';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function buildAssets(root, rawBase, allowEmpty = false) {
  const base = baseUrl(rawBase);
  const av = await buildAvatars(root,base,allowEmpty);
  const wp = await buildWallpapers(root,base,allowEmpty);
  const files = [...av.assets,...wp.assets];
  let bytes = Buffer.byteLength(jsonText(av.manifest)) + Buffer.byteLength(jsonText(wp.manifest));
  for (const parts of files) bytes += (await fs.stat(path.join(root,...parts))).size;
  if (bytes > 950_000_000) throw new Error('El total supera 950 MB: reduce imágenes o utiliza otro alojamiento.');
  if (bytes > 750_000_000) console.warn('Advertencia: la publicación supera 750 MB.');
  // Validate both inputs before creating/replacing the public output.
  const stage = await fs.mkdtemp(path.join(root,'.sylar-build-'));
  try {
    for (const parts of files) {
      const dest = path.join(stage,...parts);
      await fs.mkdir(path.dirname(dest),{recursive:true});
      await fs.copyFile(path.join(root,...parts),dest);
    }
    await fs.writeFile(path.join(stage,'avatars.json'),jsonText(av.manifest));
    await fs.writeFile(path.join(stage,'wallpapers.json'),jsonText(wp.manifest));
    await fs.writeFile(path.join(stage,'.nojekyll'),'');
    await fs.writeFile(path.join(stage,'index.html'),'<!doctype html><html lang="es"><meta charset="utf-8"><title>SYLAR Assets</title><h1>SYLAR Assets</h1><ul><li><a href="avatars.json">Avatares</a></li><li><a href="wallpapers.json">Fondos</a></li></ul></html>\n');
    // GitHub only deploys after the action succeeds, so failures cannot publish
    // an incomplete site. Locally keep the previous build until staging is complete.
    const dist = path.join(root,'dist');
    await fs.rm(dist,{recursive:true,force:true});
    await fs.rename(stage,dist);
    return { avatars: av.manifest.groups.reduce((n,g)=>n+g.avatars.length,0), groups: av.manifest.groups.length, wallpapers: wp.manifest.items.length };
  } finally {
    await fs.rm(stage,{recursive:true,force:true});
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const summary = await buildAssets(project,process.env.PAGES_BASE_URL,process.env.ALLOW_EMPTY_CATALOGS === '1');
    console.log('SYLAR Assets:',summary);
    console.log('Publicación generada en dist/.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
