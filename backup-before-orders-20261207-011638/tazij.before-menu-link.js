(function(){
var M={"دجاج":"اجنحه دجاج,7500;افخاذ دجاج,7500;صدر دجاج,11000;دجاج كامل عراقي,7500;كبدة دجاج,11000;اجنحه دجاج متبلة,9000;افخاذ دجاج متبلة,9000;تكا دجاج متبلة,13000;عصا طبل دجاج,11000;باسطرمة دجاج,14000;تبسي دجاج,23000;رقبة دجاج,3000;كص دجاج,30000;نقانق دجاج,16000;حواصل دجاج,8000;سكالوب دجاج,16000;كباب طاوة دجاج,10000;كفتة دجاج,16000;ستيك دجاج,11000;برغر دجاج,16000",
"الكبة":"كبة حلب,8500;كبة موصليه لحم كبير,6500;كبة موصليه لحم صغير,5500;كبة موصليه دجاج كبير,5500;كبة موصليه دجاج صغير,4500;كبة هلاليه لحم,10500;كبة ساندويش لحم,10500;كبة هلاليه دجاج,10500;كبة ساندويش دجاج,10500;كبة سرايا ٩ قطعة,12000;كبة سرايا ٦ قطعة,13000;بورك لحم,8500;بورك دجاج,8500;بورك جبن,8500;لحم بعجين,5000;كبة جريش,8500;كبة حامض,13000;كبة بتيتة تشاب,8500;كبة سوريه مقلية,15000",
"لحم غنم":"لحم غنم,25000;ريش غنم,30000;باسطرمة لحم غنم,24000;معلاك كامل مع فشة,15000;معلاك غنم صافي,24000;جلاوي غنم,24000;تكا لحم,30000;موزات فخذ غنم,26000;موزات بلا عظم,30000;عصاعيص غنم,24000;جلفراي غنم,30000;تحتاني غنم,18000;فتيلة حبل ظهر غنم,40000;ليه غنم,25000;شرح فخذ غنم,30000;باجة غنم,20000;تبسي لحم غنم,24000;ممبار غنم,7000;ليه غنم جملة,17000;بيض غنم,22000;كباب طاوة لحم,16000;شحم بطن غنم,10000;كفتة لحم,25000;عظم غنم,7000;عظم غنم جملة,3000;كرشة غنم,1500;لسان غنم,25000",
"لحم عجل":"لحم عجل,25000;حبل ظهر عجل,32000;ستيك لحم عجل,27000;كبدة عجل صافي,11000;برغر لحم,24000;لحم عجل صافي,27000;سكالوب لحم,28000;لسان عجل,22000;مخ عجل,22000;عظم عجل,3000;كص لحم,50000;عصاعيص عجل,15000;جلفراي عجل,27000;لحم عجل مثروم,25000;لحم عجل مثروم بدون دهن,27000;نقانق لحم,25000;جلاوي عجل,10000;شهباية عجل,27000;عصافير عجل,24000;تكا حلقوم عجل,32000;كراعين عجل,15000;كفتة بالجبن,25000;موزات فخذ لحم عجل مقطع,26000",
"المشاوي":"كيلو كباب لحم,26000;نصف كيلو كباب لحم,13000;ربع كيلو كباب لحم,6500;كيلو كباب لحم غنم صافي,33000;نصف كيلو كباب لحم غنم صافي,16500;ربع كيلو كباب لحم غنم صافي,8250;كيلو ضلوع مشويه,33000;نصف كيلو ضلوع مشويه,16500;كيلو تكا لحم مشويه,33000;نصف كيلو تكا لحم مشويه,16500;ربع كيلو تكا لحم مشويه,8250;كيلو تكا حبل ظهر غنم,43000;نصف كيلو تكا حبل ظهر غنم,21500;ربع كيلو تكا لحم غنم,10750;كيلو قلوب مشوي,26000;نصف كيلو قلوب مشويه,13000;كيلو جلاوي,26000;نصف كيلو جلاوي,13000;كيلو معلاك مشوي,26000;نصف كيلو معلاك مشوي,13000;ربع كيلو معلاك مشوي,6500;نفر كباب غنم صافي,20000;نفر تكا لحم,20000;نفر كباب لحم,15000;نفر تكا دجاج,15000;كبة مشويه لحم,8000;كيلو حبل ظهر عجل,35000;نصف كيلو حبل ظهر عجل,17500;ربع كيلو حبل ظهر عجل,8750;كيلو كباب دجاج,16000;نصف كيلو كباب دجاج,8000;ربع كيلو كباب دجاج,4000;كيلو تكا دجاج,16000;نصف كيلو تكا دجاج,8000;ربع كيلو تكا دجاج,4000;كيلو اجنحه,13000;نصف كيلو اجنحه مشويه,6500;كيلو افخاذ دجاج مشويه,13000;نفر معلاك,15000;دجاجه كاملة مشويه,13000;كبة دجاج مشويه,7500;لفة كباب,3000;لفة تكة,5000;لفة معلاك,5000"};
var BR=[["الجادرية","078 5555 0260","077 5555 0260"],["السيدية","078 5555 0270","077 5555 0270"],["اليرموك","078 3099 0044","077 3099 0044"],["العطيفية","0773 009 4700","0781 171 6699"]];
var tabs=document.getElementById('tabs'),list=document.getElementById('list');
var EM={"دجاج":"","الكبة":"","لحم غنم":"🐑","لحم عجل":"🐄","المشاوي":""};
/* صور المنتجات: ضع اسم الصنف أو القسم مع مسار الصورة، مثال: IMG["لحم عجل"]="images/veal.jpg" */
var IMG={},CI={};
function th(c,n){var s=IMG[n]||CI[c];return s?'<img class="th" src="'+s+'" alt="" loading="lazy" data-c="'+c+'">':'<i class="th">'+EM[c]+'</i>'}
var DELIVERY_FEE=0,MIN_ORDER=0,OFFERS=[],REV=[],MAPS={};
/* DELIVERY_FEE و MIN_ORDER بالدينار (0 = غير مفعّل). مثال عرض: {t:"عرض الجمعة",d:"وصف العرض",p:"22,000 د.ع"} ، مثال رأي: {n:"الاسم",t:"النص"} ، MAPS: {"الجادرية":"رابط الموقع من خرائط جوجل"} */
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function row(c,p,i,sc){return '<div class="row" style="animation-delay:'+Math.min(i,20)*18+'ms"><span class="nmw">'+th(c,p[0])+'<span>'+p[0]+(sc?' <small class="ct">'+c+'</small>':'')+'</span></span><span class="pr"><b>'+(+p[1]).toLocaleString('en-US')+' <small>د.ع</small></b><button class="add" type="button" data-n="'+p[0]+'" data-p="'+p[1]+'" aria-label="أضف '+p[0]+' إلى السلة">+</button></span></div>'}
var cur='لحم عجل',qi=document.getElementById('q');
function show(k){cur=k;qi.value='';[].forEach.call(tabs.children,function(b){b.classList.toggle('on',b.textContent===k)});list.innerHTML=M[k].split(';').map(function(r,i){return row(k,r.split(','),i)}).join('')}
function nz(s){return s.replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').toLowerCase()}
function search(v){v=nz(v.trim());if(!v){show(cur);return}
  [].forEach.call(tabs.children,function(b){b.classList.remove('on')});var out=[],i=0;
  Object.keys(M).forEach(function(c){M[c].split(';').forEach(function(r){var p=r.split(',');if(nz(p[0]).indexOf(v)>-1)out.push(row(c,p,i++,1))})});
  list.innerHTML=out.join('')||'<p class="empty">لا توجد أصناف مطابقة.</p>'}
qi.addEventListener('input',function(){search(qi.value)});
Object.keys(M).forEach(function(k){var b=document.createElement('button');b.textContent=k;b.onclick=function(){show(k)};tabs.appendChild(b)});
show('لحم عجل');
list.addEventListener('error',function(e){var t=e.target;if(t.tagName==='IMG'){var i=document.createElement('i');i.className='th';i.textContent=EM[t.dataset.c]||'';t.replaceWith(i)}},true);
document.getElementById('cards').innerHTML=BR.map(function(b){var d=b[1].replace(/\s/g,''),wa='964'+d.slice(1),mp=MAPS[b[0]]||'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent('الطازج للحوم والتجهيزات الغذائية '+b[0]+' بغداد');
  return '<div class="card fade"><h3>'+b[0]+'</h3>'+b.slice(1).map(function(n){return '<a href="tel:'+n.replace(/\s/g,'')+'">'+n+'</a>'}).join('')+'<div class="acts"><a class="ab" href="tel:'+d+'">اتصال</a><a class="ab" href="https://wa.me/'+wa+'" target="_blank" rel="noopener">واتساب</a><a class="ab" href="'+mp+'" target="_blank" rel="noopener">الخريطة</a></div></div>'}).join('');

var v=document.querySelector('.bgv'),pz=document.getElementById('pz');
function setPz(){pz.textContent=v.paused?'▶':'❚❚';pz.setAttribute('aria-label',v.paused?'تشغيل الفيديو':'إيقاف الفيديو')}
pz.onclick=function(){if(v.paused){var p=v.play();if(p&&p.catch)p.catch(function(){})}else v.pause();setPz()};
if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches){v.pause();setPz()}
v.addEventListener('pause',setPz);v.addEventListener('play',setPz);
var io=new IntersectionObserver(function(e){e.forEach(function(x){if(x.isIntersecting){x.target.classList.add('show');io.unobserve(x.target)}})},{threshold:.15});
document.querySelectorAll('.fade').forEach(function(el){io.observe(el)});

/* ---- cart ---- */
var cart={},SG=[["لفة كباب",3000],["لفة تكة",5000],["لفة معلاك",5000],["كبة مشويه لحم",8000]];
try{var sv=JSON.parse(localStorage.getItem('tz_cart')||'{}');Object.keys(sv).forEach(function(k){var v=sv[k];if(v&&typeof v.n==='string'&&v.p>0&&v.q>0)cart[k]={n:v.n,p:+v.p,q:Math.min(99,+v.q)}})}catch(e){}
function $(i){return document.getElementById(i)}
function fmt(x){return x.toLocaleString('en-US')}
function save(){try{localStorage.setItem('tz_cart',JSON.stringify(cart))}catch(e){}}
var tt;function toast(m){var t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(function(){t.classList.remove('on')},1600)}
function draw(){
  var ks=Object.keys(cart),tot=0,q=0;
  $('items').innerHTML=ks.length?ks.map(function(k){var v=cart[k];tot+=v.p*v.q;q+=v.q;
    return '<div class="it"><div class="in"><b>'+v.n+'</b><span>'+fmt(v.p)+' د.ع × '+v.q+'</span><span>الإجمالي: '+fmt(v.p*v.q)+' د.ع</span></div><div class="qc"><button type="button" data-a="m" data-k="'+k+'" aria-label="تقليل">−</button><i>'+v.q+'</i><button type="button" data-a="p" data-k="'+k+'" aria-label="زيادة">+</button><button type="button" class="rm" data-a="x" data-k="'+k+'" aria-label="حذف">×</button></div></div>'}).join(''):'<p class="empty">السلة فارغة. أضف أصنافاً من القائمة.</p>';
  var sg=SG.filter(function(s){return !cart[s[0]+'|'+s[1]]});
  $('sugBox').hidden=!sg.length;
  $('sug').innerHTML=sg.map(function(s){return '<div><span>'+s[0]+'</span><b>'+fmt(s[1])+' د.ع</b><button type="button" data-n="'+s[0]+'" data-p="'+s[1]+'">أضف للسلة</button></div>'}).join('');
  var del=$('rc').value==='d',fee=(del&&tot>0)?DELIVERY_FEE:0,low=del&&MIN_ORDER>0&&tot>0&&tot<MIN_ORDER;
  $('sum').innerHTML=tot?('<div><span>المجموع</span><b>'+fmt(tot)+' د.ع</b></div>'+(fee>0?'<div><span>رسوم التوصيل</span><b>'+fmt(fee)+' د.ع</b></div>':'')+(low?'<p class="warn">الحد الأدنى لطلب التوصيل '+fmt(MIN_ORDER)+' د.ع، ينقصك '+fmt(MIN_ORDER-tot)+' د.ع.</p>':'')):'';
  $('tot').textContent=fmt(tot+fee)+' د.ع';$('cnt').textContent=q;save();
}
function add(n,p){var k=n+'|'+p;cart[k]=cart[k]||{n:n,p:+p,q:0};if(cart[k].q<99)cart[k].q++;draw();toast('تمت إضافة '+n)}
function openC(){$('ov').hidden=false;document.body.classList.add('lock');$('cx').focus()}
function closeC(){$('ov').hidden=true;document.body.classList.remove('lock');$('cartBtn').focus()}
document.addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.dataset.n){add(b.dataset.n,b.dataset.p);return}
  var k=b.dataset.k,a=b.dataset.a;if(!k||!cart[k])return;
  if(a==='p'&&cart[k].q<99)cart[k].q++;
  if(a==='m'&&--cart[k].q<1)delete cart[k];
  if(a==='x')delete cart[k];
  draw();
});
$('cartBtn').onclick=openC;$('cx').onclick=closeC;$('cont').onclick=closeC;
$('ov').addEventListener('click',function(e){if(e.target===this)closeC()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('ov').hidden)closeC()});
$('f').addEventListener('submit',function(e){
  e.preventDefault();var err=$('err'),ks=Object.keys(cart),del=$('rc').value==='d',tot=0;
  ks.forEach(function(k){tot+=cart[k].p*cart[k].q});
  if(!ks.length){err.textContent='السلة فارغة، أضف أصنافاً أولاً.';return}
  if(!$('br').value){err.textContent='اختر الفرع.';$('br').focus();return}
  if(!$('nm').value.trim()){err.textContent='اكتب اسمك.';$('nm').focus();return}
  if($('ph').value.replace(/\D/g,'').length<10){err.textContent='اكتب رقم هاتف صحيح.';$('ph').focus();return}
  if(del&&!$('ad').value.trim()){err.textContent='اكتب عنوانك للتوصيل.';$('ad').focus();return}
  if(del&&MIN_ORDER>0&&tot<MIN_ORDER){err.textContent='الحد الأدنى لطلب التوصيل '+fmt(MIN_ORDER)+' د.ع.';return}
  err.textContent='';var fee=del?DELIVERY_FEE:0,brn=$('br').selectedOptions[0].text;
  var L=['*طلب جديد - الطازج*','الفرع: '+brn,'طريقة الاستلام: '+(del?'توصيل':'استلام من الفرع'),'الاسم: '+$('nm').value.trim(),'الهاتف: '+$('ph').value.trim()];
  if(del){L.push('العنوان: '+$('ad').value.trim());if($('mp').value.trim())L.push('الموقع: '+$('mp').value.trim())}
  L.push('','*الطلب:*');ks.forEach(function(k){var v=cart[k];L.push('- '+v.n+' × '+v.q+' = '+fmt(v.p*v.q)+' د.ع')});
  if(fee>0)L.push('','رسوم التوصيل: '+fmt(fee)+' د.ع');L.push('','الإجمالي: '+fmt(tot+fee)+' د.ع');
  if($('nt').value.trim())L.push('ملاحظات: '+$('nt').value.trim());
  hist.unshift({t:Date.now(),br:brn,items:ks.map(function(k){return {n:cart[k].n,p:cart[k].p,q:cart[k].q}}),total:tot+fee});hist=hist.slice(0,10);store(HK,hist);
  if($('sv').checked){prof={name:$('nm').value.trim(),phone:$('ph').value.trim(),addr:$('ad').value.trim(),map:$('mp').value.trim(),branch:$('br').value};store(PK,prof);fillForms()}
  var a=document.createElement('a');a.href='https://wa.me/'+$('br').value+'?text='+encodeURIComponent(L.join('\n'));a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
  toast('تم تجهيز طلبك في واتساب');
});
$('rc').addEventListener('change',draw);

/* ---- account (saved on this device) ---- */
var PK='tz_profile',HK='tz_hist';
function ld(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v||d}catch(e){return d}}
function store(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
var prof=ld(PK,{}),hist=ld(HK,[]),F=[['nm','an','name'],['ph','ap','phone'],['ad','aa','addr'],['mp','am','map'],['br','ab','branch']];
if(!Array.isArray(hist))hist=[];
$('ab').innerHTML=$('br').innerHTML;
function fillForms(){F.forEach(function(f){var v=prof[f[2]]||'';$(f[1]).value=v;if(v)$(f[0]).value=v})}
function drawH(){$('hl').innerHTML=hist.length?hist.map(function(h,i){return '<div class="it"><div class="in"><b>'+esc(new Date(h.t).toLocaleDateString('ar-IQ'))+' - '+esc(h.br)+'</b><span>'+h.items.map(function(x){return esc(x.n)+' × '+(+x.q)}).join('، ')+'</span><span>الإجمالي: '+fmt(+h.total)+' د.ع</span></div><button class="btn" type="button" data-h="'+i+'">أعد الطلب</button></div>'}).join(''):'<p class="empty">ما عندك طلبات سابقة على هذا الجهاز.</p>'}
function openA(){fillForms();drawH();$('ov2').hidden=false;document.body.classList.add('lock');$('ax').focus()}
function closeA(){$('ov2').hidden=true;document.body.classList.remove('lock');$('accBtn').focus()}
$('accBtn').onclick=openA;$('ax').onclick=closeA;
$('ov2').addEventListener('click',function(e){if(e.target===this)closeA()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('ov2').hidden)closeA()});
$('af').addEventListener('submit',function(e){e.preventDefault();prof={name:$('an').value.trim(),phone:$('ap').value.trim(),addr:$('aa').value.trim(),map:$('am').value.trim(),branch:$('ab').value};store(PK,prof);fillForms();toast('تم حفظ بياناتك على هذا الجهاز')});
$('hl').addEventListener('click',function(e){var b=e.target.closest('button');if(!b||b.dataset.h===undefined)return;var h=hist[+b.dataset.h];if(!h)return;
  h.items.forEach(function(it){if(!(it.p>0&&it.q>0))return;var k=it.n+'|'+it.p;cart[k]=cart[k]||{n:String(it.n),p:+it.p,q:0};cart[k].q=Math.min(99,cart[k].q+(+it.q))});
  draw();closeA();openC()});
fillForms();
/* ---- sections ---- */
var cnt=0;Object.keys(M).forEach(function(c){cnt+=M[c].split(';').length});
$('fct').innerHTML=['4 فروع','5 أقسام',cnt+' صنفاً','8 صباحاً – 11 مساءً'].map(function(t){return '<span>'+t+'</span>'}).join('');
if(DELIVERY_FEE>0||MIN_ORDER>0){var mn=$('mnote');mn.hidden=false;mn.textContent=(DELIVERY_FEE>0?'رسوم التوصيل: '+fmt(DELIVERY_FEE)+' د.ع':'')+(DELIVERY_FEE>0&&MIN_ORDER>0?' · ':'')+(MIN_ORDER>0?'الحد الأدنى لطلب التوصيل: '+fmt(MIN_ORDER)+' د.ع':'')}
if(OFFERS.length){$('offers').hidden=false;$('nof').hidden=false;$('ofc').innerHTML=OFFERS.map(function(o){return '<div class="card fade"><h3>'+esc(o.t)+'</h3><p>'+esc(o.d||'')+'</p>'+(o.p?'<b class="pb">'+esc(o.p)+'</b>':'')+'</div>'}).join('')}
if(REV.length){$('reviews').hidden=false;$('rvc').innerHTML=REV.map(function(r){return '<div class="card fade"><p>'+esc(r.t)+'</p><b>'+esc(r.n)+'</b></div>'}).join('')}
draw();
})();
