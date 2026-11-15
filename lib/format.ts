/** Shared Indonesian display formatting. Business currency and timezone are fixed. */
export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat('id-ID', options).format(value);
}
export function formatCurrency(value: number): string {
  return formatNumber(value, { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
}
export function formatDate(value: string | number | Date, options?: Intl.DateTimeFormatOptions): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', { ...options, timeZone: 'Asia/Jayapura' }).format(date);
}
