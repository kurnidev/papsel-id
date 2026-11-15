import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend,accountPreferences} from '../lib/backend';

test('valid legacy preferences are honored without modifying stored user data; invalid display values safely default',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
  const registration=await app.action('register',{name:'Pengguna lama',email:'fixed-locale@example.test',password:'LongPassword!123',acceptTerms:true},{});
  const legacy={language:'en',theme:'dark',notifications:false,savedSearches:['Merauke'],custom:{retained:true}};
  await db.query('UPDATE user_profiles SET preferences=$2 WHERE user_id=$1',[registration.user.id,JSON.stringify(legacy)]);
  const expected={...legacy};
  assert.deepEqual(accountPreferences(legacy),expected);
  assert.deepEqual((await app.user(registration.sessionToken)).preferences,expected);
  const dashboard=await app.dashboard({token:registration.sessionToken});
  assert.deepEqual(dashboard.user.preferences,expected);assert.deepEqual(dashboard.profile.preferences,expected);
  assert.deepEqual((await db.query('SELECT preferences FROM user_profiles WHERE user_id=$1',[registration.user.id])).rows[0].preferences,legacy);
  for(const raw of [null,[],false,'en',{}])assert.deepEqual(accountPreferences(raw),{language:'id',theme:'light'});
  assert.deepEqual(accountPreferences({language:'en',theme:'system'}),{language:'en',theme:'system'});
  assert.deepEqual(accountPreferences({language:'EN',theme:'auto',custom:'retained'}),{language:'id',theme:'light',custom:'retained'});
 }finally{await db.close()}
});