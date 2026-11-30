import {ApiError,hash,type Context} from './backend';
import type {Database} from './db';

// User-before-session order matches credential revocation. Keep both locks
// through the protected mutation and its audit/notification commit.
export async function requireTransactionActor(tx:Database,c:Context,actorId:string,roles?:readonly string[],checkedPasswordHash?:string){
 const user=(await tx.query('SELECT id,role,suspended,password_hash FROM users WHERE id=$1 FOR UPDATE',[actorId])).rows[0];
 // Keep stale-credential errors unchanged; bcrypt remains outside the lock.
 if(checkedPasswordHash!==undefined&&(!user||user.suspended||user.password_hash!==checkedPasswordHash))throw new ApiError('Kata sandi saat ini tidak sesuai');
 const session=c.token&&(await tx.query('SELECT id FROM sessions WHERE token_hash=$1 AND user_id=$2 AND expires_at>clock_timestamp() FOR UPDATE',[hash(c.token),actorId])).rows[0];
 if(!user||user.suspended||!session)throw new ApiError('Silakan masuk terlebih dahulu',401);
 if(roles&&!roles.includes(user.role))throw new ApiError('Akses ditolak',403);
 return user;
}
