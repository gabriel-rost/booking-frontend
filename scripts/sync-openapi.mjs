import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const refIndex = process.argv.indexOf('--ref');
const backendRef = refIndex >= 0 ? process.argv[refIndex + 1] : process.env.BOOKING_BACKEND_REF;

if (!backendRef || !/^[0-9a-f]{40}$/i.test(backendRef)) {
  throw new Error('Provide an immutable backend commit SHA with --ref or BOOKING_BACKEND_REF.');
}

const githubToken = process.env.GITHUB_TOKEN;
const specUrl = githubToken
  ? `https://api.github.com/repos/gabriel-rost/booking/contents/src/main/resources/api/booking-api.yaml?ref=${backendRef}`
  : `https://raw.githubusercontent.com/gabriel-rost/booking/${backendRef}/src/main/resources/api/booking-api.yaml`;
const headers = githubToken
  ? {
      Accept: 'application/vnd.github.raw+json',
      Authorization: `Bearer ${githubToken}`,
      'User-Agent': 'booking-frontend-openapi-sync',
      'X-GitHub-Api-Version': '2022-11-28'
    }
  : undefined;
const response = await fetch(specUrl, { headers });

if (!response.ok) {
  const authenticationHint = response.status === 404
    ? ' If the backend repository is private, set GITHUB_TOKEN with read access to that repository.'
    : '';
  throw new Error(`Could not download OpenAPI contract (${response.status} ${response.statusText}).${authenticationHint}`);
}

const spec = await response.text();
if (!spec.startsWith('openapi: 3.0.3')) {
  throw new Error('Downloaded file is not the expected Booking OpenAPI 3.0 contract.');
}

const outputPath = resolve('openapi/booking-api.yaml');
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, spec, 'utf8');
console.log(`Updated OpenAPI contract from backend commit ${backendRef}.`);
