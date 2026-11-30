import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSearch} from '../components/public/discovery.mjs';

test('land search retains transaction, quoted unit, rental period and agricultural filters across pagination',()=>{
 const values={q:'Sawah',transactionType:'rent',priceUnit:'hectare',rentalPeriod:'season',irrigationType:'technical',vehicleAccess:'truck',waterSource:'river',minPrice:'300',page:'2'};
 const query=buildSearch(values,true);
 for(const [key,value] of Object.entries(values))assert.equal(query.get(key),value,key);
 assert.equal(buildSearch(values).get('page'),'1');
});
