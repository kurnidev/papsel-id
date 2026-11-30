import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const load=()=>import('../components/public/Land');
test('land filters render accessible transaction, price basis, period and agriculture controls',async()=>{
 const m=await load();assert.equal(typeof m.LandSearchFilters,'function');
 const html=renderToStaticMarkup(createElement(m.LandSearchFilters,{values:{transactionType:'rent',priceUnit:'hectare',rentalPeriod:'season'},set:()=>{}}));
 for(const name of ['transactionType','priceUnit','rentalPeriod','irrigationType','vehicleAccess','waterSource'])assert.match(html,new RegExp('name="'+name+'"'));
 assert.match(html,/value="hectare" selected/);assert.match(html,/value="season" selected/);
 assert.match(html,/<label/);
});

test('agricultural filters retain exact saved free-text values in labelled textboxes',async()=>{
 const {LandSearchFilters}=await load();
 const values={transactionType:'rent',priceUnit:'hectare',rentalPeriod:'season',irrigationType:'Tadah hujan',vehicleAccess:' Truk kecil ',waterSource:'Sumur <pribadi> {water}'};
 const html=renderToStaticMarkup(createElement(LandSearchFilters,{values,set:()=>{}}));
 for(const [name,label,value] of [['irrigationType','Jenis irigasi','Tadah hujan'],['vehicleAccess','Akses kendaraan',' Truk kecil '],['waterSource','Sumber air','Sumur &lt;pribadi&gt; {water}']]){
  const control=html.match(new RegExp('<label>'+label+'(<input[^>]*name="'+name+'"[^>]*>)</label>'))?.[1];
  assert.ok(control,`${name} must remain an accessible free-text input, not a fixed-token select`);
  assert.match(control,/type="text"/);
  assert.ok(control.includes(`value="${value}"`),`${name} must preserve the exact saved value`);
 }
 for(const name of ['transactionType','priceUnit','rentalPeriod'])assert.match(html,new RegExp('<select[^>]*name="'+name+'"'));
});

test('land facts expose declared legal and farming data, never private meeting points, with literal user content',async()=>{
 const m=await load();assert.equal(typeof m.LandFacts,'function');
 const property={details:{frontage:25,irrigationType:'technical',vehicleAccess:'truck',waterSource:'river',disputeDisclosure:'<UNVERIFIED> {title}',surveyMeetingPoint:'PRIVATE'},transactionType:'rent',minimumRentalMonths:12,deposit:0,availableFrom:'2027-01-01'} as const;
 const html=renderToStaticMarkup(createElement(m.LandFacts,{property}));
 assert.match(html,/25/);assert.match(html,/technical/);assert.match(html,/&lt;UNVERIFIED&gt; \{title\}/);assert.doesNotMatch(html,/PRIVATE|surveyMeetingPoint/);
 assert.match(html,/pernyataan pemasang iklan, bukan hasil verifikasi hukum/);assert.match(html,/Minimum sewa/);assert.match(html,/Uang jaminan/);
});
test('land facts translate only recognized advertiser relationship enums, preserving other literal declarations',async()=>{
 const {LandFacts}=await load();
 for(const [value,label] of [['owner','Pemilik'],['authorized','Pihak yang diberi kuasa'],['owner <declared>','owner &lt;declared&gt;']]){
  const html=renderToStaticMarkup(createElement(LandFacts,{property:{details:{advertiserRelationship:value,irrigationType:'technical',occupancyStatus:'owner',rightsExpiry:'2027-01-01',plantedArea:10000}}}));
  assert.ok(html.includes(`<dt>Hubungan pemasang dengan properti</dt><dd style="overflow-wrap:anywhere">${label}</dd>`),`${value} must have the correct relationship label`);
  assert.match(html,/>technical<\/dd>/);
  assert.match(html,/>owner<\/dd>/);
  assert.match(html,/>2027-01-01<\/dd>/);
  assert.match(html,/>10\.000 m² · 1 ha<\/dd>/);
 }
});

test('comparison renders real records, explicit price basis, UGC and mobile-scroll accessible table',async()=>{
 const m=await import('../components/public/Comparison').catch(()=>({} as any));assert.equal(typeof m.ComparisonTable,'function');
 const html=renderToStaticMarkup(createElement(m.ComparisonTable,{properties:[{id:'real',slug:'real-slug',title:'<Actual> {title}',price:900000,transactionType:'rent',priceUnit:'hectare',rentalPeriod:'season',landArea:10000,category:'Sawah',certificate:'SPT',roadAccess:'asphalt',regency:'Merauke',details:{irrigationType:'technical'}}]}));
 assert.match(html,/&lt;Actual&gt; \{title\}/);assert.match(html,/\/properti\/real-slug/);assert.match(html,/\/ha/);assert.match(html,/musim tanam/);assert.match(html,/scope="col"/);assert.match(html,/tabindex="0"/);
});
test('survey control delegates to private dashboard workflow, not direct advertiser contact',async()=>{
 const m=await import('../components/public/SearchWorkflows').catch(()=>({} as any));assert.equal(typeof m.SurveyLink,'function');
 const html=renderToStaticMarkup(createElement(m.SurveyLink,{propertyId:'property A'}));
 assert.match(html,/\/dashboard\/permintaan\?propertyId=property%20A/);assert.doesNotMatch(html,/wa.me|tel:|mailto:/);
});
