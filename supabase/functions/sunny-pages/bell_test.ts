import { assertEquals as is } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { untilFirst } from './bell.ts';

Deno.test('the round of the bell comes at 9:31:10, every other at once', () => {
  is(['09:30:00', '09:30:03', '09:30:59'].map(untilFirst), [70_000, 67_000, 11_000]);
  is(['09:25:00', '09:29:59', '09:31:00', '09:31:10', '09:35:00', '10:30:00', '21:30:00', '24:30:00'].map(untilFirst), [0, 0, 0, 0, 0, 0, 0, 0]);
});
