import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createTagHandler } from './gemini.mjs';

const directory = process.argv[2] === 'dist' ? 'dist' : 'app';
const port = Number(process.env.PORT ?? 4173);
const suggestTags = createTagHandler({
  apiKey: process.env.GEMINI_API_KEY,
  model: process.env.GEMINI_MODEL,
  mock: process.argv.includes('--mock-tags'),
});
const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ...['app', 'events', 'schedule', 'personal', 'editor'].map((name) => [`/${name}.js`, [`${name}.js`, 'text/javascript']]),
]);

const server = createServer(async (request, response) => {
  const path = request.url.split('?')[0];
  if (path === '/api/tag-suggestions') return suggestTags(request, response);

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  const asset = assets.get(path);
  if (!asset) {
    response.writeHead(404).end('Page not found.');
    return;
  }

  const [filename, contentType] = asset;
  try {
    const contents = await readFile(new URL(`../${directory}/${filename}`, import.meta.url));
    response.writeHead(200, { 'Content-Type': `${contentType}; charset=utf-8`, 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : contents);
  } catch (error) {
    console.error(error.message);
    response.writeHead(500).end('Site files are unavailable. Run npm run build before starting the preview.');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Serving ${directory}/ at http://127.0.0.1:${server.address().port}`);
});
