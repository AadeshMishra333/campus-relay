export function geminiEndpoint(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
      url.pathname !== '/api/tag-suggestions') {
    throw new Error('GEMINI_TAG_ENDPOINT must be an HTTPS URL ending in /api/tag-suggestions.');
  }
  return url.href;
}
