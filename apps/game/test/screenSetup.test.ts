import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import config from '../capacitor.config';

const html = readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');

describe('edge-to-edge screen setup', () => {
  it('hides the system bars', () => {
    expect((config.plugins as { SystemBars?: { hidden?: boolean } } | undefined)?.SystemBars?.hidden).toBe(true);
  });
  it('keeps the game box clear of cutouts and bars on every side', () => {
    const app = /#app \{([^}]*)\}/.exec(html)![1]!;
    for (const side of ['top', 'right', 'bottom', 'left']) {
      expect(app).toContain(`${side}: env(safe-area-inset-${side}, 0px)`);
    }
  });
});
