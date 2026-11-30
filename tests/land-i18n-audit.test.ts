import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

test('translation audit loads extension namespaces used by public and workflow controls',()=>{
 const report=JSON.parse(execFileSync(process.execPath,['scripts/audit-global-i18n.cjs'],{encoding:'utf8'}));
 const missing=report.issues.filter((issue:any)=>issue.type==='missing-English');
 assert.deepEqual(missing,[]);
});
