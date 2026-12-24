'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/audit.js','utf8');
function element(tagName,attrs={},extra={}) {
 return Object.defineProperties({tagName,getAttribute:n=>attrs[n]??null,hasAttribute:n=>Object.hasOwn(attrs,n),closest:()=>null},Object.getOwnPropertyDescriptors(extra));
}
function run({title='Contact',lang='en',dir='ltr',groups={},ids=[],href='https://example.test/contacts/'}={}) {
 const doc={title,baseURI:href,documentElement:element('HTML',lang?{lang}:{}),querySelectorAll:s=>groups[s]??[],getElementById:id=>ids.includes(id)?{}:null};
 return JSON.parse(JSON.stringify(vm.runInNewContext(source+'\nauditPage()', {document:doc,location:{href},URL,getComputedStyle:()=>({direction:dir})})));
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
 assert.equal(r.checks.length,11);assert.equal(r.checks.filter(x=>x.status==='review').length,0);assert.equal(pick(r,'images').emptyAlt,1);assert.equal(pick(r,'links').external,1);assert.equal(pick(r,'forms').total,1);
});
test('missing metadata, noindex, broken anchor, ALT and naming hints',()=>{
 const r=run({title:'',lang:'ar',dir:'ltr',groups:{
  'meta[name]':[element('META',{name:'robots',content:'follow, noindex'})],
  'h1,h2,h3,h4,h5,h6':[element('H1'),element('H3'),element('H1')],
  'img':[element('IMG')],
  'input,select,textarea':[element('INPUT',{type:'email'})],
  'a[href]':[element('A',{href:'#missing'}),element('A',{href:'http://example.test'}),element('A',{href:'http://['}),element('A',{href:''})]
 }});
 assert.equal(pick(r,'robots').noindex,true);assert.equal(pick(r,'headings').skipped,1);assert.equal(pick(r,'headings').h1,2);assert.equal(pick(r,'links').missingAnchor,1);assert.equal(pick(r,'links').insecure,1);assert.equal(pick(r,'links').malformed,1);assert.equal(pick(r,'links').empty,1);assert.equal(pick(r,'images').missingAlt,1);assert.equal(pick(r,'forms').missingLabel,1);assert.equal(r.checks.filter(x=>x.status==='review').length,11);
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
