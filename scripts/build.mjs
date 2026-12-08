import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { geminiEndpoint } from './gemini-endpoint.mjs';

const source = new URL('../app/', import.meta.url);
const destination = new URL('../dist/', import.meta.url);
const assetNames = ['styles.css', 'app.js', 'events.js', 'schedule.js', 'personal.js', 'editor.js'];
const assets = await Promise.all(assetNames.map(async (name) => [name, await readFile(new URL(name, source), 'utf8')]));
const revision = createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0, 12);
const assetPaths = new Set(assetNames.map((name) => './' + name));

function versionReferences(contents) {
  return contents.replace(/(['"])(\.\/[^'"]+)\1/g, (match, quote, path) => {
    return assetPaths.has(path) ? quote + path + '?v=' + revision + quote : match;
  });
}

await mkdir(destination, { recursive: true });
let entry = await readFile(new URL('index.html', source), 'utf8');
if (process.env.GEMINI_TAG_ENDPOINT) {
  const endpoint = geminiEndpoint(process.env.GEMINI_TAG_ENDPOINT);
  entry = entry.replace('name="tag-suggestions-endpoint" content=""', `name="tag-suggestions-endpoint" content="${endpoint}"`);
}
for (const [name, contents] of [['index.html', entry], ...assets]) {
  await writeFile(new URL(name, destination), versionReferences(contents));
}

console.log('Static site built in dist/.');
