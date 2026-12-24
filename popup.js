'use strict';
const $=id=>document.getElementById(id);
let arabic=true, report=null, busy=false, state='idle';
const dict={
 ar:{subtitle:'فحص جودة الصفحات',language:'English',scan:'فحص التبويب الحالي',notice:'الفحص محلي؛ لا نقرأ قيم النماذج ولا نرسل بيانات إلى الإنترنت.',export:'حفظ تقرير JSON',limitations:'فحص أولي للمحتوى الظاهر فقط. لا يثبت التوافق مع WCAG أو الفهرسة، ولا يفحص استجابة HTTP للروابط.',busy:'جارٍ الفحص…',pass:'موجود / سليم مبدئيًا',review:'يحتاج مراجعة',idle:'اختر صفحة عامة ثم اضغط فحص.',error:'تعذر فحص التبويب. استخدم صفحة HTTP أو HTTPS عادية تسمح بالإضافات.',done:'اكتمل الفحص المحلي. العناصر التي تحتاج مراجعة:',title:'عنوان الصفحة',description:'الوصف التعريفي',canonical:'الرابط الأساسي',robots:'تعليمات الفهرسة في HTML',social:'بيانات المشاركة Open Graph',languageCheck:'لغة الصفحة والاتجاه',headings:'تسلسل العناوين',images:'النصوص البديلة للصور',forms:'مؤشرات أسماء حقول النموذج',links:'الروابط والمراسي',viewport:'وسم عرض الهاتف',length:'حروف',count:'عدد',missing:'ناقص',direction:'الاتجاه',skipped:'قفزات مستوى',h1:'H1',total:'الإجمالي',missingAlt:'بدون ALT',emptyAlt:'ALT فارغ (راجع الزخرفية)',missingLabel:'دون مؤشر تسمية',internal:'داخلية',external:'خارجية',missingAnchor:'مراسي غير موجودة',malformed:'صيغة غير سليمة',insecure:'HTTP',empty:'فارغة',other:'بروتوكولات أخرى',noindex:'noindex',languagePresent:'لغة محددة',mobile:'عرض الهاتف',yes:'نعم',no:'لا'},
 en:{subtitle:'Page quality audit',language:'العربية',scan:'Audit current tab',notice:'Local audit. Form values are not read; nothing is sent online.',export:'Save JSON report',limitations:'A preliminary DOM check only. Not a WCAG certification or indexing guarantee; it does not check HTTP link responses.',busy:'Scanning…',pass:'Present / basic pass',review:'Review',idle:'Open a public page then choose Audit.',error:'Cannot audit this tab. Use a normal HTTP or HTTPS page that permits extensions.',done:'Local audit complete. Checks to review:',title:'Page title',description:'Meta description',canonical:'Canonical URL',robots:'HTML indexing directives',social:'Open Graph metadata',languageCheck:'Language and direction',headings:'Heading outline',images:'Image alternative text',forms:'Form naming hints',links:'Links and anchors',viewport:'Mobile viewport meta',length:'characters',count:'count',missing:'missing',direction:'direction',skipped:'level skips',h1:'H1',total:'total',missingAlt:'missing ALT',emptyAlt:'empty ALT (review decorative)',missingLabel:'without naming hint',internal:'internal',external:'external',missingAnchor:'missing anchors',malformed:'malformed',insecure:'HTTP',empty:'empty',other:'other schemes',noindex:'noindex',languagePresent:'language specified',mobile:'mobile viewport',yes:'yes',no:'no'}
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
}
$('language').addEventListener('click',()=>{arabic=!arabic;render()});
$('scan').addEventListener('click',async()=>{
 report=null;busy=true;state='busy';render();
 try{
  const [tab]=await browser.tabs.query({active:true,currentWindow:true});
  if(!Number.isInteger(tab?.id) || !/^https?:\/\//i.test(tab.url||''))throw Error('page');
  const [result]=await browser.scripting.executeScript({target:{tabId:tab.id},func:auditPage});
  if(!result?.result?.checks)throw Error('result');
  report=result.result;state='done';
 }catch{state='error'}finally{busy=false;render()}
});
$('export').addEventListener('click',()=>{
 if(!report)return;
 const blob=new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'});
 const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='marib-page-audit.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
render();
