import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = url => readFileSync(url, 'utf8');
const english = new URL('../../docs/', import.meta.url);
const german = new URL('../i18n/de/docusaurus-plugin-content-docs/current/', import.meta.url);
const pages = root => readdirSync(root, { recursive: true }).filter(name => /\.mdx?$/.test(name)).sort();
const files = pages(english);
assert.deepEqual(pages(german), files, 'German and English documentation pages differ');

// Compare structure and shared identifiers. Translated prose still needs editorial review.
function structure(text) {
    const markdown = text.replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, '');
    return {
        headings: markdown.match(/^#{1,6}(?= )/gm),
        tables: markdown.match(/^\|.*\|\s*$/gm)?.map(row => row.split('|').length),
        interfaces: text.match(/^```ts\n[\s\S]*?^```/gm),
        diagrams: text.match(/^```mermaid/gm)?.length,
        downloads: [...text.matchAll(/\((?:[^)\n]*\/)?([^/()\n]+\.json)\)/g)].map(match => match[1]).sort(),
        releases: markdown.match(/^## .*Fair Money \d+\.\d+\.\d+/gm)?.map(line => line.split(' ').pop()),
    };
}

for (const file of files) {
    const en = read(new URL(file, english));
    const de = read(new URL(file, german));
    assert.deepEqual(structure(de), structure(en), 'Review German translation of ' + file);
}

const policy = suffix => read(new URL('legal/PrivacyPolicyContent' + suffix + '.tsx', english))
    .match(/(?:id|href)="[^"]+"/g);
assert.deepEqual(policy('En'), policy(''), 'Privacy policy anchors or links differ');

const home = read(new URL('../src/pages/index.jsx', import.meta.url));
const messages = JSON.parse(read(new URL('../i18n/de/code.json', import.meta.url)));
for (const [, id] of home.matchAll(/\bid\s*[:=]\s*['"](home\.[^'"]+)['"]/g)) {
    assert.ok(messages[id]?.message?.trim(), 'Missing German landing page message ' + id);
}
console.log('Checked English and German documentation (' + files.length + ' pages each).');
