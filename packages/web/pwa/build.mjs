import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const output = fileURLToPath(new URL('../dist/', import.meta.url));
// Preview crawlers need a public image URL before JavaScript runs.
const domain = process.env.SPLITLEDGER_DOMAIN;
if (domain) {
    const origin = new URL(`https://${domain}`);
    if (origin.host !== domain.toLowerCase()) throw new Error('Expected a public hostname in SPLITLEDGER_DOMAIN');
    const shell = join(output, 'index.html');
    const html = await readFile(shell, 'utf8');
    await writeFile(shell, html.replace('content="/icon-512.png"', `content="${origin.origin}/icon-512.png"`));
}

const staticFiles = ['index.html', 'manifest.webmanifest', 'favicon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const assets = await readdir(join(output, 'assets'), { recursive: true, withFileTypes: true });
for (const asset of assets) {
    if (asset.isFile()) staticFiles.push(relative(output, join(asset.parentPath, asset.name)).split(sep).join('/'));
}
staticFiles.sort();

const template = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8');
const hash = createHash('sha256').update(template);
for (const file of staticFiles) {
    hash.update(file).update(await readFile(join(output, file)));
}
const worker = template.replace('__BUILD_VERSION__', JSON.stringify(hash.digest('hex')))
    .replace('__PRECACHE_FILES__', JSON.stringify(staticFiles.map((file) => '/' + file)));
await writeFile(join(output, 'service-worker.js'), worker);
