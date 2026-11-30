export type Role = 'super_admin'|'admin'|'moderator'|'user'|'advertiser'|'agent';
export interface UserPreferences {language:'id'|'en'|'zh';theme:'light'|'dark'|'system';[key:string]:unknown}
export interface User {preferences?:UserPreferences;id:string;name:string;email:string;role:Role;avatarUrl?:string|null;phone?:string;verified:boolean;[key:string]:any}
export interface Location {id:string;name:string;type:'regency'|'district'|'village';parentId:string|null}
export interface PropertyImage {id:string;url:string;alt:string}
export type TransactionType='sale'|'rent';
export type PriceUnit='total'|'m2'|'hectare';
export type RentalPeriod='month'|'year'|'season';
export interface LandDetails {
 frontage?:number;slope?:number;fillCondition?:string;floodHistory?:string;vehicleAccess?:string;irrigationType?:string;waterSource?:string;waterSeasonality?:string;machineryAccess?:string;growingSeasons?:string|number;plantAge?:number;plantedArea?:number;productiveCondition?:string;transportAccess?:string;advertiserRelationship?:'owner'|'authorized';occupancyStatus?:string;disputeDisclosure?:string;rightsExpiry?:string;zoning?:string;customaryRights?:string;boundaryNotes?:string;accessDirections?:string;surveyMeetingPoint?:string;
 [key:string]:string|number|boolean|null|undefined;
}
export interface ExpiryReminder {propertyId:string;title:string;expiresAt:string;expired:boolean}
export interface Property {transactionType?:TransactionType;priceUnit?:PriceUnit;rentalPeriod?:RentalPeriod|null;minimumRentalMonths?:number|null;deposit?:number|null;availableFrom?:string|null;availableUntil?:string|null;expiresAt?:string|null;availabilityConfirmedAt?:string|null;locationPrecision?:'exact'|'approximate';boundary?:[number,number][];boundaryDisclaimer?:'illustrative_not_legal_survey';id:string;slug:string;title:string;category:string;price:number;negotiable:boolean;landArea:number;buildingArea:number|null;locationId:string;regency:string;district:string;village:string;address:string;description:string;certificate:string;roadAccess:string;facilities:string[];details:Record<string,any>;latitude:number|null;longitude:number|null;status:string;featured:boolean;demo:boolean;images:PropertyImage[];advertiser:{id:string;name:string;verified:boolean};views:number;favorites:number;inquiryCount?:number;createdAt:string;publishedAt:string|null;[key:string]:any}
export interface Inquiry {id:string;propertyId:string;propertyTitle:string;name:string;email:string;phone:string;message:string;status:string;createdAt:string;notes?:string;assignedTo?:string;[key:string]:any}
export interface Notification {id:string;title:string;message:string;titleKey?:string;messageKey?:string;messageVars?:Record<string,string|number>;messageVarKeys?:Record<string,string>;read?:boolean;readAt?:string|null;createdAt:string;[key:string]:any}
export interface Agent {id:string;name:string;status:string;phone?:string;email?:string;locationId?:string;createdAt:string;[key:string]:any}
export interface Bootstrap {user:User|null;categories:string[];locations:Location[];settings:Record<string,string>}
export interface PropertyList {items:Property[];total:number;page:number;pages:number}
export interface DashboardData {user:User;properties:Property[];favorites:Property[];inquiries:Inquiry[];notifications:Notification[];stats:Record<string,number>;series:Record<string,any>[];agent:Agent|null;profile:Record<string,any>;tickets?:any[];sessions?:any[];packages?:any[];locations?:Location[];[key:string]:any}
export interface AdminData {user:User;users:any[];properties:Property[];inquiries:Inquiry[];agents:any[];locations:Location[];settings:Record<string,string>;logs:any[];stats:Record<string,number>;tickets?:any[];[key:string]:any}
export const LEGAL_DISCLAIMER = 'PAPSEL.ID merupakan platform digital yang menyediakan fasilitas publikasi dan informasi iklan properti. PAPSEL.ID bukan pemilik properti, bukan perantara jual beli, dan tidak terlibat langsung dalam transaksi antara pemasang iklan dan calon pembeli.\n\nSegala bentuk kesepakatan, pembayaran, pemeriksaan dokumen, dan transaksi merupakan tanggung jawab masing-masing pihak.';
