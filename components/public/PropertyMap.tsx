'use client';
import {useEffect,useRef,useState} from 'react';
import {useI18n} from '@/components/shared/Preferences';
import type {Property} from '@/lib/types';
import {validCoordinates} from './discovery.mjs';
import {formatPropertyPrice} from '@/lib/property-presentation';
import {publicBoundary} from './map-model';
export default function PropertyMap({properties}:{properties:Property[]}){
 const {t,language,formatCurrency}=useI18n();
 const ref=useRef<HTMLDivElement>(null),mapRef=useRef<import('leaflet').Map|null>(null);
 const layers=useRef<import('leaflet').LayerGroup|null>(null);
 const [ready,setReady]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let disposed=false;async function mount(){try{
  const L=await import('leaflet');if(disposed||!ref.current)return;
  const map=L.map(ref.current,{scrollWheelZoom:false}).setView([-7.5,139.7],6);mapRef.current=map;
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:19}).addTo(map);
  layers.current=L.layerGroup().addTo(map);setReady(true);
 }catch{if(!disposed)setError('Peta tidak dapat dimuat. Anda tetap dapat membuka daftar properti.');}}
 void mount();return()=>{disposed=true;mapRef.current?.remove();mapRef.current=null;layers.current=null;};},[]);
 // Rebuild only marker labels/popups on a language change, not the map or surrounding forms.
 useEffect(()=>{let disposed=false;async function markers(){if(!ready)return;const L=await import('leaflet');if(disposed||!layers.current)return;
  layers.current.clearLayers();for(const p of properties.filter(validCoordinates)){
   const label=document.createElement('span');label.textContent=formatPropertyPrice(p,language);
   const icon=L.divIcon({className:'property-map-marker',html:label,iconSize:[130,34],iconAnchor:[65,34]});
   const marker=L.marker([p.latitude!,p.longitude!],{icon}).addTo(layers.current);
   const popup=document.createElement('div'),title=document.createElement('strong'),link=document.createElement('a');
   title.textContent=(p.locationPrecision==='approximate'?t('landPublic.approximate')+' — ':p.demo?t('DEMO · Lokasi perkiraan — '):'')+p.title;
   link.href='/properti/'+encodeURIComponent(p.slug);link.textContent=t('Lihat detail properti →');
   popup.append(title,document.createElement('br'),link);marker.bindPopup(popup);
   const boundary=publicBoundary(p);if(boundary.length)L.polygon(boundary,{color:'#647c59',weight:2,fillOpacity:0.12}).bindTooltip(t('landPublic.boundaryHint')).addTo(layers.current);
  }
 }void markers();return()=>{disposed=true;};},[ready,properties,language,t,formatCurrency]);
 useEffect(()=>{let disposed=false;async function bounds(){const valid=properties.filter(validCoordinates);if(!ready||!valid.length)return;const L=await import('leaflet');if(!disposed)mapRef.current?.fitBounds(L.latLngBounds(valid.map(p=>[p.latitude!,p.longitude!])),{padding:[60,60],maxZoom:14});}void bounds();return()=>{disposed=true;};},[ready,properties]);
 return <div className="map-wrap">{error&&<p role="alert">{t(error)}</p>}<div ref={ref} className="property-map" aria-label={t('Peta lokasi properti')}/>{properties.some(p=>p.locationPrecision==='approximate')&&<p className="muted">{t('landPublic.approximate')}</p>}{properties.some(p=>publicBoundary(p).length>0)&&<p className="muted">{t('landPublic.boundaryHint')}</p>}{!properties.some(validCoordinates)&&<p className="map-empty">{t('Belum ada koordinat lokasi untuk hasil ini.')}</p>}</div>;
}