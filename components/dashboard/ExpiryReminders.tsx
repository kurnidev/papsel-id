'use client';
import Link from 'next/link';
import {useI18n} from '@/components/shared/Preferences';

type ExpiryReminder={propertyId:string;title:string;expiresAt:string;expired:boolean};

export function ExpiryReminders({reminders}:{reminders?:ExpiryReminder[]|null}){
 const {t,formatDate}=useI18n();
 if(!reminders?.length)return null;
 return <section className="db-notice" aria-label={t('land.expiryReminders')}><div>
  <strong>{t('land.expiryReminders')}</strong>
  <ul>{reminders.map(reminder=><li key={reminder.propertyId}>
   {reminder.title} · {t(reminder.expired?'land.expired':'land.expiring7days')} · <time dateTime={reminder.expiresAt}>{formatDate(reminder.expiresAt,{day:'numeric',month:'short',year:'numeric'})}</time>
  </li>)}</ul>
  <Link className="db-text-link" href="/dashboard/iklan">{t('land.manageListings')}</Link>
 </div></section>;
}