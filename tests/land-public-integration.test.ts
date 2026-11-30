import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=(path:string)=>readFileSync(path,'utf8');
test('public discovery cards detail and map use shared unambiguous formatting and land workflow controls',()=>{
 for(const name of ['UI','Detail','PropertyMap'])assert.match(read(`components/public/${name}.tsx`),/formatPropertyPrice\(p,language\)/,name);
 for(const name of ['UI','Detail'])assert.match(read(`components/public/${name}.tsx`),/formatLandArea\(p.landArea,language\)/,name);
 const discovery=read('components/public/Discovery.tsx');assert.match(discovery,/<LandSearchFilters values=\{values\} set=\{set\}/);assert.match(discovery,/<SaveSearch query=\{query\} user=\{data\?\.user\}/);
 const detail=read('components/public/Detail.tsx');assert.match(detail,/<LandFacts property=\{p\}/);assert.match(detail,/<SurveyLink propertyId=\{p.id\}/);assert.match(detail,/<CompareButton property=\{p\}/);
 const shell=read('components/public/UI.tsx');assert.match(shell,/<ComparisonProvider>/);assert.match(shell,/<ComparisonNav\/>/);assert.match(shell,/<CompareButton property=\{p\}/);
 assert.ok(existsSync('app/(public)/bandingkan/page.tsx'));
});
test('structured offers omit rental or per-area listings rather than misrepresent a total sale price',()=>{
 assert.match(read('app/(public)/properti/[slug]/page.tsx'),/p.transactionType[^\n]*sale[^\n]*p.priceUnit[^\n]*total/);
});
