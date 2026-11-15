import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('root defaults to Indonesian and mounts one global preferences provider before children',()=>{
 const layout=fs.readFileSync('app/layout.tsx','utf8');
 assert.match(layout,/<html lang="id"/);
 assert.match(layout,/preferenceInitScript/);assert.match(layout,/<PreferencesProvider>/);assert.match(layout,/themes\.css/);
 const css=fs.readFileSync('app/globals.css','utf8');
 assert.match(css,/color-scheme:\s*light/);
});
test('translation namespaces are explicit paired locale files',()=>{
 for(const locale of ['id','en'])for(const section of ['common','public','dashboard','errors'])assert.equal(fs.existsSync(`lib/locales/${locale}/${section}.json`),true);
});
test('shared formatting stays Indonesian, Rupiah, and WIT',async()=>{
 const f=await import('../lib/format');
 assert.equal(f.formatNumber(12345),'12.345');
 assert.match(f.formatCurrency(12345),/Rp\s*12\.345/);
 assert.equal(f.formatDate('invalid'),'—');
 assert.match(f.formatDate('2026-11-15T16:00:00Z',{day:'numeric',month:'long',year:'numeric'}),/16 November 2026/);
});
