import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

// domutils 4 fixes the traversal denial-of-service advisories. The current
// Docusaurus search plugin still expects the isTag re-export from domutils 3.
const require = createRequire(import.meta.url);
const entry = require.resolve('domutils');
const manifest = JSON.parse(await readFile(new URL('../node_modules/domutils/package.json', import.meta.url), 'utf8'));
if (manifest.version !== '4.1.2') {
    throw new Error('Review domutils compatibility after updating the dependency');
}
const source = await readFile(entry, 'utf8');
const compatibilityExport = 'export { isTag } from "domhandler";';
if (!source.includes(compatibilityExport)) {
    await writeFile(entry, `${source}\n${compatibilityExport}\n`);
}
