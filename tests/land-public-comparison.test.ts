import test from 'node:test';
import assert from 'node:assert/strict';

async function model(){return import('../components/public/comparison-model').catch(()=>({} as any));}
test('comparison persists only stable identifiers, deduplicates, caps three and safely reads corrupt storage',async()=>{
 const m=await model();assert.equal(typeof m.readComparison,'function','comparison storage is implemented');
 assert.deepEqual(m.readComparison('invalid'),[]);
 assert.deepEqual(m.readComparison(JSON.stringify([{id:'a',slug:'one',title:'private'},null,{id:'a',slug:'duplicate'},{id:'b',slug:'two'},{id:'c',slug:'three'},{id:'d',slug:'four'}])),[{id:'a',slug:'one'},{id:'b',slug:'two'},{id:'c',slug:'three'}]);
 const initial=[{id:'a',slug:'one'},{id:'b',slug:'two'},{id:'c',slug:'three'}];
 assert.deepEqual(m.toggleComparison(initial,{id:'d',slug:'four',price:42}),initial);
 assert.deepEqual(m.toggleComparison(initial,{id:'b',slug:'two'}),[initial[0],initial[2]]);
});
