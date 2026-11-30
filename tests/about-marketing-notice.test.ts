import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Information} from '../components/public/Information';
import {Legal} from '../components/public/UI';
import {LEGAL_DISCLAIMER} from '../lib/types';
import {translate} from '../lib/i18n';

const paragraphs=[
 'PAPSEL.ID merupakan platform pemasaran properti yang membantu menghubungkan pemilik atau penjual dengan calon pembeli, serta dapat bertindak sebagai fasilitator atau perantara pemasaran berdasarkan kesepakatan kerja sama.',
 'PAPSEL.ID bukan pemilik properti. Informasi, kondisi, legalitas, status kepemilikan, dokumen, dan hak atas properti menjadi tanggung jawab pemilik atau penjual. Calon pembeli diharapkan melakukan pemeriksaan dan verifikasi secara mandiri sebelum melakukan transaksi.',
 'PAPSEL.ID dapat memperoleh komisi pemasaran berdasarkan kesepakatan dengan pihak penjual apabila transaksi berhasil. Segala kesepakatan jual beli, pembayaran, pengalihan hak, dan permasalahan terkait objek properti menjadi tanggung jawab para pihak yang terlibat sesuai ketentuan hukum yang berlaku.'
];

test('About important-information card uses the exact approved marketing notice without changing other notices',()=>{
 const html=renderToStaticMarkup(createElement(Information,{page:'tentang'}));
 const notice=html.match(/<div class="legal">[\s\S]*?<\/div><\/div>/)?.[0];
 assert.ok(notice);
 assert.ok(notice.includes('<strong>Informasi Penting</strong>'));
 assert.ok(notice.includes(paragraphs.join('\n\n')));
 assert.ok(!notice.includes('bukan perantara jual beli'));
 const defaultNotice=renderToStaticMarkup(createElement(Legal));
 assert.ok(defaultNotice.includes(LEGAL_DISCLAIMER));
});

test('About marketing notice has complete English and Simplified Chinese translations',()=>{
 const message=paragraphs.join('\n\n');
 assert.equal(translate(message,'id'),message);
 for(const language of ['en','zh'] as const){
  const translated=translate(message,language);
  assert.notEqual(translated,message);
  assert.equal(translated.split('\n\n').length,3);
  assert.notEqual(translate('Informasi Penting',language),'Informasi Penting');
 }
 assert.match(translate(message,'en'),/commission/);
 assert.match(translate(message,'zh'),/佣金/);
});
