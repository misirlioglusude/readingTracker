import { describe, it, expect, beforeEach, vi } from 'vitest';
import { scanPage, isbnFromPhoto } from '../src/scan.js';

// Telefon eklentileri yerine sahte nesneler: Camera, metin tanıma, barkod.
function fake({ photo, ocr, barcodes } = {}) {
  const Camera = { getPhoto: vi.fn(async () => photo) };
  const CapacitorPluginMlKitTextRecognition = { detectText: vi.fn(async () => ocr) };
  const BarcodeScanner = { readBarcodesFromImage: vi.fn(async () => ({ barcodes })) };
  globalThis.window = { Capacitor: { isNativePlatform: () => true, Plugins: { Camera, CapacitorPluginMlKitTextRecognition, BarcodeScanner } } };
  return { Camera, CapacitorPluginMlKitTextRecognition, BarcodeScanner };
}

beforeEach(() => { delete globalThis.window; });

describe('sayfadan tarama', () => {
  it('kamera ya da galeri seçtirir (yalnız kamera değil)', async () => {
    const p = fake({ photo: { base64String: 'eA==' }, ocr: { text: '', blocks: [] } });
    await scanPage();
    const o = p.Camera.getPhoto.mock.calls[0][0];
    expect(o.source).toBe('PROMPT');
    expect(o.resultType).toBe('base64');
    expect(o.promptLabelPhoto).toBeTruthy();
    expect(o.promptLabelPicture).toBeTruthy();
    expect(o.promptLabelCancel).toBeTruthy();
  });
  it('fotoğraftaki satırları sırayla döndürür', async () => {
    fake({ photo: { base64String: 'eA==' }, ocr: { text: 'a\nb', blocks: [{ lines: [{ text: ' İnsan bazen ' }, { text: '' }] }, { lines: [{ text: 'kendi hayatını' }] }] } });
    expect(await scanPage()).toEqual(['İnsan bazen', 'kendi hayatını']);
  });
  it('fotoğraf gelmezse (vazgeçti) null', async () => {
    fake({ photo: {} });
    expect(await scanPage()).toBe(null);
  });
});

describe('barkodu fotoğraftan okuma', () => {
  it('kamera ya da galeri seçtirir, dosya yolundan ISBN okur', async () => {
    const p = fake({ photo: { path: 'file:///tmp/x.jpg' }, barcodes: [{ rawValue: '9789750738609', format: 'EAN_13' }] });
    expect(await isbnFromPhoto()).toBe('9789750738609');
    const o = p.Camera.getPhoto.mock.calls[0][0];
    expect(o.source).toBe('PROMPT');
    expect(o.resultType).toBe('uri');
    expect(p.BarcodeScanner.readBarcodesFromImage.mock.calls[0][0].path).toBe('file:///tmp/x.jpg');
  });
  it('fotoğrafta barkod yoksa boş metin', async () => {
    fake({ photo: { path: 'file:///tmp/x.jpg' }, barcodes: [] });
    expect(await isbnFromPhoto()).toBe('');
  });
  it('vazgeçerse null', async () => {
    fake({ photo: {} });
    expect(await isbnFromPhoto()).toBe(null);
  });
});
