import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { openTestFil } from './fil.js';
import { pretend } from './providers.js';

/* The MCP server as an agent uses it: connected with a key made in Settings,
   building a flow on a canvas, asking its price, running it and reading it
   back. The providers are pretend. */

let t;
let key;
let n = 0;
const rpc = (method, params, auth = key) =>
  t.ask('/mcp', { jsonrpc: '2.0', id: ++n, method, params }, { auth });
/** A tool's answer: { bad, text, pictures }. */
async function use(name, args = {}, auth = key) {
  const { data } = await rpc('tools/call', { name, arguments: args }, auth);
  assert.ok(data?.result, `${name} gave no result`);
  const { content, isError } = data.result;
  return {
    bad: !!isError,
    text: content.map((c) => c.text || '').join('\n'),
    pictures: content.filter((c) => c.type === 'image').length,
  };
}
async function did(name, args) {
  const r = await use(name, args);
  assert.equal(r.bad, false, `${name}: ${r.text}`);
  return r;
}
const idIn = (text) => /\[([0-9a-f]{8}-[0-9a-f-]{27})\]/.exec(text)[1];
const agentKey = async (more = {}) => {
  const made = await t.studio({
    action: 'createAgentKey',
    name: 'Test agent',
    ...more,
  });
  return {
    id: made.data?.id || made.data?.key?.id,
    key: /fct_[\w-]{43}/.exec(made.text)[0],
  };
};

before(async () => {
  t = await openTestFil(pretend);
  for (const id of ['anthropic', 'openai'])
    await t.keys('save', { id, key: `pretend-${id}-${'k'.repeat(24)}` });
  key = (await agentKey()).key;
});
after(() => t.close());

test('an agent connects with its key, and nobody without one', async () => {
  const hello = await rpc('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'test', version: '1' },
  });
  assert.equal(hello.data.result.serverInfo.name, 'fil');
  const { data } = await rpc('tools/list', {});
  const tools = data.result.tools.map((x) => x.name);
  for (const name of [
    'create_canvas',
    'add_prompt',
    'add_node',
    'generate',
    'check_node',
    'look',
  ])
    assert.ok(tools.includes(name), name);
  for (const auth of [null, 'fct_' + 'x'.repeat(43), 'local'])
    assert.equal((await rpc('tools/list', {}, auth)).status, 401);
});

test('a flow is built, priced, run and read back', async () => {
  const canvas_id = /Canvas id: (\S+)/.exec(
    (await did('create_canvas', { name: 'Coffee launch' })).text,
  )[1];
  const prompt = idIn(
    (await did('add_prompt', { canvas_id, text: 'A coffee bar at dawn' })).text,
  );
  const node = (
    await did('add_node', { canvas_id, kind: 'image', inputs: [prompt] })
  ).text;
  assert.match(node, /GPT Image/, 'it starts on a model whose key is here');
  const node_id = idIn(node);

  const priced = await did('generate', { canvas_id, node_id, max_cents: 0 });
  assert.match(priced.text, /would cost up to \$0\.\d\d .*nothing ran/s);
  assert.match(
    (await did('generate', { canvas_id, node_id, max_cents: 200 })).text,
    /^Generating/,
  );
  let seen;
  for (let i = 0; i < 6 && !/ · done · /.test(seen); i++)
    seen = (await did('check_node', { canvas_id, node_id, wait: 25 })).text;
  assert.match(seen, / · done · 1 run/);
  assert.ok(
    (await did('look', { canvas_id, node_id })).pictures >= 1,
    'its picture comes with the answer',
  );
  assert.match(
    (await did('get_canvas', { canvas_id })).text,
    /Coffee launch.*A coffee bar at dawn/s,
  );
});

test('arrange moves prompts together without letting stale positions overwrite them', async () => {
  const canvas_id = /Canvas id: (\S+)/.exec(
    (await did('create_canvas', { name: 'Layout' })).text,
  )[1];
  const ids = [];
  for (const text of ['First', 'Second'])
    ids.push(idIn((await did('add_prompt', { canvas_id, text })).text));
  const read = async () =>
    (
      await t.fil.db.query(
        'select id, version, content from canvas_items where id = any($1::uuid[]) order by id',
        [ids],
      )
    ).rows;
  const before = await read();
  await did('arrange', {
    canvas_id,
    groups: [{ title: 'Pair', layout: 'grid', node_ids: ids }],
  });
  const after = await read();
  for (const [i, row] of after.entries()) {
    assert.equal(row.version, before[i].version + 1);
    assert.equal(row.content.text, before[i].content.text);
  }
  const items = [before[0], after[1]];
  const denied = await t.ask('/rest/v1/rpc/place_canvas_items', {
    board: canvas_id,
    items,
  });
  assert.equal(denied.status, 403);
  const { rows } = await t.fil.db.query(
    'select place_canvas_items($1, $2) as id',
    [canvas_id, JSON.stringify(items)],
  );
  assert.deepEqual(rows, [{ id: after[1].id }]);
  assert.deepEqual((await read())[0], after[0]);
});

test('a model without its key says which key it needs', async () => {
  const canvas_id = /Canvas id: (\S+)/.exec(
    (await did('create_canvas', { name: 'No key' })).text,
  )[1];
  const r = await use('add_node', { canvas_id, kind: 'video' });
  assert.equal(r.bad, true);
  assert.match(r.text, /Settings › API keys/);
});

test('an agent stops at its daily limit', async () => {
  const mine = await agentKey({ dailyCredits: 1 });
  const canvas_id = /Canvas id: (\S+)/.exec(
    (await use('create_canvas', { name: 'Limited' }, mine.key)).text,
  )[1];
  const prompt = idIn(
    (await use('add_prompt', { canvas_id, text: 'A cup' }, mine.key)).text,
  );
  const node_id = idIn(
    (
      await use(
        'add_node',
        { canvas_id, kind: 'image', inputs: [prompt] },
        mine.key,
      )
    ).text,
  );
  const r = await use(
    'generate',
    { canvas_id, node_id, max_cents: 200 },
    mine.key,
  );
  assert.equal(r.bad, true);
  assert.match(r.text, /may spend \$0\.01 a day/);
});

test('a revoked key stops working at once', async () => {
  const mine = await agentKey();
  assert.equal((await rpc('tools/list', {}, mine.key)).status, 200);
  const { keys } = (await t.studio({ action: 'agentKeys' })).data;
  assert.equal(
    JSON.stringify(keys).includes(mine.key),
    false,
    'a key is shown once',
  );
  await t.studio({ action: 'revokeAgentKey', id: keys[0].id });
  assert.equal((await rpc('tools/list', {}, mine.key)).status, 401);
});
