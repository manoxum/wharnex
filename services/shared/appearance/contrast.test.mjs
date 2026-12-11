import { test } from 'node:test';
import assert from 'node:assert/strict';
import { primaryAppearance } from './index.mjs';

function luminance(channels) {
  const linear = channels.map(channel => channel / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

test('muted blue uses white text and a fill with at least 4.5:1 contrast', () => {
  const original = [110, 131, 148];
  const appearance = primaryAppearance(original);
  assert.equal(appearance.foreground, '#ffffff');
  assert.ok(1.05 / (luminance(appearance.channels) + 0.05) >= 4.5);
  assert.deepEqual(original, [110, 131, 148]);
});

test('dark and medium tones prefer white, while very light accents retain black', () => {
  for (const color of [[18, 34, 51], [0, 122, 204], [118, 118, 118]]) assert.equal(primaryAppearance(color).foreground, '#ffffff');
  for (const color of [[255, 204, 0], [255, 255, 255]]) assert.equal(primaryAppearance(color).foreground, '#000000');
});

test('primary fills preserve at least 4.5:1 contrast across the RGB space', () => {
  for (let r = 0; r <= 255; r += 17) for (let g = 0; g <= 255; g += 17) for (let b = 0; b <= 255; b += 17) {
    const appearance = primaryAppearance([r, g, b]);
    const value = luminance(appearance.channels);
    const contrast = appearance.foreground === '#ffffff' ? 1.05 / (value + 0.05) : (value + 0.05) / 0.05;
    assert.ok(contrast >= 4.5, `${r},${g},${b}: ${contrast}`);
  }
});
