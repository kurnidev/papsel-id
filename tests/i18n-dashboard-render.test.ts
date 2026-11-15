import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import en from '../lib/locales/en/dashboard.json';
import id from '../lib/locales/id/dashboard.json';

test('dashboard and admin client components subscribe to language without remount keys',()=>{
 for(const file of ['Shell','Dashboard','Account','Admin','ListingForm','ui']){
  const source=fs.readFileSync(`components/dashboard/${file}.tsx`,'utf8');
  assert.match(source,/useI18n\(/,`${file} must subscribe to preferences`);
  assert.doesNotMatch(source,/key=\{(?:language|locale)\}/);
  const tree=ts.createSourceFile(file+'.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  assert.equal(ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX},reportDiagnostics:true}).diagnostics?.length,0,file+' must remain valid TSX');
 }
 const resource=fs.readFileSync('components/dashboard/ui.tsx','utf8');
 assert.match(resource,/\[url,version,language\]/,'localized resources refetch on language changes, retaining current data/forms');
 assert.doesNotMatch(resource,/setData\(null\)/,'language changes retain mounted forms');
 const account=fs.readFileSync('components/dashboard/Account.tsx','utf8');
 assert.match(account,/<AppearanceSettings\s*\/>/);
 assert.doesNotMatch(account,/PAPSEL.ID menggunakan Bahasa Indonesia dan tampilan Terang/);
});
test('all literal t/tr calls have explicit English translations',()=>{
 const dictionaries=Object.assign({},...['common','dashboard','public','errors'].map(ns=>JSON.parse(fs.readFileSync(`lib/locales/en/${ns}.json`,'utf8'))));
 const missing:string[]=[];
 for(const file of ['Shell','ui','Dashboard','Account','ListingForm','Admin']){
  const tree=ts.createSourceFile(file+'.tsx',fs.readFileSync(`components/dashboard/${file}.tsx`,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  function visit(n:ts.Node){if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression)&&['t','tr'].includes(n.expression.text)&&n.arguments[0]&&ts.isStringLiteral(n.arguments[0])&&!Object.hasOwn(dictionaries,n.arguments[0].text))missing.push(file+': '+n.arguments[0].text);ts.forEachChild(n,visit)}visit(tree);
 }
 assert.deepEqual(missing,[]);
});
test('visible literal messages are translated and option values remain schema identifiers',()=>{
 for(const file of ['Shell','ui','Dashboard','Account','ListingForm','Admin']){
  const source=fs.readFileSync(`components/dashboard/${file}.tsx`,'utf8');
  const tree=ts.createSourceFile(file+'.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  const issues:string[]=[];
  function visit(n:ts.Node){
   if(ts.isJsxExpression(n)&&n.expression&&ts.isStringLiteral(n.expression)&&/[a-zA-Z]{3}/.test(n.expression.text))issues.push(n.expression.text);
   if(ts.isJsxElement(n)&&n.openingElement.tagName.getText(tree)==='option'&&n.children.some(c=>c.getText(tree).includes('tr(c)'))){assert.ok(n.openingElement.attributes.properties.some(p=>ts.isJsxAttribute(p)&&p.name.getText(tree)==='value'),file+' translated category needs explicit value');}
   ts.forEachChild(n,visit);
  }visit(tree);assert.deepEqual(issues,[],file+' has untranslated interface text');
 }
});
test('dashboard dictionaries cover labels, statuses, validation and moderation messages',()=>{
 for(const [key,expected] of Object.entries({'MENU UTAMA':'MAIN MENU','Draf':'Draft','Menunggu review':'Awaiting review','Simpan Keputusan':'Save Decision','Tampilan & Bahasa':'Appearance & Language','Unggah dokumen identitas PDF untuk ditinjau.':'Upload a PDF identity document for review.'})){
  assert.equal((en as Record<string,string>)[key],expected);
  assert.equal((id as Record<string,string>)[key],key);
 }
 assert.deepEqual(Object.keys(en).sort(),Object.keys(id).sort());
});
