/* Native, opt-in on-device AI. No fallback service or network requests. */
(function (root) {
  'use strict';
  const states = new Set(['available', 'downloadable', 'downloading', 'unavailable']);
  const languages = new Set(['en', 'de', 'es', 'fr', 'ja']);
  const MAX_INPUT = 4000, MAX_SYSTEM = 1200, MAX_OUTPUT = 2400;
  function model() {
    const api = root.LanguageModel;
    return api && typeof api.availability === 'function' && typeof api.create === 'function' ? api : null;
  }
  function options(language = 'en') {
    if (!languages.has(language)) throw new TypeError('Unsupported local AI language.');
    return {
      expectedInputs: [{type: 'text', languages: [...new Set(['en', language])]}],
      expectedOutputs: [{type: 'text', languages: [language]}]
    };
  }
  async function availability({language = 'en'} = {}) {
    let timer;
    try {
      const api = model();
      if (!api) return 'unavailable';
      const pending = api.availability(options(language));
      const timeout = new Promise((resolve) => {
        timer = setTimeout(() => resolve('unavailable'), 6000);
      });
      const state = await Promise.race([pending, timeout]);
      return states.has(state) ? state : 'unavailable';
    } catch { return 'unavailable'; }
    finally { if (timer !== undefined) clearTimeout(timer); }
  }
  function abortError() { return new DOMException('Local AI request cancelled.', 'AbortError'); }
  function safeDestroy(session) { try { session?.destroy(); } catch { /* Already released. */ } }
  function bounded(text, limit, label) {
    if (typeof text !== 'string' || !text.trim()) throw new TypeError(label + ' must contain text.');
    if (text.length > limit) throw new RangeError(label + ' exceeds ' + limit + ' characters.');
    return text;
  }
  async function run(input, {language = 'en', signal, onProgress, systemPrompt} = {}) {
    if (signal?.aborted) throw abortError();
    bounded(input, MAX_INPUT, 'Local AI input');
    const config = options(language);
    if (systemPrompt !== undefined) config.initialPrompts = [{role: 'system', content: bounded(systemPrompt, MAX_SYSTEM, 'System prompt')}];
    const api = model();
    if (!api) throw new Error('On-device AI is unavailable on this browser or device.');
    if (root.navigator?.userActivation?.isActive === false) throw new Error('Start local AI using the button.');
    if (signal) config.signal = signal;
    if (typeof onProgress === 'function') {
      config.monitor = (monitor) => monitor.addEventListener('downloadprogress', (event) => {
        if (!settled && !signal?.aborted && Number.isFinite(event.loaded)) {
          try { onProgress(Math.max(0, Math.min(1, event.loaded))); } catch { /* Optional display callback. */ }
        }
      });
    }
    let session, settled = false, rejectAbort;
    const aborted = signal ? new Promise((_, reject) => { rejectAbort = reject; }) : null;
    aborted?.catch(() => {}); // Also handle synchronous native startup errors.
    const onAbort = () => rejectAbort(abortError());
    signal?.addEventListener('abort', onAbort, {once: true});
    const race = (operation) => !aborted ? operation : Promise.race([operation, aborted]);
    try {
      // Invoke create before any await, preserving the activating user gesture.
      const startup = Promise.resolve(api.create(config)).then((created) => {
        if (settled || signal?.aborted) {
          safeDestroy(created);
          throw abortError();
        }
        session = created;
        return created;
      });
      await race(startup);
      if (signal?.aborted) throw abortError();
      const output = await race(session.prompt(input, {signal}));
      if (signal?.aborted) throw abortError();
      return bounded(output, MAX_OUTPUT, 'Local AI response').trim();
    } finally {
      settled = true;
      signal?.removeEventListener('abort', onAbort);
      safeDestroy(session);
    }
  }
  root.LocalAI = Object.freeze({availability, run});
})(globalThis);
