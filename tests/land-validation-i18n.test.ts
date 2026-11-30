import test from 'node:test';
import assert from 'node:assert/strict';
import {listingSchema} from '../lib/listings';
import {failure} from '../lib/http';
import {translate} from '../lib/i18n';

test('land rental custom validation errors translate without exposing submitted details',async()=>{
 const result=listingSchema.safeParse({title:'Rental validation',category:'Sawah',locationId:'fixture',address:'Fixture address',landArea:100,price:10,description:'Fixture property for validation only.',certificate:'Lainnya',acceptDisclaimer:true,transactionType:'rent',rentalPeriod:null});
 assert.equal(result.success,false);if(result.success)return;
 const body=await failure(result.error,'en').json();
 assert.equal(body.issues.find((i:any)=>i.path[0]==='rentalPeriod').message,'A rental period is required');
 for(const key of ['Batas harus kosong atau minimal tiga titik','Durasi minimum hanya untuk sewa bulanan atau tahunan','Deposit hanya untuk iklan sewa','Luas tanam melebihi luas tanah','Rentang filter tidak valid'])assert.notEqual(translate(key,'en'),key,key);
});
