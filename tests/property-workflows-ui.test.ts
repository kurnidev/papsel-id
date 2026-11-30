import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import fs from 'node:fs';

async function component(){const mod=await import('../components/dashboard/PropertyWorkflows').catch(()=>null);assert.ok(mod?.PropertyWorkflows,'PropertyWorkflows must render usable account workflows');return mod!.PropertyWorkflows}
const data={savedSearches:[{id:'s1',name:'Merauke land',filters:{category:'Tanah'},emailStatus:'not_configured'}],searchMatches:[{id:'m1',searchId:'s1',searchName:'Merauke land',propertyId:'p1',propertyTitle:'Real public land',propertySlug:'real-land',createdAt:'2030-01-01T00:00:00Z'}],surveyRequests:[{id:'r1',propertyId:'p1',propertyTitle:'Real public land',status:'requested',scheduledAt:'2030-01-02T00:00:00Z',timeZone:'Asia/Jayapura',forwarded:false,name:'Buyer',email:'buyer@example.test',phone:'08123456789',message:'Survey request'}]};
test('account workflow panel renders real saved searches, in-app matches, survey time and explicit consent without staff controls',async()=>{
 const Component=await component();const html=renderToStaticMarkup(createElement(Component,{data,refresh:()=>{}}));
 for(const text of ['Merauke land','Real public land','/properti/real-land','Asia/Jayapura','not_configured','name="consent"','name="scheduledAt"','name="propertyId"','name="category"','name="priceUnit"'])assert.ok(html.includes(text),text);
 assert.ok(!html.includes('name="notes"'));assert.ok(!html.includes('name="forward"'));assert.match(html,/Email.*belum dikonfigurasi/);
});
test('staff survey panel exposes moderation and forwarding forms',async()=>{
 const Component=await component();const html=renderToStaticMarkup(createElement(Component,{data:{...data,surveyRequests:[{...data.surveyRequests[0],notes:'Internal only'}]},admin:true,refresh:()=>{}}));
 for(const text of ['name="notes"','name="forward"','value="confirmed"','value="cancelled"','Internal only','buyer@example.test'])assert.ok(html.includes(text),text);
});
test('workflow dictionaries have matching keys and English translations for every literal UI message',()=>{
 const id=JSON.parse(fs.readFileSync('lib/locales/id/workflows.json','utf8')),en=JSON.parse(fs.readFileSync('lib/locales/en/workflows.json','utf8'));
 assert.deepEqual(Object.keys(id).sort(),Object.keys(en).sort());
 const source=fs.readFileSync('components/dashboard/PropertyWorkflows.tsx','utf8');for(const m of source.matchAll(/\bt\('([^']+)'/g))assert.ok(en[m[1]],`Missing ${m[1]}`);
});
