import test from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: key => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, String(value)),
} });
const { isPinned, keepsSignIn, movePin, pinName, pinnedSites, renamePin, togglePin } = await import('../src/pinned-sites.ts');

test('pins toggle by address and survive damaged storage', () => {
  togglePin('https://sites.example/harness/', 'Harness');
  assert.deepEqual(pinnedSites(), [{ url: 'https://sites.example/harness/', title: 'Harness' }]);
  assert.ok(isPinned('https://sites.example/harness/'));
  togglePin('https://sites.example/harness/', '');
  assert.deepEqual(pinnedSites(), []);
  for (const damaged of ['{', 'null', '{}', '[null,1,{"url":"javascript:alert(1)","title":"x"},{"url":"https://","title":"x"},{"url":"https://a.example/"}]']) {
    memory.set('pandacode.pinnedSites', damaged);
    assert.deepEqual(pinnedSites(), [], damaged);
  }
});

test('pins rename and move, and the ends of the list hold', () => {
  memory.clear();
  for (const name of ['a', 'b', 'c']) togglePin(`https://${name}.example/`, name.toUpperCase());
  const names = () => pinnedSites().map(pinName).join(' ');
  movePin('https://c.example/', -1); assert.equal(names(), 'A C B');
  movePin('https://a.example/', -1); movePin('https://b.example/', 1); movePin('https://gone.example/', 1); assert.equal(names(), 'A C B');
  movePin('https://a.example/', 1); assert.equal(names(), 'C A B');
  renamePin('https://a.example/', '  First  '); assert.equal(names(), 'C First B');
  renamePin('https://a.example/', ' '); assert.equal(names(), 'C a.example B');
});

test('only the exact origin of a pinned site keeps its sign-in, and never a local server', () => {
  memory.clear();
  togglePin('https://sites.example/harness/', '');
  assert.ok(keepsSignIn('https://sites.example/login?next=/harness/'));
  for (const url of ['http://sites.example/harness/', 'https://sites.example:8443/', 'https://a.sites.example/', 'https://sites.example.evil/']) assert.equal(keepsSignIn(url), false, url);
  for (const url of ['http://localhost:3000/', 'http://127.0.0.1:3000/', 'http://app.localhost:3000/', 'http://[::1]:5173/']) {
    togglePin(url, '');
    assert.equal(keepsSignIn(url), false, url);
  }
});
