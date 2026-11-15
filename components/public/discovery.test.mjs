import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSearch, validCoordinates, safeReturnPath, currency} from './discovery.mjs';
test('search preserves supported real API filters and resets pagination',()=>{
 const p=buildSearch({q:'tanah Merauke',category:'Tanah',minPrice:'100000',regency:'merauke',page:'3',unknown:'no'});
 assert.equal(p.get('q'),'tanah Merauke'); assert.equal(p.get('minPrice'),'100000'); assert.equal(p.get('page'),'1'); assert.equal(p.has('unknown'),false);
});
test('map excludes absent, invalid and out-of-range coordinates but accepts zero',()=>{assert.equal(validCoordinates({latitude:null,longitude:null}),false);assert.equal(validCoordinates({latitude:0,longitude:0}),true);assert.equal(validCoordinates({latitude:99,longitude:140}),false);});
test('authentication redirects only to same-origin paths',()=>{assert.equal(safeReturnPath('//evil.test'),'/dashboard');assert.equal(safeReturnPath('https://evil.test'),'/dashboard');assert.equal(safeReturnPath('/dashboard/favorit'),'/dashboard/favorit');assert.equal(safeReturnPath('/\\evil.test'),'/dashboard');});
test('IDR formatting uses real amount without fabricated pricing',()=>{assert.match(currency(125000000),/125\.000\.000/);});
