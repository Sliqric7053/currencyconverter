const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../main.js'),'utf8');

test('converts and reuses a saved GBP rate offline, without substituting other pairs',async()=>{
  const values = new Map();
  const amount = {value:'12'};
  const selection = {value:'6'};
  const output = {value:'',insertAdjacentElement(_,node){this.status=node;}};
  let offline=false;
  const indexedDB={open(){
    const open={result:{close(){},transaction(){
      const tx={objectStore(){return {
        put(value,key){values.set(key,value);queueMicrotask(()=>tx.oncomplete());return {};},
        get(key){queueMicrotask(()=>tx.oncomplete());return {result:values.get(key)};}
      };}};
      return tx;
    }}};
    queueMicrotask(()=>open.onsuccess());
    return open;
  }};
  const scope={document:{
    getElementById:id=>({value:amount,selection,conversion:output})[id],
    createElement:()=>({setAttribute(){}})
  },navigator:{},indexedDB,fetch:async(url)=>{
    assert.match(url,/quotes=GBP$/);
    if(offline) throw new Error('offline');
    return {ok:true,json:async()=>[{base:'USD',quote:'GBP',rate:.75,date:'2026-12-21'}]};
  }};
  vm.runInNewContext(source,scope);
  await scope.convertCurrency();
  assert.equal(output.value,'9.00');
  assert.match(output.status.textContent,/Rate dated 2026-12-21/);
  offline=true;
  amount.value='4';
  await scope.convertCurrency();
  assert.equal(output.value,'3.00');
  assert.match(output.status.textContent,/Saved rate dated 2026-12-21/);
  selection.value='5';
  await scope.convertCurrency();
  assert.equal(output.value,'');
  assert.match(output.status.textContent,/No saved rate/);
  amount.value='nope';
  await scope.convertCurrency();
  assert.match(output.status.textContent,/Enter a valid amount/);
});
