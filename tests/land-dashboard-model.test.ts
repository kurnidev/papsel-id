import test from 'node:test';
import assert from 'node:assert/strict';
import {listingPayload,validateListingStep,listingOperationVerified,compareListingQuotes} from '../components/dashboard/model';
import {listingEditState} from '../components/dashboard/ListingForm';
test('management verifies exact target readback including reconfirmation without republishing',()=>{
 const p={id:'one',status:'inactive',availabilityConfirmedAt:null};
 assert.equal(listingOperationVerified('confirmAvailability',p,{...p,availabilityConfirmedAt:'2027-01-01',expiresAt:'2027-04-01'}),true);
 assert.equal(listingOperationVerified('confirmAvailability',p,{...p,status:'published',availabilityConfirmedAt:'2027-01-01',expiresAt:'2027-04-01'}),false);
 assert.equal(listingOperationVerified('rented',p,{...p,status:'rented'}),true);
 assert.equal(listingOperationVerified('rented',p,{...p,status:'published'}),false);
 assert.equal(listingOperationVerified('rented',p,{id:'other',status:'rented'}),false);
});
test('quote ordering groups unlike contexts before comparing numeric amounts',()=>{
 const a={price:1000,transactionType:'rent',priceUnit:'m2',rentalPeriod:'month'};
 assert.ok(compareListingQuotes(a,{...a,price:2000})<0);
 assert.equal(Math.sign(compareListingQuotes(a,{price:1,transactionType:'sale',priceUnit:'total'})),Math.sign(compareListingQuotes(a,{price:999999,transactionType:'sale',priceUnit:'total'})));
});
const valid={title:'Tanah Merauke',category:'Tanah',locationId:'merauke',address:'Jalan Merauke',landArea:100,certificate:'SHM',price:1000,description:'Tanah dekat jalan utama Merauke',images:[{id:'photo'}],acceptDisclaimer:true};
test('rental payload preserves quoted units, numeric optional terms and private owner geometry',()=>{
 const payload=listingPayload({...valid,transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year',minimumRentalMonths:'12',deposit:'0',availableFrom:'2027-01-01',locationPrecision:'approximate',boundaryJson:'[[-8.5,140.4],[-8.6,140.4],[-8.6,140.5]]',details:{surveyMeetingPoint:'Owner-only meeting point'}},false);
 assert.equal(payload.minimumRentalMonths,12);assert.equal(payload.deposit,0);assert.equal(payload.price,1000);
 assert.deepEqual(payload.boundary,[[-8.5,140.4],[-8.6,140.4],[-8.6,140.5]]);assert.equal(payload.locationPrecision,'approximate');assert.equal('boundaryJson' in payload,false);
 assert.equal(payload.details.surveyMeetingPoint,'Owner-only meeting point');
});
test('legacy edit defaults remain sale and permit optional land/rental details',()=>{
 const state=listingEditState(valid);assert.equal(state.transactionType,'sale');assert.equal(state.priceUnit,'total');assert.equal(state.locationPrecision,'exact');
 assert.deepEqual(listingPayload(state,false).boundary,[]);assert.equal(listingPayload(state,false).rentalPeriod,null);
 for(let step=0;step<5;step++)assert.equal(validateListingStep(step,{...state,acceptDisclaimer:true},'id'),'');
});
test('form rejects malformed, oversized, short and out-of-range polygons before sending',()=>{
 for(const boundaryJson of ['not json','{}','[[0,0],[1,1]]','[[91,0],[1,1],[2,2]]',JSON.stringify(Array.from({length:101},()=>[0,0]))])assert.ok(validateListingStep(0,{...valid,boundaryJson},'id'),boundaryJson);
 assert.equal(validateListingStep(0,{...valid,boundaryJson:'[]'},'id'),'');
});
test('blank optional details are omitted instead of being coerced to zero or invalid enum/date',()=>{
 const payload=listingPayload({...valid,details:{slope:'',rightsExpiry:'',advertiserRelationship:'',plantAge:'',productiveCondition:'Advertiser statement',frontage:0}},false);
 assert.deepEqual(payload.details,{productiveCondition:'Advertiser statement',frontage:0});
});
test('rental period and finite optional rental terms are validated without requiring legacy optional fields',()=>{
 for(const extra of [{rentalPeriod:''},{rentalPeriod:'month',minimumRentalMonths:'0'},{rentalPeriod:'year',minimumRentalMonths:'1.5'},{rentalPeriod:'season',minimumRentalMonths:'2'},{rentalPeriod:'month',deposit:'-1'},{rentalPeriod:'month',deposit:'Infinity'}])assert.ok(validateListingStep(2,{...valid,transactionType:'rent',...extra},'id'));
 assert.equal(validateListingStep(2,{...valid,transactionType:'rent',rentalPeriod:'season',minimumRentalMonths:'',deposit:''},'id'),'');
 const sale=listingPayload({...valid,transactionType:'sale',rentalPeriod:'month',minimumRentalMonths:'3',deposit:'50'},false);assert.equal(sale.rentalPeriod,null);assert.equal(sale.minimumRentalMonths,null);assert.equal(sale.deposit,null);
});
