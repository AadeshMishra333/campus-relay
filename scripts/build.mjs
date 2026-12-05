import { copyFile, mkdir } from 'node:fs/promises';

const source = new URL('../app/', import.meta.url);
const destination = new URL('../dist/', import.meta.url);
await mkdir(destination, { recursive: true });

for (const filename of ['index.html', 'styles.css', 'app.js', 'events.js', 'schedule.js']) {
  await copyFile(new URL(filename, source), new URL(filename, destination));
}

console.log('Static site built in dist/.');
