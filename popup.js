'use strict';
const $=id=>document.getElementById(id);
let arabic=true, report=null, busy=false, state='idle', showAllImages=false, scannedTab=null, scannedUrl=null;
const dict={
 ar:{subtitle:'فحص جودة الصفحات',language:'English',scan:'فحص التبويب الحالي',notice:'الفحص محلي؛ لا نقرأ قيم النماذج ولا نرسل بيانات إلى الإنترنت.',export:'حفظ تقرير JSON',limitations:'فحص أولي للمحتوى الظاهر فقط. لا يثبت التوافق مع WCAG أو الفهرسة، ولا يفحص استجابة HTTP للروابط.',busy:'جارٍ الفحص…',pass:'موجود / سليم مبدئيًا',review:'يحتاج مراجعة',idle:'اختر صفحة عامة ثم اضغط فحص.',error:'تعذر فحص التبويب. استخدم صفحة HTTP أو HTTPS عادية تسمح بالإضافات.',done:'اكتمل الفحص المحلي. العناصر التي تحتاج مراجعة:',title:'عنوان الصفحة',description:'الوصف التعريفي',canonical:'الرابط الأساسي',robots:'تعليمات الفهرسة في HTML',social:'بيانات المشاركة Open Graph',languageCheck:'لغة الصفحة والاتجاه',headings:'تسلسل العناوين',images:'النصوص البديلة للصور',forms:'مؤشرات أسماء حقول النموذج',links:'الروابط والمراسي',viewport:'وسم عرض الهاتف',length:'حروف',count:'عدد',missing:'ناقص',direction:'الاتجاه',skipped:'قفزات مستوى',h1:'H1',total:'الإجمالي',missingAlt:'بدون ALT',emptyAlt:'ALT فارغ (راجع الزخرفية)',missingLabel:'دون مؤشر تسمية',internal:'داخلية',external:'خارجية',missingAnchor:'مراسي غير موجودة',malformed:'صيغة غير سليمة',insecure:'HTTP',empty:'فارغة',other:'بروتوكولات أخرى',generalNoindex:'noindex العام (robots)',googlebotNoindex:'noindex المخصص لـ Googlebot',bingbotNoindex:'noindex المخصص لـ Bingbot',languagePresent:'لغة محددة',mobile:'عرض الهاتف',yes:'نعم',no:'لا',info:'معلومات',ogTitle:'عنوان OG',ogDescription:'وصف OG',ogImage:'صورة OG',twitterCard:'بطاقة X',twitterTitle:'عنوان X',twitterDescription:'وصف X',twitterImage:'صورة X',declaredWidth:'عرض OG المعلن',declaredHeight:'ارتفاع OG المعلن',imageFormats:'صيغ الصور وأحجامها',loadedBytesKnown:'صور بحجم معروف',totalKnownBytes:'مجموع البايتات المعروفة',oversized:'صور أوسع من العرض ×3',unknown:'غير معروف',imageHeading:'تفاصيل الصور',showAll:'عرض كل الصور',showIssues:'عرض صور تحتاج مراجعة',imageNote:'الصيغة تقديرية من المسار، والأحجام من التحميل الموجود دون طلبات جديدة. ALT فارغ قد يكون مقصودًا للزخرفة. التفاصيل الأولى حتى 100 صورة.',noItems:'لا صور في هذا الاختيار.',image:'صورة',missingAltState:'بدون ALT',emptyAltState:'ALT فارغ — تحقق',presentAltState:'ALT موجود',intrinsic:'الأبعاد الأصلية',rendered:'الأبعاد المعروضة',bytes:'بايت معروف',locate:'انتقل إلى موضع الصورة',stale:'تغيرت الصفحة أو الصورة؛ أعد الفحص.'},
 en:{subtitle:'Page quality audit',language:'العربية',scan:'Audit current tab',notice:'Local audit. Form values are not read; nothing is sent online.',export:'Save JSON report',limitations:'A preliminary DOM check only. Not a WCAG certification or indexing guarantee; it does not check HTTP link responses.',busy:'Scanning…',pass:'Present / basic pass',review:'Review',idle:'Open a public page then choose Audit.',error:'Cannot audit this tab. Use a normal HTTP or HTTPS page that permits extensions.',done:'Local audit complete. Checks to review:',title:'Page title',description:'Meta description',canonical:'Canonical URL',robots:'HTML indexing directives',social:'Open Graph metadata',languageCheck:'Language and direction',headings:'Heading outline',images:'Image alternative text',forms:'Form naming hints',links:'Links and anchors',viewport:'Mobile viewport meta',length:'characters',count:'count',missing:'missing',direction:'direction',skipped:'level skips',h1:'H1',total:'total',missingAlt:'missing ALT',emptyAlt:'empty ALT (review decorative)',missingLabel:'without naming hint',internal:'internal',external:'external',missingAnchor:'missing anchors',malformed:'malformed',insecure:'HTTP',empty:'empty',other:'other schemes',generalNoindex:'general robots noindex',googlebotNoindex:'Googlebot-specific noindex',bingbotNoindex:'Bingbot-specific noindex',languagePresent:'language specified',mobile:'mobile viewport',yes:'yes',no:'no',info:'Info',ogTitle:'OG title',ogDescription:'OG description',ogImage:'OG image',twitterCard:'X card',twitterTitle:'X title',twitterDescription:'X description',twitterImage:'X image',declaredWidth:'declared OG width',declaredHeight:'declared OG height',imageFormats:'Image format and size hints',loadedBytesKnown:'images with known bytes',totalKnownBytes:'sum of known bytes',oversized:'images wider than render ×3',unknown:'unknown',imageHeading:'Image details',showAll:'Show all images',showIssues:'Show images to review',imageNote:'Formats are inferred from paths; sizes use existing load information, with no new requests. Empty ALT can be intentional for decoration. First 100 images, review items first.',noItems:'No images in this selection.',image:'Image',missingAltState:'ALT missing',emptyAltState:'ALT empty — review',presentAltState:'ALT present',intrinsic:'intrinsic',rendered:'rendered',bytes:'known bytes',locate:'Locate image on page',stale:'The page or image changed; scan again.'}
};
function render(){
 const t=dict[arabic?'ar':'en']; document.documentElement.lang=arabic?'ar':'en';document.documentElement.dir=arabic?'rtl':'ltr';
 for(const key of ['subtitle','language','scan','notice','export','limitations']) $(key).textContent=t[key];
 $('scan').disabled=busy;$('export').disabled=!report||busy;$('checks').replaceChildren();
 $('checks').setAttribute('aria-label',arabic?'نتائج الفحص':'Audit results');
 $('status').textContent=state==='done'?t.done+' '+report.checks.filter(x=>x.status==='review').length:t[state];
 for(const check of report?.checks||[]){
   const li=document.createElement('li'), row=document.createElement('div'), label=document.createElement('span'), badge=document.createElement('span'),detail=document.createElement('span');
   row.className='title';label.textContent=t[check.key==='language'?'languageCheck':check.key];badge.className='badge '+check.status;badge.textContent=t[check.status];row.append(label,badge);detail.className='detail';
   detail.textContent=Object.entries(check).filter(([k])=>!['key','status'].includes(k)).map(([k,v])=>(t[k]||k)+': '+(typeof v==='boolean'?t[v?'yes':'no']:v)).join(' · ');
   li.append(row,detail);$('checks').append(li);
 }
 renderImages(t);
}
function renderImages(t){
 const panel=$('imagePanel'),list=$('imageList');panel.hidden=!report;list.replaceChildren();
 $('imageHeading').textContent=t.imageHeading;$('toggleImages').textContent=showAllImages?t.showIssues:t.showAll;
 $('imageNote').textContent=t.imageNote;
 if(!report)return;
 const shown=(report.imageDetails||[]).filter(x=>showAllImages||x.altStatus!=='present');
 if(!shown.length){const li=document.createElement('li');li.textContent=t.noItems;list.append(li);}
 for(const item of shown){
   const li=document.createElement('li'),label=document.createElement('strong'),data=document.createElement('span'),btn=document.createElement('button');
   label.textContent=t.image+' '+item.index+' · '+t[item.altStatus+'AltState'];
   data.className='detail';
   const dims=(w,h)=>w&&h?w+' × '+h:t.unknown;
   data.textContent=(t[item.format]||item.format)+' · '+t.intrinsic+': '+dims(item.width,item.height)+' · '+t.rendered+': '+dims(item.renderedWidth,item.renderedHeight)+' · '+t.bytes+': '+(item.bytes===null?t.unknown:item.bytes);
   btn.type='button';btn.textContent=t.locate;
   btn.addEventListener('click',async()=>{try{
     const [tab]=await browser.tabs.query({active:true,currentWindow:true});
     if(tab?.id!==scannedTab||tab?.url!==scannedUrl)throw Error('stale');
     const [res]=await browser.scripting.executeScript({target:{tabId:scannedTab},func:locateAuditImage,args:[scannedUrl,item.index,item.altStatus]});
     if(!res?.result)throw Error('stale');
    }catch{$('status').textContent=t.stale;}});
   li.append(label,data,btn);list.append(li);
 }
}
$('language').addEventListener('click',()=>{arabic=!arabic;render()});
$('toggleImages').addEventListener('click',()=>{showAllImages=!showAllImages;render()});
$('scan').addEventListener('click',async()=>{
 report=null;scannedTab=null;scannedUrl=null;showAllImages=false;busy=true;state='busy';render();
 try{
  const [tab]=await browser.tabs.query({active:true,currentWindow:true});
  if(!Number.isInteger(tab?.id) || !/^https?:\/\//i.test(tab.url||''))throw Error('page');
  const [result]=await browser.scripting.executeScript({target:{tabId:tab.id},func:auditPage});
  if(!result?.result?.checks)throw Error('result');
  report=result.result;scannedTab=tab.id;scannedUrl=tab.url;state='done';
 }catch{state='error'}finally{busy=false;render()}
});
$('export').addEventListener('click',()=>{
 if(!report)return;
 const blob=new Blob([JSON.stringify({schemaVersion:report.schemaVersion,checks:report.checks},null,2)+'\n'],{type:'application/json'});
 const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='marib-page-audit.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
render();
