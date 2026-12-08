import { geminiEndpoint } from './gemini-endpoint.mjs';

const endpoint = geminiEndpoint(process.env.GEMINI_TAG_ENDPOINT);
const origin = 'https://aadeshmishra333.github.io';

async function request(method, headers = {}, body) {
  const result = await fetch(endpoint, {
    method, headers: { Origin: origin, ...headers }, body,
    redirect: 'error', signal: AbortSignal.timeout(90000),
  });
  if (!result.ok || result.headers.get('access-control-allow-origin') !== origin) {
    throw new Error(`Gemini backend ${method} failed or lacks Pages CORS access (HTTP ${result.status}).`);
  }
  return result;
}

const preflight = await request('OPTIONS', {
  'Access-Control-Request-Method': 'POST',
  'Access-Control-Request-Headers': 'content-type',
});
const allows = (header, value) => preflight.headers.get(header)?.toLowerCase().split(/\s*,\s*/).includes(value);
if (!allows('access-control-allow-methods', 'post') || !allows('access-control-allow-headers', 'content-type')) {
  throw new Error('Gemini backend does not allow browser JSON POSTs.');
}
const capabilities = await (await request('GET')).json();
if (capabilities.available !== true || capabilities.mock !== false) {
  throw new Error('Gemini backend must report live availability.');
}
const response = await request('POST', { 'Content-Type': 'application/json' }, JSON.stringify({
  description: 'Hands-on workshop on building accessible React components and testing keyboard navigation.',
}));
const { tags } = await response.json();
if (!Array.isArray(tags) || !tags.length || tags.length > 5 || tags.some((tag) => typeof tag !== 'string' || !tag.trim())) {
  throw new Error('Gemini did not return usable tags for the synthetic activity.');
}
console.log(`Gemini live release check passed with ${tags.length} tags.`);
