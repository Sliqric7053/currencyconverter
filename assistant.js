const aiInput = document.getElementById('ai-input');
const aiApply = document.getElementById('ai-apply');
const aiButton = 'Preview fields';
const aiAction = 'preview fields';
const aiSystem = 'Extract conversion fields only. Return exactly JSON object {"amount":number,"source":"USD","target":"AUD|NZD|CNY|EUR|ZAR|GBP"} with one valid target code, no markdown. Only accept explicitly US-dollar inputs and a supported destination. Amount must be nonnegative and no more than 1000000000. Do not guess missing values, invent a rate, or perform a calculation. Return {} if not supported or ambiguous.';
let preview;
function canRunAI() { return Boolean(aiInput.value.trim()); }
function makeAIRequest() {
  aiApply.hidden = true;
  preview = undefined;
  return aiInput.value.trim();
}
function handleAIOutput(value) {
  let parsed;
  try { parsed = JSON.parse(value); } catch { /* Invalid output is not applied. */ }
  const target = Object.keys(pairs).find(key => pairs[key] === parsed?.target);
  if (!target || parsed?.source !== 'USD' || typeof parsed.amount !== 'number' ||
      !Number.isFinite(parsed.amount) || parsed.amount < 0 || parsed.amount > 1e9 ||
      !/^\d+(?:\.\d+)?$/.test(String(parsed.amount))) {
    ai.result.textContent = 'Could not identify a supported USD conversion. Try “Convert 25 US dollars to euros.”';
    return;
  }
  preview = {amount:parsed.amount,target,code:parsed.target};
  ai.result.textContent = 'Model preview: ' + preview.amount + ' USD → ' + preview.code + '. Check before applying.';
  aiApply.hidden = false;
}
const ai = {
  run: document.getElementById('ai-run'),
  cancel: document.getElementById('ai-cancel'),
  readiness: document.getElementById('ai-readiness'),
  result: document.getElementById('ai-result')
};
let aiState = 'unavailable';
let aiActive;
function syncAI() {
  ai.run.disabled = Boolean(aiActive) || !canRunAI() || !['available','downloadable'].includes(aiState);
  ai.cancel.hidden = !aiActive;
  ai.run.textContent = aiState === 'downloadable' ? 'Download model & ' + aiAction : aiButton;
}
async function refreshAI() {
  aiState = await LocalAI.availability({language:'en'});
  ai.readiness.textContent = {
    available: 'On-device model ready. AI requests stay on this device.',
    downloadable: 'Setup requires an optional browser model download. Your input is not sent to an AI service.',
    downloading: 'Browser setup is still in progress. Reopen this panel to check again.',
    unavailable: 'On-device AI unavailable right now. The manual tool still works.'
  }[aiState];
  syncAI();
}
function cancelAI(message) {
  if (aiActive) {
    aiActive.abort();
    aiActive = undefined;
    ai.result.textContent = message;
  }
  syncAI();
}
ai.cancel.addEventListener('click',() => cancelAI('Cancelled.'));
ai.run.addEventListener('click',async () => {
  const request = makeAIRequest();
  if (!request) return;
  const controller = new AbortController();
  aiActive = controller;
  syncAI();
  ai.result.textContent = aiState === 'downloadable' ? 'Preparing the browser model…' : 'Working on this device…';
  try {
    const output = await LocalAI.run(request, {
      language:'en', signal:controller.signal, systemPrompt:aiSystem,
      onProgress:fraction => {
        if (aiActive === controller && aiState === 'downloadable') ai.result.textContent = 'Downloading browser model · ' + Math.round(100*fraction) + '%';
      }
    });
    if (aiActive === controller) handleAIOutput(output);
  } catch {
    if (aiActive === controller) ai.result.textContent = 'No suggestion available. Try again or use the manual tool.';
  } finally {
    if (aiActive === controller) { aiActive = undefined; refreshAI(); }
  }
});
document.querySelector('.suite-ai').addEventListener('toggle',event => {
  if (event.currentTarget.open && !aiActive) refreshAI();
});
refreshAI();
aiInput.addEventListener('input', () => {
  cancelAI('');
  ai.result.textContent = '';
  preview = undefined;
  aiApply.hidden = true;
});
aiApply.addEventListener('click', () => {
  if (!preview) return;
  amountInput.value = String(preview.amount);
  pairInput.value = preview.target;
  latest++;
  output.value = '—';
  status.textContent = 'Preview applied. Select Convert amount to use a dated rate.';
  ai.result.textContent = 'Applied to the form. No conversion was run.';
  aiApply.hidden = true;
  document.querySelector('#convert-form button').focus();
});
