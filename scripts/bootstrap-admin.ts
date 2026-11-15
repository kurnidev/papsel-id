import {createDatabase} from '../lib/db';
import {bootstrapAdmin} from '../lib/operations';
async function main(){const db=await createDatabase();try{console.log('Super administrator created:',await bootstrapAdmin(db,process.env))}finally{await db.close()}}
main().catch(e=>{console.error(e.message);process.exitCode=1});
