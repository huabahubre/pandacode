import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';

const source = await readFile(new URL('../src/brand-name.ts', import.meta.url), 'utf8');
const { brandText } = await import(`data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString('base64')}`);

test('the packaged app says WahCode where it means itself', () => {
  assert.equal(brandText('Restart PandaCode. PandaCode’s window; PandaCode Settings'), 'Restart WahCode. WahCode’s window; WahCode Settings');
});

test('upstream services, folders, credit, code names and texts shared with the native side keep their name', () => {
  for (const kept of [
    'Sign in to PandaCode Connect', '/Users/you/PandaCode Chats/chat-1', '[\\\\/]PandaCode Bots', 'PandaCode License', 'Star PandaCode on GitHub',
    'This is a fork of PandaCode.', 'Original PandaCode', 'offInPandaCode', "startsWith('Update PandaCode on')", 'Application Support/PandaCode/skills',
    '[PandaCode was interrupted before this tool', 'Scheduled wake-up (PandaCode scheduler)', 'Response style (PandaCode token saver', '<PandaCode task metadata>',
  ]) assert.equal(brandText(kept), kept);
});
