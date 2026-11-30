import test from 'node:test';
import assert from 'node:assert/strict';

test('saved search payload includes only applied allowlisted filters, not page, sort, status or unsaved edits',async()=>{
 const m=await import('../components/public/SearchWorkflows').catch(()=>({} as any));assert.equal(typeof m.savedSearchFilters,'function');
 const query=new URLSearchParams('transactionType=rent&priceUnit=hectare&rentalPeriod=year&irrigationType=technical&page=3&sort=price_asc&status=published&arbitrary=secret&minPrice=200');
 assert.deepEqual(m.savedSearchFilters(query.toString()),{transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year',irrigationType:'technical',minPrice:'200'});
});
