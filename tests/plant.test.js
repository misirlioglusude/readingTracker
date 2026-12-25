import { describe, it, expect } from 'vitest';
import { SHOOTS, STAGES, CUT, shoot, shootLength, pointAt } from '../src/lib/plant.js';

describe('raftaki bitki', () => {
  it('sulanmadan dal yok; her sulamada uzar, sonunda tam boy', () => {
    SHOOTS.forEach((_, i) => {
      expect(shootLength(i, 0)).toBe(0);
      expect(shootLength(i, 1)).toBeGreaterThan(CUT);
      expect(shootLength(i, 2)).toBeGreaterThan(shootLength(i, 1));
      expect(shootLength(i, STAGES)).toBe(1);
    });
  });
  it('en uzun hâli de rafın boyuna sığar (saksı 128 + taşan < 178)', () => {
    SHOOTS.forEach((_, i) => { for (let u = 0; u <= 1; u += 0.05) { const p = pointAt(i, u); expect(p.y).toBeGreaterThan(-42); expect(p.x).toBeGreaterThanOrEqual(8); expect(p.x).toBeLessThanOrEqual(72); } });
  });
  it('kesilen parça ile kalan dal aynı noktada birleşir', () => {
    const end = shoot(0, 0, CUT).stem.split(' ').slice(-2).join(' '), start = shoot(0, CUT, 1).stem.slice(1).split('Q')[0];
    expect(end).toBe(start);
  });
  it('boyu sıfır dalda görünen yaprak yok', () => {
    for (const l of shoot(1, 0, 0).leaves) expect(l).toContain('scale(0)');
  });
});
