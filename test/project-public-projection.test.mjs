import test from 'node:test';
import assert from 'node:assert/strict';
import {findSimilarProjects} from '../project-matching.mjs';

// Synthetic CMS-like records only: never use real client data in tests.
const safe = {
  cmsId:'synthetic-approved',
  name:'Patio catio with bridge',
  shortDescription:'A screened patio with a suspended bridge.',
  sourceUrl:'https://www.thecatiocompany.com/items/synthetic-approved',
  verified:true,
  testimonial:'PRIVATE TESTIMONIAL',
  testimonialApproved:false,
  photoGallery:['PRIVATE PHOTO'],
  originalUrl:'PRIVATE ORIGINAL URL',
  sourceCollection:'PRIVATE SOURCE COLLECTION',
  sourceItemId:'PRIVATE SOURCE ITEM ID',
  ownerEmail:'private@example.invalid',
  streetAddress:'PRIVATE STREET ADDRESS',
  crmContactId:'PRIVATE CRM ID'
};
test('project matches expose only explicitly projected public keys',()=>{
  const result=findSimilarProjects({cmsProjects:[safe]},{query:'patio bridge'});
  assert.equal(result.projects.length,1);
  assert.deepEqual(Object.keys(result.projects[0]).sort(),
    ['description','projectId','reasons','source','sourceUrl','title'].sort());
  const serialized=JSON.stringify(result);
  for(const marker of ['PRIVATE','private@example.invalid','testimonialApproved','crmContactId','photoGallery']){
    assert.equal(serialized.includes(marker),false,marker);
  }
});
test('unverified and off-domain CMS records never enter public matches',()=>{
  const result=findSimilarProjects({cmsProjects:[
    {...safe,cmsId:'unverified',verified:false},
    {...safe,cmsId:'off-domain',sourceUrl:'https://www.thecatiocompany.com.evil.invalid/items/patio'},
    safe
  ]},{query:'patio bridge'});
  assert.deepEqual(result.projects.map(p=>p.projectId),['synthetic-approved']);
});

test('project URLs with tracking, fragments, credentials or alternate ports are excluded',()=>{
  const urls=[
    'https://www.thecatiocompany.com/items/patio?email=private%40example.invalid',
    'https://www.thecatiocompany.com/items/patio#private',
    'https://user:secret@www.thecatiocompany.com/items/patio',
    'https://www.thecatiocompany.com:8443/items/patio',
    'https://www.thecatiocompany.com.evil.invalid/items/patio',
    'not-a-url'
  ];
  const result=findSimilarProjects({cmsProjects:urls.map((sourceUrl,i)=>({
    ...safe,cmsId:'unsafe-'+i,sourceUrl
  }))},{query:'patio bridge'});
  assert.deepEqual(result.projects,[]);
  assert.equal(result.needsDetails,true);
});
