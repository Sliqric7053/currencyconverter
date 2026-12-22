/* Fake-LanguageModel adapter tests, not evidence of real inference. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(__dirname + '/local-ai.js', 'utf8');
function adapter(LanguageModel, active = true) {
  const box = {LanguageModel, DOMException, navigator: {userActivation: {isActive: active}}};
  vm.runInNewContext(source, box);
  return box.LocalAI;
}
const isAbort = error => error.name === 'AbortError';
test('no API, invalid state and availability errors are unavailable', async () => {
  assert.equal(await adapter().availability(), 'unavailable');
  for (const behavior of [() => 'unknown', () => { throw Error('API error'); }]) {
    const local = adapter({availability: behavior, create() {}});
    assert.equal(await local.availability(), 'unavailable');
  }
  await assert.rejects(adapter().run('hello'), /unavailable/);
});
test('availability calls native preflight with matching language and never creates', async () => {
  for (const state of ['available', 'downloading', 'downloadable', 'unavailable']) {
    const local = adapter({availability(opts) {
      assert.equal(opts.expectedOutputs[0].languages[0], 'de');
      return state;
    }, create() { assert.fail('unexpected create'); }});
    assert.equal(await local.availability({language:'de'}), state);
  }
});
test('create happens before await, progress is bounded, session released on success', async () => {
  const updates = [];
  let started = false, destroyed = 0;
  const local = adapter({availability() {assert.fail('preflight inside click');}, create(opts) {
    started = true;
    const monitor = new EventTarget();
    opts.monitor(monitor);
    for (const loaded of [0,.5,1.3,NaN]) {
      monitor.dispatchEvent(Object.assign(new Event('downloadprogress'), {loaded}));
    }
    assert.equal(opts.initialPrompts[0].content,'Be concise.');
    return {prompt: (input) => {assert.equal(input,'hello'); return ' Result ';}, destroy() {destroyed++;}};
  }});
  const result = local.run('hello',{systemPrompt:'Be concise.',onProgress:n=>updates.push(n)});
  assert.equal(started,true);
  assert.equal(await result,'Result');
  assert.deepEqual(updates,[0,.5,1]);
  assert.equal(destroyed,1);
});
test('no activation, pre-aborted, or input too long never create', async () => {
  const api = {availability() {}, create() {assert.fail('unexpected create');}};
  await assert.rejects(adapter(api,false).run('hello'),/button/);
  const c = new AbortController();
  c.abort();
  await assert.rejects(adapter(api).run('hello',{signal:c.signal}),isAbort);
  await assert.rejects(adapter(api).run('x'.repeat(4001)),/exceeds/);
});
test('rejects oversize and prompt errors then frees the session', async () => {
  let destroyed = 0;
  for (const prompt of [()=>'x'.repeat(2401),()=>{throw Error('prompt error');}]) {
    const local = adapter({availability(){},create(){return {prompt,destroy(){destroyed++;}};}});
    await assert.rejects(local.run('hello'),/exceeds|prompt error/);
  }
  assert.equal(destroyed,2);
});
test('cancel during model startup, then destroy any late session', async () => {
  let resolveStartup, destroyed = 0;
  const local = adapter({availability(){},create(){return new Promise(resolve=>{resolveStartup=resolve;});}});
  const c = new AbortController();
  const result = local.run('hello',{signal:c.signal});
  c.abort();
  await assert.rejects(result,isAbort);
  resolveStartup({prompt(){assert.fail('stale prompt');}, destroy(){destroyed++;}});
  await new Promise(setImmediate);
  assert.equal(destroyed,1);
});
test('cancel during prompt frees the session and drops any late result', async () => {
  let resolvePrompt, destroyed = 0;
  const started = Promise.withResolvers();
  const local = adapter({availability(){},create(){return {prompt(){started.resolve();return new Promise(resolve=>{resolvePrompt=resolve;});},destroy(){destroyed++;}};}});
  const c = new AbortController();
  const result = local.run('hello',{signal:c.signal});
  await started.promise;
  c.abort();
  await assert.rejects(result,isAbort);
  resolvePrompt('stale');
  assert.equal(destroyed,1);
});
