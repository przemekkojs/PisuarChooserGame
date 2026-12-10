import { describe, expect, it } from 'vitest';
import { CUE_KEYS, LOOP_KEYS, SOUNDS, THEME_KEY } from '../src/soundCatalog';

const def = (key: string) => SOUNDS.find((s) => s.key === key)!;

describe('soundCatalog', () => {
  it('has unique keys and every referenced key exists', () => {
    expect(new Set(SOUNDS.map((s) => s.key)).size).toBe(SOUNDS.length);
    for (const k of [...Object.values(CUE_KEYS).flat(), ...Object.values(LOOP_KEYS), ...Object.values(THEME_KEY)]) {
      expect(def(k), k).toBeDefined();
    }
  });
  it('has 3 variants for relief, displeasure and creak', () => {
    for (const c of ['relief', 'displeasure', 'creak'] as const) expect(CUE_KEYS[c]).toHaveLength(3);
  });
  it('lengths match the spec', () => {
    expect(def('heart_slow').seconds).toBe(3);
    expect(def('heart_fast').seconds).toBe(5);
    expect(def('peed_sting').seconds).toBe(2);
    for (const k of Object.values(THEME_KEY)) expect(def(k).seconds).toBe(30);
    for (const k of [...CUE_KEYS.relief, ...CUE_KEYS.displeasure, ...CUE_KEYS.creak]) expect(def(k).seconds).toBe(1);
  });
  it('channels', () => {
    for (const k of ['pop', 'btn_green', 'btn_yellow', 'btn_red']) expect(def(k).channel).toBe('ui');
    for (const k of Object.values(THEME_KEY)) expect(def(k).channel).toBe('music');
    for (const k of ['relief_1', 'creak_2', 'heart_slow', 'peed_sting', 'pu_hint']) expect(def(k).channel).toBe('game');
  });
});
