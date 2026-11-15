export function buildSearch(values:Record<string,any>, preservePage?:boolean):URLSearchParams;
export function validCoordinates(p:{latitude:number|null;longitude:number|null}):boolean;
export function safeReturnPath(path:string|null|undefined):string;
export function currency(amount:number):string;
