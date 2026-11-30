export function publicBoundary(property:{[key:string]:unknown;locationPrecision?:string;boundary?:unknown}):[number,number][]{
 const value=property.boundary;if(property.locationPrecision==='approximate'||!Array.isArray(value)||value.length<3||value.length>100)return [];
 if(!value.every(point=>Array.isArray(point)&&point.length===2&&typeof point[0]==='number'&&Number.isFinite(point[0])&&Math.abs(point[0])<=90&&typeof point[1]==='number'&&Number.isFinite(point[1])&&Math.abs(point[1])<=180))return [];
 return value as [number,number][];
}
