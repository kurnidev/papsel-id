import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';
import {translate} from '../lib/i18n';

const read=(path:string)=>readFileSync(path,'utf8');
const dictionary=(language:string)=>JSON.parse(read(`lib/locales/${language}/public.json`)) as Record<string,string>;
const runtimeDictionary=(language:string)=>Object.assign({},...['public','dashboard','land','land-public','workflows','errors','common'].map(namespace=>JSON.parse(read(`lib/locales/${language}/${namespace}.json`)))) as Record<string,string>;

test('public navigation has real English translations and a visitor preferences entry',()=>{
  assert.equal(translate('Cari Properti','en'),'Find Properties');
  assert.equal(translate('Gerbang Properti Papua Selatan','en'),'South Papua Property Gateway');
  const source=read('components/public/UI.tsx');
  assert.match(source, /<PreferenceMenu\s*\/>/);
  assert.match(source, /\{t\(label\)\}/);
});

test('auth routes provide the shared saved visitor preference menu',()=>{
  assert.match(read('components/public/Forms.tsx'), /<PreferenceMenu\s*\/>/);
});

test('public interfaces render translated literals, including auth, legal and map states',()=>{
  for(const file of [...readdirSync('components/public').filter(f=>f.endsWith('.tsx')&&f!=='PublicAccessibility.tsx').map(f=>`components/public/${f}`),'app/not-found.tsx']){
    const source=read(file);
    assert.match(source,/useI18n/ ,file);
    const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
    assert.deepEqual((ast as ts.SourceFile & {parseDiagnostics:readonly ts.Diagnostic[]}).parseDiagnostics,[],`${file} parses`);
    function visit(node:ts.Node){
      if(ts.isConditionalExpression(node)&&ts.isStringLiteral(node.whenTrue)&&/^[A-Z][a-z]+(?:[ …]|$)/.test(node.whenTrue.text)){
        assert.fail(`${file}: untranslated conditional label ${node.whenTrue.text}`);
      }
      if(ts.isJsxExpression(node)&&!ts.isJsxAttribute(node.parent)&&node.expression&&ts.isStringLiteral(node.expression)&&/[A-Za-z]{3}/.test(node.expression.text)){
        assert.fail(`${file}: untranslated visible literal ${node.expression.text}`);
      }
      if(ts.isCallExpression(node)&&node.expression.getText(ast)==='t'&&node.arguments[0]&&ts.isStringLiteral(node.arguments[0])){
        const key=node.arguments[0].text;
        assert.ok(Object.hasOwn(runtimeDictionary('en'),key),`${file}: missing English ${key}`);
        assert.ok(Object.hasOwn(runtimeDictionary('id'),key),`${file}: missing Indonesian ${key}`);
      }
      ts.forEachChild(node,visit);
    }
    visit(ast);
  }
});

test('public route suspense states use reactive translated loading copy',()=>{
  for(const route of ['masuk','daftar','lupa-password','reset-password','peta','properti']){
    const source=read(`app/(public)/${route}/page.tsx`);
    assert.match(source, /fallback=\{<PublicLoading/);
    assert.doesNotMatch(source, /<p>Memuat/);
  }
});

test('all static FAQ, legal, navigation, category and detail labels have dictionary entries',()=>{
  for(const file of ['Information','Detail','UI','Discovery','Forms']){
    const source=read(`components/public/${file}.tsx`);
    const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
    function visit(node:ts.Node){
      if(ts.isStringLiteral(node)&&/^[A-Z]/.test(node.text)&&!node.text.includes('/')&&
        (ts.isArrayLiteralExpression(node.parent)||(ts.isPropertyAssignment(node.parent)&&['titles','detailLabels','content'].some(name=>{
          let ancestor:ts.Node|undefined=node;while(ancestor){if(ts.isVariableDeclaration(ancestor)&&ancestor.name.getText(ast)===name)return true;ancestor=ancestor.parent;}return false;
        })))){
        for(const language of ['id','en'])assert.ok(Object.hasOwn(dictionary(language),node.text),`${file}: ${language} missing ${node.text}`);
      }
      ts.forEachChild(node,visit);
    }
    visit(ast);
  }
});

test('public dictionary translates enum labels and preserves interpolation data',()=>{
  for(const [key,value] of Object.entries(dictionary('id'))){if(key.startsWith('articles.'))assert.ok(value.trim()&&value!==key,`${key} has Indonesian UI copy`);else assert.equal(value,key)}
  assert.deepEqual(Object.keys(dictionary('id')).sort(),Object.keys(dictionary('en')).sort());
  assert.equal(translate('Listrik','en'),'Electricity');
  assert.equal(translate('Terjual','en'),'Sold');
  assert.match(read('components/public/Detail.tsx'),/p\.status==='sold'\?t\("Terjual"\)/);
  assert.equal(translate('Saya tertarik dengan {title}. Mohon informasi lebih lanjut.','en',{title:'Rumah {title} Jalan Merauke'}),'I am interested in Rumah {title} Jalan Merauke. Please provide further information.');
  const source=read('components/public/Detail.tsx');
  assert.match(source,/publicFacilities\.includes\(f\)\?t\(f\):f/);
});

test('platform labels translate at render while public user content remains untouched',()=>{
  const info=read('components/public/Information.tsx');
  assert.match(info,/t\(info.title\)/);
  assert.match(info,/t\(q\)/);
  assert.match(info,/t\(a\)/);
  assert.match(info,/data.settings.about\s*:\s*t\(info.intro\)/);
  const detail=read('components/public/Detail.tsx');
  for(const key of ['title','description','address'])assert.match(detail,new RegExp('\\{p\\.'+key+'\\}'));
  assert.doesNotMatch(detail,/t\(p\.roadAccess\)/);
  for(const file of ['UI','Detail','Information','Forms','Cms','PropertyMap']){
    assert.doesNotMatch(read(`components/public/${file}.tsx`),/\bt\((?:p\.(?:title|description|address)|(?:agent|a)\.name|(?:result|r)\.message|e\.message|text\(banner\.|home\.(?:heroTitle|heroSubtitle|ctaLabel))/);
  }
  const map=read('components/public/PropertyMap.tsx');
  assert.match(map,/language/);
  assert.doesNotMatch(map,/\[properties\]\)/);
  for(const file of ['UI','Detail','PropertyMap'])assert.doesNotMatch(read(`components/public/${file}.tsx`),/toLocale(?:Date)?String\('id-ID'\)|\bcurrency\(p.price\)/);
});