import test from 'node:test';
import assert from 'node:assert/strict';
import {money,number,date,validateListingStep,listingPayload} from '../components/dashboard/model';

test('dashboard formatters follow active language while retaining IDR and WIT',()=>{
 const previous=globalThis.document;
 try {
  Object.defineProperty(globalThis,'document',{configurable:true,value:{documentElement:{lang:'en'}}});
  assert.equal(number(1234.5),'1,234.5');
  assert.equal(money(1234),new Intl.NumberFormat('en-GB',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(1234));
  assert.equal(date('2026-01-01T16:00:00Z'),'2 Jan 2026');
  assert.equal(date('invalid'),'—');
 }finally{Object.defineProperty(globalThis,'document',{configurable:true,value:previous})}
});
test('listing validation can localize interface errors without changing user fields or schema enums',()=>{
 const d={title:'Tanah',category:'Tanah',description:'Rumah pribadi',address:'Jalan Tanah'};
 assert.equal(validateListingStep(0,d,'en'),'The title must contain at least 8 characters.');
 assert.equal(validateListingStep(0,d,'id'),'Judul minimal 8 karakter.');
 const payload=listingPayload({...d,price:'1234',facilities:['Listrik']},false);
 assert.equal(payload.title,'Tanah');assert.equal(payload.category,'Tanah');assert.equal(payload.description,'Rumah pribadi');assert.equal(payload.address,'Jalan Tanah');assert.deepEqual(payload.facilities,['Listrik']);
});
