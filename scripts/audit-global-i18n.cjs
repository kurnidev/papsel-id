const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const roots=['components/public','components/dashboard','components/shared'];
const files=roots.flatMap(dir=>fs.readdirSync(dir).filter(f=>f.endsWith('.tsx')).map(f=>path.join(dir,f)));files.push('app/not-found.tsx');
const dictionaries=Object.fromEntries(['id','en','zh'].map(locale=>[locale,Object.assign({},...['public','dashboard','land','land-public','workflows','errors','common'].map(section=>JSON.parse(fs.readFileSync(`lib/locales/${locale}/${section}.json`,'utf8'))))]));
const issues=[],calls=[];
for(const file of files){const source=fs.readFileSync(file,'utf8'),tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const add=(node,type,text)=>{if(!/[a-zA-Z]{3}/.test(text))return;issues.push({file,line:tree.getLineAndCharacterOfPosition(node.getStart(tree)).line+1,type,text})};
 const visit=node=>{
  if(ts.isJsxText(node)){const text=node.text.replace(/\s+/g,' ').trim();if(text)add(node,'jsx-text',text)}
  if(ts.isJsxAttribute(node)&&['placeholder','title','aria-label','alt'].includes(node.name.getText(tree))&&node.initializer&&ts.isStringLiteral(node.initializer))add(node,'jsx-attribute',node.initializer.text);
  if(ts.isCallExpression(node)&&ts.isIdentifier(node.expression)&&['t','tr','translate'].includes(node.expression.text)&&node.arguments[0]&&ts.isStringLiteral(node.arguments[0])){const key=node.arguments[0].text;calls.push({file,key});for(const [locale,label]of [['en','English'],['zh','Chinese']])if(!Object.hasOwn(dictionaries[locale],key))add(node,'missing-'+label,key)}
  ts.forEachChild(node,visit);
 };visit(tree);
 for(const d of tree.parseDiagnostics)issues.push({file,type:'syntax',message:ts.flattenDiagnosticMessageText(d.messageText,' ')});
}
const report={files:files.length,calls:calls.length,issues};const output=process.env.I18N_AUDIT_OUTPUT;if(output)fs.writeFileSync(output,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
