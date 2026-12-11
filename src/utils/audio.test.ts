import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAudioRms,
  float32ToPcm16,
  float32ToPcm16Base64,
  pcm16Base64ToFloat32,
} from './audio';

test('float32ToPcm16 clamps and scales audio samples accurately', () => {
  const input = new Float32Array([-1.5, -1, 0, 0.5, 1.5]);
  const pcm = float32ToPcm16(input);
  assert.equal(pcm[0], -32768);
  assert.equal(pcm[1], -32768);
  assert.equal(pcm[2], 0);
  assert.ok(pcm[3] > 16000 && pcm[3] <= 16384);
  assert.equal(pcm[4], 32767);
});

test('PCM16 base64 round-trip preserves waveform within 16-bit quantization tolerance', () => {
  const input = new Float32Array([0, 0.25, -0.25, 0.75, -0.75]);
  const encoded = float32ToPcm16Base64(input);
  const decoded = pcm16Base64ToFloat32(encoded);
  assert.equal(decoded.length, input.length);
  for (let i = 0; i < input.length; i++) {
    assert.ok(Math.abs(decoded[i] - input[i]) < 0.001);
  }
});

test('computeAudioRms returns 0 for silence and bounded <= 1 for loud audio', () => {
  assert.equal(computeAudioRms(new Float32Array([0, 0, 0, 0])), 0);
  assert.equal(computeAudioRms(new Float32Array([])), 0);
  const loud = computeAudioRms(new Float32Array([1, -1, 1, -1]));
  assert.equal(loud, 1);
});
