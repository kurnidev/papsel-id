import {createDatabase} from '../lib/db';
import {seedDemo} from '../lib/operations';
async function main(){if(!process.argv.includes('--demo'))throw new Error('Use --demo explicitly to create illustrative properties');const db=await createDatabase();try{console.log(await seedDemo(db))}finally{await db.close()}}
main().catch(e=>{console.error(e.message);process.exitCode=1});
