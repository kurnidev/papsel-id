export type ComparisonId={id:string;slug:string};
export const comparisonKey='papsel.property.comparison.v1';
export function readComparison(raw:string|null):ComparisonId[]{
 try{const values:unknown=JSON.parse(raw||'[]');if(!Array.isArray(values))return [];const result:ComparisonId[]=[];for(const p of values){if(p&&typeof p.id==='string'&&p.id.length>0&&p.id.length<=200&&typeof p.slug==='string'&&p.slug.length>0&&p.slug.length<=300&&!result.some(v=>v.id===p.id))result.push({id:p.id,slug:p.slug});if(result.length===3)break;}return result;}catch{return [];}
}
export function toggleComparison(current:ComparisonId[],property:ComparisonId):ComparisonId[]{
 if(current.some(p=>p.id===property.id))return current.filter(p=>p.id!==property.id);
 return readComparison(JSON.stringify([...current,{id:property.id,slug:property.slug}]));
}
