import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createTagHandler } from '../scripts/gemini.mjs';

async function serve(t, options) {
  const server = createServer(createTagHandler(options));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port;
  return {
    url,
    status: () => fetch(url).then((result) => result.json()),
    suggest: (description, headers) => fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ description, student: 'intentionally excluded' }),
    }),
  };
}

test('local mock offers reviewable suggestions without contacting Gemini', async (t) => {
  const app = await serve(t, { mock: true, fetchImpl: () => assert.fail('Unexpected provider call') });
  assert.deepEqual(await app.status(), { available: true, mock: true });
  const result = await app.suggest('Workshop for collaborative practice.');
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { tags: ['teamwork', 'hands-on practice'] });
});

test('hosted mode accepts Pages requests and preflight while refusing other origins', async (t) => {
  const origin = 'https://aadeshmishra333.github.io';
  let calls = 0;
  const app = await serve(t, {
    apiKey: 'fixture-key',
    browserOrigin: origin,
    fetchImpl: async () => {
      calls++;
      return Response.json({ candidates: [{ content: { parts: [{ text: '{"tags":["robotics"]}' }] } }] });
    },
  });
  const preflight = await fetch(app.url, { method: 'OPTIONS', headers: {
    Origin: origin,
    'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'content-type',
  } });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
  assert.match(preflight.headers.get('access-control-allow-methods'), /POST/);
  assert.match(preflight.headers.get('access-control-allow-headers'), /Content-Type/i);
  const readiness = await fetch(app.url, { headers: { Origin: origin } });
  assert.deepEqual(await readiness.json(), { available: true, mock: false });
  assert.equal((await app.suggest('A workshop')).status, 403);
  const blocked = await app.suggest('A workshop', { Origin: 'https://unrelated.example' });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.headers.get('access-control-allow-origin'), null);
  const accepted = await app.suggest('Robotics workshop', { Origin: origin, 'Sec-Fetch-Site': 'cross-site' });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.headers.get('access-control-allow-origin'), origin);
  assert.deepEqual(await accepted.json(), { tags: ['robotics'] });
  assert.equal(calls, 1);
});

test('provider adapter sends only the description and accepts validated, normalized tags', async (t) => {
  const app = await serve(t, {
    apiKey: 'fixture-key',
    limit: 1,
    fetchImpl: async (url, options) => {
      const request = JSON.parse(options.body);
      assert.match(url, /gemini-3\.5-flash-lite:generateContent$/);
      assert.equal(options.headers['x-goog-api-key'], 'fixture-key');
      assert.deepEqual(request.contents, [{ parts: [{ text: 'Workshop on React' }] }]);
      assert.equal(request.generationConfig.responseMimeType, 'application/json');
      return Response.json({ candidates: [{ content: { parts: [{ text: '{"tags":[" React ","react","web development"]}' }] } }] });
    },
  });
  assert.equal((await app.suggest('', {})).status, 400);
  assert.equal((await app.suggest('Workshop on React', { Origin: 'https://unrelated.example' })).status, 403);
  const result = await app.suggest(' Workshop on React ');
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { tags: ['react', 'web development'] });
  assert.equal((await app.suggest('Another request')).status, 429);
});

test('missing configuration and invalid provider output leave manual tagging available', async (t) => {
  const unavailable = await serve(t);
  assert.deepEqual(await unavailable.status(), { available: false, mock: false });
  assert.equal((await unavailable.suggest('An activity')).status, 503);
  const malformed = await serve(t, { apiKey: 'fixture-key', fetchImpl: async () => Response.json({ candidates: [] }) });
  assert.equal((await malformed.suggest('An activity')).status, 502);
});
