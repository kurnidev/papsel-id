import {test} from 'node:test';
import assert from 'node:assert/strict';
import {savedSearchFilters} from '../components/public/SearchWorkflows';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';
import {searchProperties} from '../lib/listings';
import {workflowActions,workflowData} from '../lib/property-workflows';

test('price bounds materialize their effective quote basis without requiring a price sort',()=>{
 assert.deepEqual(savedSearchFilters('minPrice=0'),{minPrice:'0',transactionType:'sale',priceUnit:'total'});
 assert.deepEqual(savedSearchFilters('maxPrice=1000&rentalPeriod=month'),{maxPrice:'1000',rentalPeriod:'month',transactionType:'rent',priceUnit:'total'});
});

test('non-price searches do not acquire default quote restrictions',()=>{
 for(const query of ['', 'sort=newest', 'sort=area_desc', 'sort=views_desc', 'minPrice=&maxPrice='])assert.deepEqual(savedSearchFilters(query),{});
 assert.deepEqual(savedSearchFilters('transactionType=rent'),{transactionType:'rent'});
 assert.deepEqual(savedSearchFilters('rentalPeriod=month'),{rentalPeriod:'month'});
 assert.deepEqual(savedSearchFilters('priceUnit=m2&minArea=20&maxArea=100'),{priceUnit:'m2',minArea:'20',maxArea:'100'});
});

test('price comparison preserves explicit filters and strips only non-applied or non-filter state',()=>{
 const query=new URLSearchParams({q:'  applied query  ',category:'Tanah',regency:'merauke',district:'district-id',village:'village-id',certificate:'SHM',minPrice:'0',maxPrice:'1000',minArea:'20',maxArea:'100',transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year',irrigationType:'technical',vehicleAccess:'car',waterSource:'well',sort:'price_desc',page:'3',limit:'2',status:'draft',unsaved:'different query',arbitrary:'ignored'});
 assert.deepEqual(savedSearchFilters(query.toString()),{q:'applied query',category:'Tanah',regency:'merauke',district:'district-id',village:'village-id',certificate:'SHM',minPrice:'0',maxPrice:'1000',minArea:'20',maxArea:'100',transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year',irrigationType:'technical',vehicleAccess:'car',waterSource:'well'});
 assert.deepEqual(savedSearchFilters('sort=price_asc&transactionType=sale&rentalPeriod=month&priceUnit=m2'),{transactionType:'sale',rentalPeriod:'month',priceUnit:'m2'},'do not repair contradictory explicit values; leave validation to the search contract');
});

// Exercise the actual browser payload helper against real public search and in-app matching.
// memory:true deliberately prevents DATABASE_URL or a persistent PGlite directory being used.
test('saved price sorts retain the effective quote basis in public results and in-app matches',async t=>{
 const db=await createDatabase({memory:true});
 try{
  const app=new Backend(db);
  await db.query("INSERT INTO users(id,name,email,password_hash,role) VALUES('price-owner','Owner','price-owner@example.test','test-only','advertiser'),('price-buyer','Buyer','price-buyer@example.test','test-only','user')");
  const context={token:await app.session('price-buyer')};
  for(const [id,transaction,unit,period,status] of [
   ['sale-total','sale','total',null,'published'],
   ['sale-m2','sale','m2',null,'published'],
   ['sale-hectare','sale','hectare',null,'published'],
   ['rent-month-total','rent','total','month','published'],
   ['rent-month-m2','rent','m2','month','published'],
   ['rent-year-total','rent','total','year','published'],
   ['rent-year-hectare','rent','hectare','year','published'],
   ['rent-season-total','rent','total','season','published'],
   ['draft-sale-total','sale','total',null,'draft'],
  ])await db.query("INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status,transaction_type,price_unit,rental_period) VALUES($1,'price-owner',$1,$1,'Tanah','merauke','Merauke',200,500,'Price basis regression fixture','SHM','Road',$5,$2,$3,$4)",[id,transaction,unit,period,status]);

  const cases:[string,string,string[]][]=[
   ['sale ascending','sort=price_asc',['sale-total']],
   ['sale descending','sort=price_desc',['sale-total']],
   ['monthly rent ascending','sort=price_asc&transactionType=rent&rentalPeriod=month',['rent-month-total']],
   ['yearly rent descending','sort=price_desc&transactionType=rent&rentalPeriod=year',['rent-year-total']],
   ['inferred seasonal rent','sort=price_asc&rentalPeriod=season',['rent-season-total']],
   ['explicit sale unit','sort=price_desc&priceUnit=m2',['sale-m2']],
   ['explicit rental unit','sort=price_asc&transactionType=rent&rentalPeriod=year&priceUnit=hectare',['rent-year-hectare']],
  ];
  for(const [name,query,expected] of cases)await t.test(name,async()=>{
   const original=await searchProperties(app,Object.fromEntries(new URLSearchParams(query)));
   assert.deepEqual(original.items.map(item=>item.id).sort(),expected);
   const filters=savedSearchFilters(query);
   const saved=await workflowActions(app,'saveSearch',{name,filters,emailNotifications:false},context);
   const data=await workflowData(app,context);
   assert.deepEqual(data.searchMatches.filter(match=>match.searchId===saved.id).map(match=>match.propertyId).sort(),expected,'saved notifications must match the original search membership');
   assert.deepEqual(data.savedSearches.find(search=>search.id===saved.id)?.filters,filters);
   const reapplied=await searchProperties(app,filters);
   assert.equal(reapplied.total,original.total);
   assert.deepEqual(reapplied.items.map(item=>item.id).sort(),expected);
   assert.equal(filters.transactionType,new URLSearchParams(query).get('transactionType')||(filters.rentalPeriod?'rent':'sale'));
   assert.equal(filters.priceUnit,new URLSearchParams(query).get('priceUnit')||'total');
   assert.ok(!('sort' in filters));
  });
 }finally{await db.close()}
});
