'use client';
import {useI18n} from '@/components/shared/Preferences';
import Link from 'next/link';
export default function NotFound(){const {t,language,formatNumber,formatCurrency,formatDate}=useI18n();return <main id="main-content" className="container empty-state"><span className="eyebrow">{t("HALAMAN TIDAK DITEMUKAN")}</span><h1>{t("Ruang yang Anda cari belum tersedia.")}</h1><p>{t("Tautan mungkin berubah atau properti tidak lagi dipublikasikan.")}</p><Link className="button" href="/properti">{t("Jelajahi Properti")}</Link></main>;}
