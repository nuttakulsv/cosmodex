import { createApp } from '../src/app.ts';
export const app = createApp(() => new Date('2026-12-12T23:59:59Z'));
export async function get(path: string) {
  const response = await app.request('/v1/' + path);
  if (!response.ok) throw Error(path + ' ' + (await response.text()));
  return JSON.parse(await response.text());
}
