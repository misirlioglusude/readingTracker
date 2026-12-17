import { describe, it, expect } from 'vitest';
import { goalHintHtml } from '../src/screens/today.js';
import { S } from '../src/store.js';

describe('sayaç hedef satırı', () => {
  it('ayraç ilk parçanın içinde; ikinci parça noktayla başlamaz; parçalar bölünmez', () => {
    S.lang = 'tr';
    const h = goalHintHtml(20);
    const parts = [...h.matchAll(/<span style="white-space:nowrap">([^<]*)<\/span>/g)].map((m) => m[1]);
    expect(parts).toEqual(['Bugünkü hedefe 20 dakika kaldı ·', 'her çubuk 1 dakika']);
    expect(parts[1].trim().startsWith('·')).toBe(false);
  });
});
