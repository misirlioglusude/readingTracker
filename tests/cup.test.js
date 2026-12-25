import { describe, it, expect } from 'vitest';
import { cup, innerRadius, LEVELS, R, H } from '../src/lib/cup.js';

describe('kahve fincanı', () => {
  it('yandan bakınca raftaki düz çizimle aynı: ağız ve kahve görünmez', () => {
    const f = cup(0, LEVELS[0]);
    expect([f.rim.ry, f.inner.ry, f.surface.ry]).toEqual([0, 0, 0]);
    expect(f.body).toContain(`V${H - 16}`);
    expect(f.body).toContain(` ${H}H`);
  });
  it('eğildikçe ağız açılır, tepeden bakınca daire olur', () => {
    expect(cup(30, 7).rim.ry).toBeCloseTo(R / 2, 1);
    expect(cup(90, 7).rim.ry).toBe(R);
  });
  it('kahve azaldıkça derinleşir ve dipte daralır; hep fincanın içinde kalır', () => {
    expect(LEVELS[0]).toBeLessThan(LEVELS[1]);
    expect(LEVELS[2]).toBeLessThan(H);
    expect(innerRadius(LEVELS[2])).toBeLessThan(innerRadius(LEVELS[1]));
    expect(innerRadius(LEVELS[0])).toBeLessThan(R);
  });
  it('içerken bitmiş fincanın dibi ağızdan görünür', () => {
    const f = cup(78, LEVELS[2]);
    expect(f.surface.cy).toBeLessThan(f.inner.ry);
  });
  it('hiçbir açıda bozuk sayı üretmez', () => {
    for (let d = 0; d <= 90; d += 5) for (const l of LEVELS) expect(JSON.stringify(cup(d, l, 1))).not.toMatch(/NaN|null|Infinity/);
  });
});
