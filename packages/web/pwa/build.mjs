import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const output = fileURLToPath(new URL('../dist/', import.meta.url));
// Preview crawlers need a public image URL before JavaScript runs.
const domain = process.env.FAIR_MONEY_DOMAIN;
if (domain) {
    const origin = new URL(`https://${domain}`);
    if (origin.host !== domain.toLowerCase()) throw new Error('Expected a public hostname in FAIR_MONEY_DOMAIN');
    const shell = join(output, 'index.html');
    const html = await readFile(shell, 'utf8');
    await writeFile(shell, html.replace('content="/euro-lock-512.png"', `content="${origin.origin}/euro-lock-512.png"`));
}

const staticFiles = ['index.html', 'manifest.webmanifest', 'euro-lock.svg', 'euro-lock-192.png', 'euro-lock-512.png', 'euro-lock-180.png'];
const assets = await readdir(join(output, 'assets'), { recursive: true, withFileTypes: true });
for (const asset of assets) {
    if (asset.isFile()) staticFiles.push(relative(output, join(asset.parentPath, asset.name)).split(sep).join('/'));
}
for (const name of await readdir(join(output, 'ocr'))) staticFiles.push('ocr/' + name);
staticFiles.sort();

const template = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8');
const hash = createHash('sha256').update(template);
for (const file of staticFiles) {
    hash.update(file).update(await readFile(join(output, file)));
}
// Hash the shell before embedding its own build identifier.
const build = hash.update(version).digest('hex');
for (const filename of ['index.html', 'reload.html']) {
    const path = join(output, filename);
    const html = await readFile(path, 'utf8');
    await writeFile(path, html.replace('</head>',
        `  <meta name="app-version" content="${version}" />
  <meta name="app-build" content="${build}" />
</head>`));
}
await writeFile(join(output, 'version.json'), JSON.stringify({ version, build }));
const worker = template.replace('__BUILD_VERSION__', JSON.stringify(build))
    .replace('__PRECACHE_FILES__', JSON.stringify(staticFiles.map((file) => '/' + file)));
await writeFile(join(output, 'service-worker.js'), worker);
