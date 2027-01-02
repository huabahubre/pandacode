import test from 'node:test';
import assert from 'node:assert/strict';
import { advertisedModelsOnly, contextFill, modelEndpointLabels, modelLimits, modelPrice, sortModels, tokenCount } from '../src/model-catalog.ts';
import { approvalMode, approvalModes } from '../src/approval-modes.ts';

test('advertisedModelsOnly restricts Antigravity along with GitHub Copilot and Devin', () => {
  assert.equal(advertisedModelsOnly('antigravity'), true);
  assert.equal(advertisedModelsOnly('github-copilot'), true);
  assert.equal(advertisedModelsOnly('devin'), true);
  assert.equal(advertisedModelsOnly('claude'), false);
  assert.equal(advertisedModelsOnly('codex'), false);
});

test('modelPrice calls a zero free only at home or when the ID says so', () => {
  const zero = { inputPrice: 0, outputPrice: 0 };
  assert.equal(modelPrice({ id: 'openrouter/lab/large', inputPrice: 37_500, outputPrice: 10_000_000 }), '$0.038 / $10');
  assert.equal(modelPrice({ id: 'openrouter/lab/large', inputPrice: 270_000, outputPrice: 1_100_000 }), '$0.27 / $1.10');
  assert.equal(modelPrice({ id: 'attic/one', atHome: true, ...zero }), 'Free');
  assert.equal(modelPrice({ id: 'openrouter/lab/one:free', ...zero }), 'Free');
  assert.equal(modelPrice({ id: 'openrouter/auto', ...zero }), 'No price listed');
  assert.equal(modelPrice({ id: 'attic/one', atHome: true }), '');
});

test('sortModels orders by cost or rating and keeps unknown ones last both ways', () => {
  const models = [
    { id: 'openrouter/lab/unpriced', inputPrice: 0, outputPrice: 0, rating: 40 },
    { id: 'openrouter/lab/dear', inputPrice: 5_000_000, outputPrice: 25_000_000, rating: 65 },
    { id: 'openrouter/lab/one:free', inputPrice: 0, outputPrice: 0 },
    { id: 'openrouter/lab/cheap-in', inputPrice: 100_000, outputPrice: 400_000, rating: 12 },
    { id: 'openrouter/lab/cheap', inputPrice: 200_000, outputPrice: 400_000 },
  ];
  const order = (by, rising) => sortModels(models, { by, rising }).map(model => model.id.split('/')[2]);
  assert.deepEqual(order('cost', true), ['one:free', 'cheap-in', 'cheap', 'dear', 'unpriced']);
  assert.deepEqual(order('cost', false), ['dear', 'cheap', 'cheap-in', 'one:free', 'unpriced']);
  assert.deepEqual(order('rating', false), ['dear', 'unpriced', 'cheap-in', 'one:free', 'cheap']);
  assert.deepEqual(order('rating', true), ['cheap-in', 'unpriced', 'dear', 'one:free', 'cheap']);
  assert.equal(models[0].id, 'openrouter/lab/unpriced');
});

test('modelLimits reads the reported context and output limits, and omits the ones missing', () => {
  assert.equal(modelLimits({ contextWindow: 200000, maxOutputTokens: 131072 }), `${tokenCount(200000)} ctx · ${tokenCount(131072)} out`);
  assert.equal(modelLimits({ contextWindow: 1000000 }), '1M ctx');
  assert.equal(modelLimits({ maxOutputTokens: 64000 }), '64K out');
  assert.equal(modelLimits({}), '');
  assert.equal(modelLimits({ contextWindow: null, maxOutputTokens: null }), '');
});

test('approvalModes describes Antigravity native ACP modes instead of generic fallbacks', () => {
  const modes = approvalModes('antigravity');
  assert.deepEqual(modes.map(mode => mode.id), ['ask', 'auto', 'plan', 'full']);

  const byId = new Map(modes.map(mode => [mode.id, mode]));
  assert.match(byId.get('ask').description, /Antigravity’s Default mode/i);
  assert.doesNotMatch(byId.get('ask').description, /harness’s normal rules/i);

  assert.match(byId.get('auto').description, /Antigravity’s Accept edits mode/i);
  assert.doesNotMatch(byId.get('auto').description, /offered by the server/i);

  assert.match(byId.get('plan').description, /Antigravity’s Plan mode/i);
  assert.doesNotMatch(byId.get('plan').description, /Explore and plan changes before implementation/i);

  assert.match(byId.get('full').description, /Antigravity’s Auto mode/i);
  assert.match(byId.get('full').description, /every permission request approved/i);
  assert.doesNotMatch(byId.get('full').description, /--dangerously-skip-permissions/);
  assert.match(byId.get('full').description, /Server restrictions still apply/i);

  for (const id of ['ask', 'auto', 'plan', 'full']) {
    assert.deepEqual(approvalMode('antigravity', id), byId.get(id));
  }
});

test('OpenCode endpoint labels cover Native, Go, Zen and BYOK prefixes with collision IDs', () => {
  const models = [
    { id: 'opencode-go/argon', name: 'Argon' },
    { id: 'opencode/argon', name: 'Argon' },
    { id: 'opencode-zen/other', name: 'Other' },
    { id: 'zen/other', name: 'Other' },
    { id: 'Custom-Endpoint/argon/v2', name: 'Argon' },
    { id: 'default', name: 'Default' },
    { id: 'unqualified', name: 'Unqualified' },
  ];
  assert.deepEqual([...modelEndpointLabels('opencode', models)], [
    ['opencode-go/argon', 'OpenCode Go'],
    ['opencode/argon', 'OpenCode Zen'],
    ['opencode-zen/other', 'OpenCode Zen · opencode-zen/other'],
    ['zen/other', 'OpenCode Zen · zen/other'],
    ['Custom-Endpoint/argon/v2', 'Custom-Endpoint'],
    ['unqualified', 'Native'],
  ]);
  assert.deepEqual([...modelEndpointLabels('codex', models)], []);
});

test('Vibe approval modes map advertised policies without enabling unverified Plan mode', () => {
  const modes = approvalModes('vibe');
  assert.deepEqual(modes.map(mode => mode.id), ['ask', 'auto', 'full']);
  assert.match(modes[0].description, /asks before tool executions/i);
  assert.match(modes[1].description, /file edits only/i);
  assert.match(modes[2].description, /auto-approves every tool execution/i);

  const plan = approvalModes('vibe', 'plan').find(mode => mode.id === 'plan');
  assert.equal(plan.disabled, true);
  assert.match(plan.description, /does not advertise a verified read-only policy/i);
});

test('contextFill clamps the used share and tones the ring only when nearly full', () => {
  assert.deepEqual(contextFill(null), { ratio: null, tone: null });
  assert.deepEqual(contextFill({ usedTokens: 5000, contextWindow: null }), { ratio: null, tone: null });
  assert.deepEqual(contextFill({ usedTokens: 24000, contextWindow: 200000 }), { ratio: 0.12, tone: null });
  assert.equal(contextFill({ usedTokens: 149999, contextWindow: 200000 }).tone, null);
  assert.equal(contextFill({ usedTokens: 150000, contextWindow: 200000 }).tone, 'warn');
  assert.equal(contextFill({ usedTokens: 180000, contextWindow: 200000 }).tone, 'danger');
  assert.deepEqual(contextFill({ usedTokens: 250000, contextWindow: 200000 }), { ratio: 1, tone: 'danger' });
});
