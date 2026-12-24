'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/audit.js','utf8');
function element(tagName,attrs={},extra={}) {
 return Object.defineProperties({tagName,getAttribute:n=>attrs[n]??null,hasAttribute:n=>Object.hasOwn(attrs,n),closest:()=>null},Object.getOwnPropertyDescriptors(extra));
}
function run({title='Contact',lang='en',dir='ltr',groups={},ids=[],href='https://example.test/contacts/',resources=[]}={}) {
 const doc={title,baseURI:href,documentElement:element('HTML',lang?{lang}:{}),querySelectorAll:s=>groups[s]??[],getElementById:id=>ids.includes(id)?{}:null};
 return JSON.parse(JSON.stringify(vm.runInNewContext(source+'\nauditPage()', {document:doc,location:{href},URL,getComputedStyle:()=>({direction:dir}),performance:{getEntriesByType:()=>resources}})));
}
const pick=(r,k)=>r.checks.find(x=>x.key===k);
test('valid Arabic page: metadata, heading, link targets and form naming',()=>{
 const r=run({lang:'ar-AE',dir:'rtl',ids:['contact'],groups:{
  'meta[name]':[element('META',{name:'description',content:'Public description'}),element('META',{name:'viewport',content:'width=device-width'})],
  'meta[property]':['og:title','og:description','og:image'].map(property=>element('META',{property,content:'set'})),
  'link[rel]':[element('LINK',{rel:'canonical',href:'https://example.test/contacts/'})],
  'h1,h2,h3,h4,h5,h6':[element('H1'),element('H2'),element('H3')],
  'img':[element('IMG',{alt:'x'}),element('IMG',{alt:''})],
  'input,select,textarea':[element('INPUT',{type:'text'},{labels:[{}]}),element('INPUT',{type:'hidden'})],
  'a[href]':[element('A',{href:'#contact'}),element('A',{href:'https://other.test/guide'}),element('A',{href:'tel:+971000000000'})]
 }});
 assert.equal(r.checks.length,12);assert.equal(r.checks.filter(x=>x.status==='review').length,0);assert.equal(pick(r,'images').emptyAlt,1);assert.equal(pick(r,'links').external,1);assert.equal(pick(r,'forms').total,1);
});
test('missing metadata, noindex, broken anchor, ALT and naming hints',()=>{
 const r=run({title:'',lang:'ar',dir:'ltr',groups:{
  'meta[name]':[element('META',{name:'robots',content:'follow, noindex'})],
  'h1,h2,h3,h4,h5,h6':[element('H1'),element('H3'),element('H1')],
  'img':[element('IMG')],
  'input,select,textarea':[element('INPUT',{type:'email'})],
  'a[href]':[element('A',{href:'#missing'}),element('A',{href:'http://example.test'}),element('A',{href:'http://['}),element('A',{href:''})]
 }});
 assert.equal(pick(r,'robots').generalNoindex,true);assert.equal(pick(r,'headings').skipped,1);assert.equal(pick(r,'headings').h1,2);assert.equal(pick(r,'links').missingAnchor,1);assert.equal(pick(r,'links').insecure,1);assert.equal(pick(r,'links').malformed,1);assert.equal(pick(r,'links').empty,1);assert.equal(pick(r,'images').missingAlt,1);assert.equal(pick(r,'forms').missingLabel,1);assert.equal(r.checks.filter(x=>x.status==='review').length,11);
});
test('report does not leak text, destinations, query strings or form values',()=>{
 const r=run({title:'PRIVATE-TITLE',href:'https://example.test/private?token=SECRET_QUERY',groups:{
  'meta[name]':[element('META',{name:'description',content:'PRIVATE-DESCRIPTION'})],
  'a[href]':[element('A',{href:'https://secret.example/private?token=SECRET_QUERY#secret'})],
  'input,select,textarea':[element('INPUT',{type:'password'},{get value(){throw Error('Form value accessed')}})]
 }});
 assert.doesNotMatch(JSON.stringify(r),/PRIVATE|SECRET_QUERY|example\.test|secret\.example/);
});
test('manifest least privilege and no remote URLs',()=>{
 const m=JSON.parse(fs.readFileSync(__dirname+'/manifest.json'));
 assert.deepEqual(m.permissions,['activeTab','scripting']);assert.equal(m.host_permissions,undefined);assert.equal(m.background,undefined);assert.deepEqual(m.browser_specific_settings.gecko.data_collection_permissions.required,['none']);
 for(const f of ['audit.js','popup.js','popup.html','popup.css']) assert.doesNotMatch(fs.readFileSync(__dirname+'/'+f,'utf8'),/\b(?:fetch\s*\(|XMLHttpRequest|WebSocket|chrome\.storage|browser\.storage)/);
});

test('image details prioritize missing ALT and infer format without loading',()=>{
 const r=run({groups:{
  'img':[
   element('IMG',{alt:'PRIVATE ALT',src:'/image.jpeg'},{naturalWidth:600,naturalHeight:400,getBoundingClientRect:()=>({width:300,height:200})}),
   element('IMG',{src:'/secret.webp?token=SECRET_QUERY'},{naturalWidth:1600,naturalHeight:900,getBoundingClientRect:()=>({width:400,height:225})}),
   element('IMG',{alt:'',src:'data:image/avif;base64,SECRET_CONTENT'})
  ],
  'meta[name]':[element('META',{name:'twitter:card',content:'summary_large_image'}),element('META',{name:'twitter:image',content:'https://secret.example/img.png'})],
  'meta[property]':[element('META',{property:'og:image',content:'https://secret.example/photo.png'}),element('META',{property:'og:image:width',content:'1200'}),element('META',{property:'og:image:height',content:'630'})]
 },resources:[{initiatorType:'img',name:'https://example.test/secret.webp?token=SECRET_QUERY',encodedBodySize:22311},{initiatorType:'img',name:'https://example.test/image.jpeg',encodedBodySize:0}]});
 assert.deepEqual(r.imageDetails.map(x=>x.index),[2,3,1]);assert.equal(r.imageDetails[0].format,'webp');assert.equal(r.imageDetails[0].bytes,22311);assert.equal(r.imageDetails[1].format,'avif');assert.equal(r.imageDetails[2].bytes,null);
 assert.equal(pick(r,'imageFormats').oversized,1);assert.equal(pick(r,'imageFormats').webp,1);assert.equal(pick(r,'imageFormats').loadedBytesKnown,1);assert.equal(pick(r,'imageFormats').totalKnownBytes,22311);
 assert.equal(pick(r,'social').twitterCard,true);assert.equal(pick(r,'social').declaredWidth,1200);assert.equal(pick(r,'social').declaredHeight,630);
 assert.doesNotMatch(JSON.stringify(r),/PRIVATE ALT|SECRET_QUERY|SECRET_CONTENT|secret\.example|secret\.webp/);
});
test('retains aggregate counts while limiting details to 100',()=>{
 const r=run({groups:{img:Array.from({length:105},(_,i)=>element('IMG',i===104?{}:{alt:'x',src:'/a.webp'}))}});
 assert.equal(r.imageDetails.length,100);assert.equal(r.totalImages,105);assert.equal(r.imageDetails[0].index,105);assert.equal(pick(r,'imageFormats').webp,104);
});
test('locate scrolls only matching image on same document',()=>{
 let calls=0;const img=element('IMG',{}, {scrollIntoView:()=>calls++});
 const ctx={location:{href:'https://example.test/'},document:{querySelectorAll:()=>[img]}};
 assert.equal(vm.runInNewContext(source+"\nlocateAuditImage('https://elsewhere.test/',1,'missing')",ctx),false);
 assert.equal(vm.runInNewContext(source+"\nlocateAuditImage('https://example.test/',1,'present')",ctx),false);
 assert.equal(vm.runInNewContext(source+"\nlocateAuditImage('https://example.test/',1,'missing')",ctx),true);assert.equal(calls,1);
});

test('reports general, Googlebot and Bingbot directives separately',()=>{
 const result=tags=>pick(run({groups:{'meta[name]':tags.map(([name,content])=>element('META',{name,content}))}}),'robots');
 assert.deepEqual(result([['BINGBOT','follow, NOINDEX']]),{key:'robots',status:'review',generalNoindex:false,googlebotNoindex:false,bingbotNoindex:true});
 assert.deepEqual(result([['googlebot','none'],['robots','index, follow']]),{key:'robots',status:'review',generalNoindex:false,googlebotNoindex:true,bingbotNoindex:false});
 assert.deepEqual(result([['robots','noindex']]),{key:'robots',status:'review',generalNoindex:true,googlebotNoindex:false,bingbotNoindex:false});
 assert.deepEqual(result([['robots','noimageindex'],['bingbot','index, nofollow']]),{key:'robots',status:'pass',generalNoindex:false,googlebotNoindex:false,bingbotNoindex:false});
 assert.equal(run().schemaVersion,3);
});
