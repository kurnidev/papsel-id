import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {createRequire} from 'node:module';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import * as form from '../components/dashboard/ListingForm';
import * as dashboard from '../components/dashboard/Dashboard';
import {landLabels} from '../components/dashboard/model';
import {formatCurrency,formatNumber,formatDate} from '../lib/i18n';
function load(file:string,language:'id'|'en'){
 const require=createRequire(`${process.cwd()}/${file}`);
 const dictionaries=Object.assign({},...['common','dashboard','land'].map(ns=>{try{return JSON.parse(fs.readFileSync(`lib/locales/${language}/${ns}.json`,'utf8'))}catch{return {}}}));
 const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
 const module={exports:{}};
 new Function('require','module','exports',source)((name:string)=>name==='@/components/shared/Preferences'?{useI18n:()=>({language,formatCurrency:(n:number)=>formatCurrency(n,language),formatNumber:(n:number)=>formatNumber(n,language),formatDate:(d:string,o:any)=>formatDate(d,language,o),t:(key:string)=>dictionaries[key]??key})}:require(name),module,module.exports);
 return module.exports as Record<string,any>;
}
function render(file:string,name:string,value:Record<string,any>,language:'id'|'en'='id'){
 const exports=load(file,language);assert.equal(typeof exports[name],'function',`${name} is a real rendered form section`);
 return renderToStaticMarkup(createElement(exports[name],{value,onChange:()=>{},property:value,onAction:()=>{},busy:false}));
}
test('real rental terms fields expose transaction/unit/period/minimum/deposit/availability in both languages',()=>{
 assert.ok(form);
 const file='components/dashboard/ListingForm.tsx';
 for(const language of ['id','en'] as const){const html=render(file,'ListingTermsFields',{transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year',minimumRentalMonths:12,deposit:0,availableFrom:'2027-01-01'},language);for(const name of ['transactionType','priceUnit','rentalPeriod','minimumRentalMonths','deposit','availableFrom'])assert.match(html,new RegExp(`name="${name}"`));assert.doesNotMatch(html,/land\.[A-Za-z]/);assert.match(html,/value="hectare" selected/);}
 const sale=render(file,'ListingTermsFields',{transactionType:'sale',priceUnit:'total'});assert.doesNotMatch(sale,/name="rentalPeriod"/);
});
test('owner privacy editor renders raw owner polygon and explicit public privacy warning',()=>{
 const html=render('components/dashboard/ListingForm.tsx','ListingLocationPrivacyFields',{locationPrecision:'approximate',boundaryJson:'[[-8.52123,140.41234],[-8.6,140.4],[-8.6,140.5]]'},'en');
 assert.match(html,/name="locationPrecision"/);assert.match(html,/name="boundaryJson"/);assert.match(html,/-8.52123/);assert.match(html,/not a legal survey/i);assert.match(html,/rounded to 2 decimal/i);
});
test('land details stay optional, translate their labels and preserve untrusted advertiser text',()=>{
 const html=render('components/dashboard/ListingForm.tsx','ListingLandDetails',{category:'Sawah',details:{surveyMeetingPoint:'Meet <secret>',floodHistory:'Banjir terakhir 2025'}},'en');
 for(const name of ['frontage','slope','fillCondition','floodHistory','vehicleAccess','irrigationType','waterSource','waterSeasonality','machineryAccess','growingSeasons','transportAccess','advertiserRelationship','occupancyStatus','disputeDisclosure','rightsExpiry','zoning','customaryRights','boundaryNotes','accessDirections','surveyMeetingPoint'])assert.match(html,new RegExp(`name="${name}"`));
 assert.doesNotMatch(html,/required=""/);assert.match(html,/Meet &lt;secret&gt;/);assert.match(html,/Banjir terakhir 2025/);assert.match(html,/only you and administrators/i);assert.doesNotMatch(html,/land\.[A-Za-z]/);
 const garden=render('components/dashboard/ListingForm.tsx','ListingLandDetails',{category:'Kebun',details:{}},'en');for(const name of ['plantAge','plantedArea','productiveCondition'])assert.match(garden,new RegExp(`name="${name}"`));
});
test('management shows expired inventory renewal, quoted price and only valid rented operation',()=>{
 assert.ok(dashboard);
 const file='components/dashboard/Dashboard.tsx';const property={id:'p',title:'Tanah <raw>',status:'published',price:500,landArea:100,transactionType:'rent',priceUnit:'m2',rentalPeriod:'month',expiresAt:'2020-01-01T00:00:00Z'};
 const html=render(file,'ListingAvailabilityActions',property,'en');assert.match(html,/value="confirmAvailability"/);assert.match(html,/value="rented"/);assert.match(html,/name="rentedUntil"/);assert.match(html,/Expired/);assert.match(html,/90 days/);
 const inactive=render(file,'ListingAvailabilityActions',{...property,status:'inactive'},'en');assert.doesNotMatch(inactive,/value="rented"/);assert.match(inactive,/does not republish/i);
 const sale=render(file,'ListingAvailabilityActions',{...property,transactionType:'sale'},'en');assert.doesNotMatch(sale,/value="rented"/);
});
test('preview rental summary shows deposit, minimum and both dates while upload guidance preserves original photos',()=>{
 const html=render('components/dashboard/ListingForm.tsx','ListingRentalSummary',{transactionType:'rent',deposit:0,minimumRentalMonths:12,availableFrom:'2027-01-01',availableUntil:'2028-01-01'},'en');
 assert.match(html,/Deposit/);assert.match(html,/12/);assert.match(html,/2027/);assert.match(html,/2028/);assert.doesNotMatch(html,/land\.[A-Za-z]/);
 const exports=load('components/dashboard/ListingForm.tsx','en');const photos=renderToStaticMarkup(createElement(exports.Uploads,{kind:'image',items:[{id:'original',url:'/original.jpg'}],onChange:()=>{}}));assert.match(photos,/entrance.*landmark/i);assert.match(photos,/\/original.jpg/);
});
test('dashboard card collections and preview mount the rental summary with shared quote formatters',()=>{
 const source=fs.readFileSync('components/dashboard/Dashboard.tsx','utf8');
 assert.doesNotMatch(source,/money\(/);assert.match(source,/<ListingRentalSummary property=\{p\}/);
 const tree=ts.createSourceFile('Dashboard.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);let cards=0,wrapped=0;
 function visit(n:ts.Node){if(ts.isJsxSelfClosingElement(n)&&n.tagName.getText(tree)==='PropertyCard'){cards++;if(n.parent.getText(tree).includes('ListingRentalSummary'))wrapped++;}ts.forEachChild(n,visit)}visit(tree);assert.equal(cards,2);assert.equal(wrapped,cards);
 const formSource=fs.readFileSync('components/dashboard/ListingForm.tsx','utf8');assert.match(formSource,/<ListingRentalSummary property=\{d\}/);assert.doesNotMatch(formSource,/money\(/);
});
test('dashboard explore exposes quote context before numeric filters and favorites never sorts unlike quotes by amount',()=>{
 const source=fs.readFileSync('components/dashboard/Dashboard.tsx','utf8');
 assert.match(source,/filters\.transactionType/);assert.match(source,/filters\.priceUnit/);assert.match(source,/filters\.rentalPeriod/);
 assert.doesNotMatch(source,/sort==='price'\?a\.price-b\.price/);assert.match(source,/compareListingQuotes\(a,b\)/);
});
test('land dictionary parity covers every shared form label',()=>{
 const en=JSON.parse(fs.readFileSync('lib/locales/en/land.json','utf8')),id=JSON.parse(fs.readFileSync('lib/locales/id/land.json','utf8'));assert.deepEqual(Object.keys(en).sort(),Object.keys(id).sort());
 for(const key of Object.values(landLabels)){assert.ok(en[key],key);assert.ok(id[key],key)}
});
