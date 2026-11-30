import test from 'node:test';
import assert from 'node:assert/strict';
import {formatPropertyPrice,formatLandArea} from '../lib/property-presentation';

test('property price makes sale units and rental periods explicit without multiplying the quote',()=>{
 assert.match(formatPropertyPrice({price:250000,transactionType:'sale',priceUnit:'m2'},'id'),/250\.000.*\/m²/);
 assert.match(formatPropertyPrice({price:12000000,transactionType:'rent',priceUnit:'hectare',rentalPeriod:'season'},'id'),/12\.000\.000.*\/ha.*musim tanam/);
 assert.match(formatPropertyPrice({price:12000000,transactionType:'rent',priceUnit:'total',rentalPeriod:'year'},'en'),/12,000,000.*year/);
 assert.match(formatPropertyPrice({price:450000000},'id'),/450\.000\.000/);
});

test('land area displays both square metres and hectares without losing small areas',()=>{
 assert.equal(formatLandArea(15000,'id'),'15.000 m² · 1,5 ha');
 assert.equal(formatLandArea(15000,'en'),'15,000 m² · 1.5 ha');
 assert.match(formatLandArea(1,'en'),/0\.0001 ha/);
});
