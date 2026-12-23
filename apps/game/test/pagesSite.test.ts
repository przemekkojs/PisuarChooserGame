import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const docs = fileURLToPath(new URL('../../../docs/', import.meta.url));

describe('GitHub Pages site (/docs)', () => {
  it('publishes only the privacy policy', () => {
    const config = readFileSync(`${docs}_config.yml`, 'utf8');
    const excluded = [...config.matchAll(/^ {2}- (\S+)\s*$/gm)].map((m) => m[1]);
    const published = readdirSync(docs).filter((n) => !n.startsWith('_') && !n.startsWith('.') && !excluded.includes(n));
    expect(published).toEqual(['privacy']);
  });
  it('runs Jekyll, which is what applies the exclusions', () => {
    expect(existsSync(`${docs}.nojekyll`)).toBe(false);
  });
});
