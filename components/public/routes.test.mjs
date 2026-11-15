import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'../..');
test('every required public route has an implementation',()=>{for(const route of ['', 'properti','properti/[slug]','peta','tentang','cara-kerja','kontak','faq','syarat-ketentuan','kebijakan-privasi','disclaimer','masuk','daftar','lupa-password','reset-password','agen','agen/[id]'])assert.ok(existsSync(path.join(root,'app/(public)',route,'page.tsx')),`Missing public route /${route}`);});
test('root is Indonesian and public shell provides legal footer',()=>{assert.match(readFileSync(path.join(root,'app/layout.tsx'),'utf8'),/lang="id"/);assert.match(readFileSync(path.join(root,'components/public/UI.tsx'),'utf8'),/LEGAL_DISCLAIMER/);});
test('responsive style supports mobile and local branded font files',()=>{const css=readFileSync(path.join(root,'app/globals.css'),'utf8');assert.match(css,/@media/);assert.match(css,/inter-latin-variable\.woff2/);assert.match(css,/plus-jakarta-sans-latin-variable\.woff2/);});
