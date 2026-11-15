import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';

test('public and dashboard interfaces use centralized translation without rewriting user DOM',()=>{
  const files=['app/not-found.tsx','components/shared/Api.tsx',...['components/public','components/dashboard'].flatMap(dir=>readdirSync(dir).filter(name=>/\.(tsx?|mjs)$/.test(name)&&!name.includes('.test.')&&!name.includes('.spec.')).map(name=>`${dir}/${name}`))];
  for(const file of files){
    const source=readFileSync(file,'utf8');
    assert.doesNotMatch(source,/createTreeWalker|MutationObserver|\.innerHTML\s*=/,file);
    const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
    const visit=(node:ts.Node)=>{
      if(ts.isCallExpression(node)&&ts.isIdentifier(node.expression)&&node.expression.text==='eval')assert.fail(`${file}: dynamic evaluation is not translation`);
      ts.forEachChild(node,visit);
    };
    visit(tree);
  }
});