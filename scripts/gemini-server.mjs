import { createServer } from 'node:http';
import { createTagHandler } from './gemini.mjs';

const port = Number(process.env.PORT ?? 10000);
const suggestTags = createTagHandler({
  apiKey: process.env.GEMINI_API_KEY,
  model: process.env.GEMINI_MODEL,
  browserOrigin: 'https://aadeshmishra333.github.io',
});

createServer((request, response) => {
  if (request.url.split('?')[0] === '/api/tag-suggestions') {
    return suggestTags(request, response);
  }
  if (request.url === '/health' && request.method === 'GET') {
    return response.writeHead(200, { 'Content-Type': 'text/plain' }).end('OK');
  }
  response.writeHead(404).end();
}).listen(port, '0.0.0.0', () => {
  console.log(`Campus Relay Gemini service listening on port ${port}`);
});
