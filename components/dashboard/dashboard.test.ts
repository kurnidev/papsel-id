import test from 'node:test';
import assert from 'node:assert/strict';
import { validateListingStep, listingPayload, filterListings, moveUpload, canAdminSection } from './model';

test('listing steps require identity, hierarchical location and valid positive areas', () => {
  assert.match(validateListingStep(0, {}), /judul/i);
  assert.match(validateListingStep(0, { title:'Tanah Merauke',category:'Tanah' }), /lokasi/i);
  assert.equal(validateListingStep(0, { title:'Tanah Merauke',category:'Tanah',locationId:'village',address:'Jalan utama' }), '');
  assert.match(validateListingStep(1, {landArea:0}), /luas/i);
  assert.match(validateListingStep(0, {title:'X',category:'Tanah',locationId:'v',address:'Jalan utama'}), /8/);
  assert.match(validateListingStep(1, {landArea:100,category:'Tanah'}), /sertifikat/i);
  assert.match(validateListingStep(2, {price:100,description:'pendek'}), /20/);
});
test('submission requires photo and consent and excludes UI-only upload metadata', () => {
  assert.match(validateListingStep(3, {images:[]}), /foto/i);
  assert.match(validateListingStep(4, {}), /persetujuan/i);
  const payload=listingPayload({price:'125000000',landArea:'150',images:[{id:'img-1',url:'/image'}],documents:[{id:'doc-1',name:'Akta.pdf'}],acceptDisclaimer:true},true);
  assert.deepEqual(payload.imageIds,['img-1']);assert.deepEqual(payload.documentIds,['doc-1']);assert.equal(payload.price,125000000);assert.equal(payload.submit,true);
  assert.equal('images' in payload,false);assert.equal('documents' in payload,false);
});
test('review filters include approved but never treat approved as published',()=>{
 const rows=[{title:'A',status:'approved'},{title:'B',status:'published'},{title:'C',status:'pending_review'}];
 assert.equal(filterListings(rows,'review','').length,2);assert.equal(filterListings(rows,'published','').length,1);
});
test('upload ordering preserves original and moderator cannot change settings',()=>{
 const images=['one','two','three'];assert.deepEqual(moveUpload(images,2,0),['three','one','two']);assert.deepEqual(images,['one','two','three']);assert.equal(canAdminSection('moderator','settings'),false);assert.equal(canAdminSection('moderator','listings'),true);assert.equal(canAdminSection('user','overview'),false);
});
