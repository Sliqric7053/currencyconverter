const pairs = {1:'AUD',2:'NZD',3:'CNY',4:'EUR',5:'ZAR',6:'GBP'};
const amountInput = document.getElementById('value');
const pairInput = document.getElementById('selection');
const output = document.getElementById('conversion');
const status = document.getElementById('rate-status');
let latest = 0;

function rateStore(currency, value) {
  return new Promise((resolve,reject) => {
    const open = indexedDB.open('currency-db',2);
    open.onerror = () => reject(open.error);
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains('rates')) open.result.createObjectStore('rates');
    };
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('rates',value ? 'readwrite' : 'readonly');
      const store = tx.objectStore('rates');
      const request = value ? store.put(value,currency) : store.get(currency);
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}
function validRate(entry,currency) {
  return entry && entry.base === 'USD' && entry.quote === currency &&
    Number.isFinite(entry.rate) && entry.rate > 0 && /^\d{4}-\d{2}-\d{2}$/.test(entry.date);
}
async function convertCurrency() {
  const id = ++latest;
  const raw = amountInput.value.trim();
  const amount = Number(raw);
  const currency = pairs[pairInput.value];
  output.value = '—';
  if (!/^\d+(?:\.\d+)?$/.test(raw) || !Number.isFinite(amount) || amount < 0 || !currency) {
    status.textContent = 'Use an ungrouped amount, e.g. 1000 or 1000.50, and select a currency.';
    return;
  }
  status.textContent = 'Getting the latest available rate…';
  let entry;
  let cached = false;
  try {
    const response = await fetch('https://api.frankfurter.dev/v2/rates?base=USD&quotes=' + currency);
    if (!response.ok) throw new Error('Rate unavailable');
    const data = await response.json();
    entry = Array.isArray(data) && data.find(row => validRate(row,currency));
    if (!entry) throw new Error('Invalid rate');
    rateStore(currency,entry).catch(() => {});
  } catch {
    cached = true;
    try { entry = await rateStore(currency); } catch { entry = null; }
  }
  if (id !== latest) return;
  if (!validRate(entry,currency)) {
    status.textContent = 'No saved rate for this pair. Connect to the internet and try again.';
    return;
  }
  const converted = amount * entry.rate;
  if (!Number.isFinite(converted)) {
    status.textContent = 'Amount is too large to convert.';
    return;
  }
  output.value = new Intl.NumberFormat('en', {style:'currency',currency,currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2}).format(converted);
  status.textContent = (cached ? 'Saved rate' : 'Rate') + ' dated ' + entry.date + ' · 1 USD = ' + entry.rate + ' ' + currency + ' · Frankfurter';
}
function invalidateConversion() {
  latest++;
  output.value = '—';
  status.textContent = 'Select Convert amount to use a dated rate.';
}
amountInput.addEventListener('input',invalidateConversion);
pairInput.addEventListener('change',invalidateConversion);
document.getElementById('convert-form').addEventListener('submit', event => {
  event.preventDefault();
  convertCurrency();
});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
