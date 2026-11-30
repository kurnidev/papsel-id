import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';

const credentials={name:'Preferensi pengguna',email:'preferences@example.test',password:'LongPassword!123',acceptTerms:true};
test('validated global preference updates merge atomically and preserve legacy and unrelated account data',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
  const registration=await app.action('register',credentials,{});const c={token:registration.sessionToken};
  assert.deepEqual(registration.user.preferences,{language:'id',theme:'light'});
  const legacy={language:'en',theme:'system',notifications:true,custom:{retained:true}};
  await db.query('UPDATE user_profiles SET preferences=$2 WHERE user_id=$1',[registration.user.id,JSON.stringify(legacy)]);
  const updated=await app.action('updatePreferences',{preferences:{notifications:false,groups:['pribadi']},role:'super_admin',userId:'other'},c);
  const stored=async()=>(await db.query('SELECT preferences FROM user_profiles WHERE user_id=$1',[registration.user.id])).rows[0].preferences;
  assert.deepEqual(await stored(),{...legacy,notifications:false,groups:['pribadi']});
  const user=await app.user(c.token);
  assert.deepEqual(user.preferences,{...legacy,notifications:false,groups:['pribadi']});
  assert.deepEqual(updated.preferences,user.preferences);
  assert.equal(user.role,'user');
  for(const field of ['password_hash','token_hash','sessionToken','suspended'])assert.equal(field in user,false);
  for(const preferences of [{language:'xx'},{language:'EN'},{theme:'auto'},{theme:null},{language:12},{language:['en']},{theme:['dark']},{bad:{nested:true}},{tooLong:'x'.repeat(501)},JSON.parse('{"__proto__":"polluted"}'),{constructor:'polluted'},{prototype:'polluted'}]){
   await assert.rejects(()=>app.action('updatePreferences',{preferences},c));
   assert.deepEqual((await app.user(c.token)).preferences,user.preferences);assert.deepEqual(await stored(),{...legacy,notifications:false,groups:['pribadi']});
  }
  const dashboard=await app.dashboard(c);assert.deepEqual(dashboard.profile.preferences,user.preferences);assert.deepEqual(dashboard.user.preferences,user.preferences);
  await app.action('logout',{},c);
  const login=await app.action('login',credentials,{});assert.deepEqual(login.user.preferences,user.preferences);
  c.token=login.sessionToken;
  for(const language of ['id','en','zh'])for(const theme of ['light','dark','system']){
   const result=await app.action('updatePreferences',{preferences:{language,theme}},{token:login.sessionToken});
   assert.deepEqual(result.preferences,{...user.preferences,language,theme});
   assert.deepEqual(await stored(),{...user.preferences,language,theme});
  }
  const other=await app.action('register',{...credentials,email:'other-preferences@example.test'},{});
  assert.deepEqual((await app.user(other.sessionToken)).preferences,{language:'id',theme:'light'});
  const before=await stored();
  await Promise.all([app.action('updatePreferences',{preferences:{notifications:true}},c),app.action('updatePreferences',{preferences:{groups:['concurrent']}},c)]);
  assert.deepEqual(await stored(),{...before,notifications:true,groups:['concurrent']});
  const tooLarge=Object.fromEntries(Array.from({length:22},(_,i)=>['large'+i,'x'.repeat(490)]));
  await assert.rejects(()=>app.action('updatePreferences',{preferences:tooLarge},c),/Preferensi terlalu besar/);
  assert.deepEqual(await stored(),{...before,notifications:true,groups:['concurrent']});
  const firstHalf=Object.fromEntries(Array.from({length:11},(_,i)=>['halfA'+i,'x'.repeat(490)]));
  await app.action('updatePreferences',{preferences:firstHalf},c);
  const secondHalf=Object.fromEntries(Array.from({length:11},(_,i)=>['halfB'+i,'x'.repeat(490)]));
  await assert.rejects(()=>app.action('updatePreferences',{preferences:secondHalf},c),/Preferensi terlalu besar/);
  assert.deepEqual(await stored(),{...before,notifications:true,groups:['concurrent'],...firstHalf});
  await assert.rejects(()=>app.action('updatePreferences',{preferences:{notifications:false}},{}),/Silakan masuk/);
 }finally{await db.close()}
});
