import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listingEditState,ListingModerationNotice} from '../components/dashboard/ListingForm';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {listingPayload} from '../components/dashboard/model';

test('edit form displays a safely escaped moderation reason without a blank notice',()=>{
 const html=renderToStaticMarkup(createElement(ListingModerationNotice,{reason:'Perjelas <sertifikat>.'}));
 assert.match(html,/Catatan moderasi/);
 assert.match(html,/Perjelas &lt;sertifikat&gt;\./);
 assert.equal(renderToStaticMarkup(createElement(ListingModerationNotice,{reason:''})), '');
});

test('edit initialization retains every authorized document ID with its available metadata',()=>{
 const state=listingEditState({id:'listing',documentIds:['one','two'],documents:[{id:'one',name:'sertifikat.pdf'}],moderationReason:'Perjelas sertifikat.'});
 assert.deepEqual(state.documents,[{id:'one',name:'sertifikat.pdf'},{id:'two'}]);
 assert.equal(state.moderationReason,'Perjelas sertifikat.');
 assert.deepEqual(listingPayload(state,false).documentIds,['one','two']);
 assert.deepEqual(listingPayload({...state,documents:state.documents.filter((d:{id:string})=>d.id!=='one')},false).documentIds,['two']);
 assert.deepEqual(listingEditState({documents:[{id:'legacy',name:'dokumen.pdf'}]}).documents,[{id:'legacy',name:'dokumen.pdf'}]);
 assert.deepEqual(listingEditState({documentIds:[],documents:[{id:'stale'}]}).documents,[]);
});
