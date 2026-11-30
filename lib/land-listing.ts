import {z} from 'zod';

const date=z.iso.date();
const text=z.string().trim().max(500);
const note=z.string().trim().max(1000);
const amount=z.coerce.number().finite().nonnegative().max(1e12);
// Keep existing form attributes, but reject arbitrary unbounded JSON keys.
export const landDetailsSchema=z.object({
 bedrooms:amount.optional(),bathrooms:amount.optional(),floors:amount.optional(),electricity:z.union([text,amount]).optional(),water:text.optional(),parking:z.union([text,amount]).optional(),
 plantationType:text.optional(),productivePlants:z.union([text,amount]).optional(),soilCondition:text.optional(),waterAvailability:text.optional(),suitability:text.optional(),length:amount.optional(),width:amount.optional(),condition:text.optional(),
 frontage:amount.optional(),slope:z.coerce.number().finite().min(0).max(90).optional(),fillCondition:text.optional(),floodHistory:text.optional(),vehicleAccess:text.optional(),
 irrigationType:text.optional(),waterSource:text.optional(),waterSeasonality:text.optional(),machineryAccess:text.optional(),growingSeasons:z.union([text,amount]).optional(),plantAge:amount.optional(),plantedArea:amount.optional(),productiveCondition:text.optional(),transportAccess:text.optional(),
 advertiserRelationship:z.enum(['owner','authorized']).optional(),occupancyStatus:text.optional(),disputeDisclosure:note.optional(),rightsExpiry:date.optional(),zoning:text.optional(),customaryRights:note.optional(),boundaryNotes:note.optional(),accessDirections:note.optional(),surveyMeetingPoint:note.optional(),
}).strict().default({});
export const landListingFields={
 transactionType:z.enum(['sale','rent']).default('sale'),priceUnit:z.enum(['total','m2','hectare']).default('total'),
 rentalPeriod:z.enum(['month','year','season']).nullable().default(null),minimumRentalMonths:z.coerce.number().finite().int().positive().max(1200).nullable().default(null),
 deposit:z.coerce.number().finite().nonnegative().max(1e15).nullable().default(null),availableFrom:date.nullable().default(null),availableUntil:date.nullable().default(null),
 locationPrecision:z.enum(['exact','approximate']).default('exact'),boundary:z.array(z.tuple([z.number().finite().min(-90).max(90),z.number().finite().min(-180).max(180)])).max(100).refine(v=>v.length===0||v.length>=3,'Batas harus kosong atau minimal tiga titik').default([]),
 details:landDetailsSchema,
};
export function validateLandListing(v:{transactionType:string;rentalPeriod:string|null;minimumRentalMonths:number|null;deposit:number|null;availableFrom:string|null;availableUntil:string|null;landArea:number;details:{plantedArea?:number}},ctx:z.RefinementCtx){
 const issue=(field:string,message:string)=>ctx.addIssue({code:'custom',path:[field],message});
 if(v.transactionType==='rent'&&!v.rentalPeriod)issue('rentalPeriod','Periode sewa wajib diisi');
 if(v.transactionType==='sale'&&v.rentalPeriod!==null)issue('rentalPeriod','Periode sewa hanya untuk iklan sewa');
 if(v.minimumRentalMonths!==null&&(v.transactionType!=='rent'||!['month','year'].includes(v.rentalPeriod||'')))issue('minimumRentalMonths','Durasi minimum hanya untuk sewa bulanan atau tahunan');
 if(v.transactionType==='sale'&&v.deposit!==null)issue('deposit','Deposit hanya untuk iklan sewa');
 if(v.availableFrom&&v.availableUntil&&v.availableUntil<v.availableFrom)issue('availableUntil','Tanggal akhir sebelum tanggal mulai');
 if(v.details.plantedArea!==undefined&&v.details.plantedArea>v.landArea)ctx.addIssue({code:'custom',path:['details','plantedArea'],message:'Luas tanam melebihi luas tanah'});
}
export type ListingScope={userId?:string;role?:string};
export const publicListingPredicate="p.deleted_at IS NULL AND p.status='published' AND (p.expires_at IS NULL OR p.expires_at>now()) AND (NOT u.suspended OR p.demo)";
export function landProjection(p:any,scope:ListingScope={}){
 const privateView=scope.userId===p.owner_id||['super_admin','admin','moderator'].includes(scope.role||'');
 const details={...p.details};if(!privateView)delete details.surveyMeetingPoint;
 const approximate=p.location_precision==='approximate'&&!privateView;
 const coordinate=(value:number|null)=>value==null?null:approximate?Number(Number(value).toFixed(2)):Number(value);
 return {transactionType:p.transaction_type||'sale',priceUnit:p.price_unit||'total',rentalPeriod:p.rental_period??null,minimumRentalMonths:p.minimum_rental_months??null,deposit:p.deposit==null?null:Number(p.deposit),availableFrom:dateOnly(p.available_from),availableUntil:dateOnly(p.available_until),expiresAt:p.expires_at?new Date(p.expires_at).toISOString():null,availabilityConfirmedAt:p.availability_confirmed_at?new Date(p.availability_confirmed_at).toISOString():null,locationPrecision:p.location_precision||'exact',boundary:approximate?[]:p.boundary||[],boundaryDisclaimer:'illustrative_not_legal_survey',details,latitude:coordinate(p.latitude),longitude:coordinate(p.longitude)};
}
function dateOnly(value:any){return value?new Date(value).toISOString().slice(0,10):null}
