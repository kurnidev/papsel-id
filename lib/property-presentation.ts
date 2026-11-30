import {formatCurrency,formatNumber,getLanguage,type Language} from './i18n';
export type PricedProperty={price:number;transactionType?:string;priceUnit?:string;rentalPeriod?:string|null};
export function formatPropertyPrice(property:PricedProperty,language:Language=getLanguage()){
 const unit=property.priceUnit==='m2'?' /m²':property.priceUnit==='hectare'?' /ha':'';
 const periods:Record<string,[string,string,string]>={month:['bulan','month','月'],year:['tahun','year','年'],season:['musim tanam','growing season','种植季']};
 const period=property.transactionType==='rent'?` /${(periods[property.rentalPeriod||'']||['periode belum ditentukan','period unspecified','租期未指定'])[language==='en'?1:language==='zh'?2:0]}`:'';
 return `${formatCurrency(property.price,language)}${unit}${period}`;
}
export function formatLandArea(area:number,language:Language=getLanguage()){
 return `${formatNumber(area,language,{maximumFractionDigits:4})} m² · ${formatNumber(area/10000,language,{maximumFractionDigits:8})} ha`;
}
