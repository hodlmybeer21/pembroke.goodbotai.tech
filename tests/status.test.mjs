import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('status bypasses static rendering and refreshes while open', () => {
  const page = readFileSync(new URL('../app/status/page.tsx', import.meta.url), 'utf8');
  assert.ok(page.includes('export const dynamic = "force-dynamic"'), 'ages must be computed on each request');
  assert.ok(page.includes('<StatusRefresh />'), 'refresh open status tab');
});
