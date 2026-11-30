import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CmsHero,CmsBanners,cmsHref,cmsImage,homepageContent} from '../components/public/Cms';

const hero=(homepage:unknown)=>renderToStaticMarkup(createElement(CmsHero,{settings:{homepage:JSON.stringify(homepage)}}));
const banners=(value:unknown)=>renderToStaticMarkup(createElement(CmsBanners,{settings:{banners:JSON.stringify(value)}}));
test('CMS hero preserves required defaults and legal statements for missing or malformed content',()=>{
 for(const settings of [undefined,{}, {homepage:'{'},{homepage:'null'},{homepage:'[]'}, {homepage:'true'}]){
  const html=renderToStaticMarkup(createElement(CmsHero,{settings}));
  assert.match(html,/Temukan Properti Terbaik/);assert.match(html,/Papua Selatan\./);
  assert.match(html,/Periksa sebelum bertransaksi/);assert.match(html,/bukan pemilik properti/);assert.match(html,/bukan jaminan legalitas/);
 }
 for(const value of [null,[],{heroTitle:[],heroSubtitle:{},heroImage:'javascript:alert(1)'}])assert.equal(homepageContent({homepage:JSON.stringify(value)}).heroImage,'/images/hero-papua-sunset.png');
 assert.match(hero({}),/class="hero-photo" src="\/images\/hero-papua-sunset.png"/);
 assert.equal(homepageContent({homepage:JSON.stringify({heroImage:'/images/property-2.jpg'})}).heroImage,'/images/property-2.jpg','explicit CMS selections remain supported');
});
test('CMS content is rendered as escaped text and cannot override legal statements or create executable attributes',()=>{
 const attack='<img src=x onerror=alert(1)><script>alert(2)</script>';
 const html=hero({heroTitle:attack,heroSubtitle:attack,heroImage:'data:image/svg+xml,<svg onload=alert(1)>',ctaHref:'javascript:alert(1)',ctaLabel:'<b>Go</b>',heroNote:'No legal',dangerouslySetInnerHTML:{__html:attack}});
 assert.match(html,/&lt;img/);assert.match(html,/&lt;script&gt;/);assert.match(html,/href="\/properti"/);
 assert.doesNotMatch(html,/<script|<img src=x|href="javascript:|src="data:|No legal/);
 assert.match(html,/Periksa sebelum bertransaksi/);assert.match(html,/bukan jaminan legalitas/);
 const banner=banners([{title:attack,description:attack,href:'javascript:alert(1)',image:'https://evil.test/track.svg',style:'background:url(javascript:alert(1))'}]);
 assert.match(banner,/&lt;script&gt;/);assert.doesNotMatch(banner,/<script|<a |<img |style=/);
});
test('CMS URL allowlist rejects script, external, private, encoded-path and SVG destinations',()=>{
 for(const url of ['javascript:alert(1)',' JAVASCRIPT:alert(1)','data:text/html,x','https://evil.test','//evil.test','/\\evil.test','/api/action','/api/document/private','/admin','/dashboard','/%2f%2fevil.test','/properti\n'])assert.equal(cmsHref(url),undefined,url);
 for(const url of ['/','/cara-kerja','/properti?category=Tanah','/properti/tanah-merauke','/dashboard/pasang-iklan'])assert.equal(cmsHref(url),url);
 for(const url of ['javascript:1','//evil.test/photo.jpg','https://evil.test/photo.jpg','/images/x.svg','/images/../private.png','/api/document/x','/uploads/x.jpg?x=1'])assert.equal(cmsImage(url),undefined,url);
 assert.equal(cmsImage('/uploads/photo-123.webp'),'/uploads/photo-123.webp');
});
test('CMS banners ignore malformed, disabled and unknown data and bound the number rendered',()=>{
 for(const value of [null,{},'',true,[null,1,[],{title:{}},{title:'Disabled',enabled:false}]])assert.equal(banners(value),'');
 assert.equal((banners(Array.from({length:20},(_,i)=>({title:`Banner ${i}`}))).match(/<article/g)||[]).length,12);
 const html=banners([{title:'Panduan',href:'/faq',label:'Bantuan',image:'/images/property-1.jpg',alt:'Ilustrasi'}]);
 assert.match(html,/href="\/faq"/);assert.match(html,/src="\/images\/property-1.jpg"/);
 assert.match(hero({heroTitle:'Judul CMS',heroSubtitle:'Teks CMS',heroImage:'/images/property-2.jpg',ctaHref:'/peta',ctaLabel:'Peta publik'}),/href="\/peta"/);
});
