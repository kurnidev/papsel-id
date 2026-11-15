import {createDatabase} from '../lib/db';
async function main(){const db=await createDatabase();try{console.log('Migrations applied:',(await db.query('SELECT name FROM schema_migrations ORDER BY name')).rows)}finally{await db.close()}}
main().catch(e=>{console.error(e.message);process.exitCode=1});
