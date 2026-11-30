import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';

test('central translations, formatting and themes have bounded configuration and safe fallbacks',async()=>{
 const core=await import('../lib/i18n');
 assert.deepEqual(core.normalisePreferences({language:'en',theme:'system'}),{language:'en',theme:'system'});
 assert.deepEqual(core.normalisePreferences({language:'xx',theme:'auto'}),{language:'id',theme:'light'});
 assert.equal(core.resolveTheme('system',true),'dark');assert.equal(core.resolveTheme('light',true),'light');
 assert.equal(core.translate('Simpan Perubahan','en'),'Save Changes');
 assert.equal(core.translate('Halo {name}','en',{name:'$& <img>'}),'Halo $& <img>');
 assert.equal(core.translate('Nama Properti Pribadi','en'),'Nama Properti Pribadi');
 for(const key of ['constructor','__proto__','toString'])assert.equal(core.translate(key,'en'),key);
 assert.match(core.formatCurrency(1500000,'en'),/1,500,000/);
 assert.match(core.formatDate('2026-01-01T16:00:00Z','en',{day:'numeric',month:'long',year:'numeric'}),/2 January 2026/);
});
test('first paint resolves saved system preferences and ignores invalid storage',async()=>{
 const {preferenceInitScript}=await import('../lib/i18n');
 const root={lang:'id',dataset:{} as Record<string,string>,style:{} as Record<string,string>};
 runInNewContext(preferenceInitScript,{document:{documentElement:root,cookie:''},localStorage:{getItem:(k:string)=>k==='papsel.visitor.preferences'?JSON.stringify({language:'en',theme:'system'}):null},window:{matchMedia:()=>({matches:true})}});
 assert.equal(root.lang,'en');assert.equal(root.dataset.theme,'dark');assert.equal(root.dataset.themePreference,'system');
});
test('first paint safely rejects malformed stored values and uses account display cookie',async()=>{
 const {preferenceInitScript}=await import('../lib/i18n');
 const render=(stored:string,cookie:string,dark:boolean)=>{const root={lang:'id',dataset:{} as Record<string,string>,style:{}};runInNewContext(preferenceInitScript,{document:{documentElement:root,cookie},localStorage:{getItem:()=>stored},window:{matchMedia:()=>({matches:dark})}});return root;};
 assert.equal(render('{bad','',true).dataset.theme,'light');
 assert.equal(render('null','',true).dataset.theme,'light');
 assert.equal(render(JSON.stringify({language:'en',theme:'dark'}),'papsel.display='+encodeURIComponent(JSON.stringify({language:'id',theme:'light'})),true).dataset.theme,'light');
 assert.equal(render(JSON.stringify({language:'<script>',theme:'<script>'}),'',true).lang,'id');
 const root={lang:'id',dataset:{} as Record<string,string>,style:{}};
 runInNewContext(preferenceInitScript,{document:{documentElement:root,cookie:'papsel.display='+encodeURIComponent(JSON.stringify({language:'en',theme:'dark'}))},localStorage:{getItem:()=>{throw Error('blocked')}},window:{matchMedia:()=>({matches:false})}});
 assert.equal(root.dataset.theme,'dark');assert.equal(root.lang,'en');
});
