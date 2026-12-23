/* 락앤런 대회 허브 (아임웹 코드 위젯용)
   <div class="rh" data-view="all"></div><script src=".../hub.js"></script>
   data-view: all | next | races | weather | course
   data-course: 70 | 38P | 20 (코스 페이지에서 한 종목만 보일 때) */
(function(){
 var me=document.currentScript,BASE=me.src.replace(/[^/]*(\?.*)?$/,''),VER=(me.src.match(/\?v=([\w.-]+)/)||[])[1],Q=VER?'?v='+VER:'';
 var REC='https://rocknrunkr-art.github.io/rocknrun-records/data/summary.json',SITE='https://rocknrun.kr';
 if(!document.querySelector('link[data-rh]')){var l=document.createElement('link');l.rel='stylesheet';l.href=BASE+'hub.css'+Q;l.setAttribute('data-rh','1');document.head.appendChild(l)}
 function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
 function url(u){return esc(/^https:\/\//.test(u)?u:SITE+u)}
 function get(u){return fetch(u).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})}
 var hub,crs;function H(){return hub||(hub=get(BASE+'hub.json'+Q))}function K(){return crs||(crs=get(BASE+'courses.json'+Q))}
 function now(el){var t=el.getAttribute('data-now');return t?new Date(t).getTime():Date.now()}
 function kst(t){return new Date(t+324e5).toISOString().slice(0,10)}
 function days(a,b){return Math.round((Date.parse(b)-Date.parse(a))/864e5)}
 var W='일월화수목금토';function md(s){var p=s.split('-');return +p[1]+'.'+ +p[2]+'('+W[new Date(s).getUTCDay()]+')'}
 function span(r){return r.start===r.end?md(r.start):md(r.start)+'~'+md(r.end)}
 function dday(t,r){return t>r.end?'종료':t>=r.start?'대회 중':'D-'+days(t,r.start)}
 function stage(t,r){var s=r.stages[0];r.stages.forEach(function(x){if(t>=x.from)s=x});return s}
 function gcal(r){var e=new Date(r.end);e.setUTCDate(e.getUTCDate()+1);return'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(r.name)+'&dates='+r.start.replace(/-/g,'')+'/'+e.toISOString().slice(0,10).replace(/-/g,'')+'&location='+encodeURIComponent(r.address||r.place)+'&details='+encodeURIComponent(SITE+r.home)}
 function pick(t,d){var a=d.races.slice().sort(function(x,y){return x.start<y.start?-1:1});var n=a.filter(function(r){return days(r.end,t)<=14})[0];return n||a[a.length-1]}
 function next(box,d,t){var r=pick(t,d);if(!r){box.innerHTML='';return}var s=stage(t,r),dd=dday(t,r),nk=r.keys.filter(function(k){return k.date>=t})[0];
  var b='<a class="rh-b y" href="'+url(s.url)+'">'+esc(s.cta)+'</a>';
  if(r.live&&t>=r.start&&t<=r.end)b='<a class="rh-b y" href="'+url(r.live)+'">실시간 기록 보기</a>'+b.replace(' y','');
  if(t>r.end){if(r.photo)b+='<a class="rh-b" href="'+url(r.photo)+'">사진 보기</a>';if(r.survey)b+='<a class="rh-b" href="'+url(r.survey)+'">후기 남기기</a>'}
  else b+='<a class="rh-b" href="'+esc(gcal(r))+'" target="_blank" rel="noopener">구글 캘린더에 추가</a>';
  box.innerHTML='<div class="rh-hero"><div><span class="st">'+esc(s.label)+'</span><h2>'+esc(r.name)+'</h2><p>'+esc(r.sub)+'</p><div class="d">'+esc(dd)+'</div><p>'+span(r)+' · '+esc(r.place)+'</p><p>'+r.dist.map(esc).join(' · ')+'</p><p style="margin-top:12px">'+esc(s.text)+'</p><div class="rh-btns">'+b+'</div></div><div><h3>꼭 기억할 날짜</h3><ul class="rh-keys">'+r.keys.map(function(k){return'<li class="'+(k.date<t?'past':k===nk?'next':'')+'"><b>'+md(k.date)+'</b><span>'+esc(k.text)+(k===nk&&k.date>t?' <b>D-'+days(t,k.date)+'</b>':k.date<t?' (지남)':'')+'</span></li>'}).join('')+'</ul></div></div>'}
 function races(box,d,t){box.innerHTML='<h2>대회 일정과 지난 기록</h2><p class="lead">새 대회가 확정되면 일정이 자동으로 추가됩니다.</p><div class="rh-chips"></div><div class="rh-list"></div><div class="rh-btns"><a class="rh-b" href="'+esc(BASE)+'rocknrun.ics">일정 파일 받기 (아이폰·아웃룩)</a></div>';
  var ch=box.querySelector('.rh-chips'),li=box.querySelector('.rh-list'),f='all',rows=d.races.map(function(r){return{date:r.start,s:r.series,name:r.name,when:span(r),sub:r.place,btn:dday(t,r),u:r.home}});
  function draw(){var names={all:'전체'};rows.forEach(function(r){if(r.sn)names[r.s]=r.sn});ch.innerHTML=Object.keys(names).map(function(k){return'<button type="button" data-k="'+esc(k)+'" aria-pressed="'+(k===f)+'">'+esc(names[k])+'</button>'}).join('');
   li.innerHTML=rows.filter(function(r){return f==='all'||r.s===f}).sort(function(a,b){return a.date<b.date?1:-1}).map(function(r){return'<div class="rh-row"><time>'+(r.date.slice(0,4))+' '+esc(r.when)+'</time><div><h3>'+esc(r.name)+'</h3><small>'+esc(r.sub)+'</small></div><a class="rh-b" href="'+url(r.u)+'">'+esc(r.btn)+'</a></div>'}).join('')}
  ch.onclick=function(e){var b=e.target.closest('button');if(b){f=b.getAttribute('data-k');draw();var x=ch.querySelector('[data-k="'+f+'"]');x&&x.focus()}};draw();
  get(REC).then(function(j){var C={};j.courses.forEach(function(c){(C[c.contestId]=C[c.contestId]||[]).push(c)});j.contests.forEach(function(c){var s=0,n=0;(C[c.id]||[]).forEach(function(x){s+=x.stats.starters;n+=x.stats.finishers});rows.push({date:c.date,s:c.series,sn:c.seriesName,name:c.title,when:md(c.date),sub:(d.series[c.series]?d.series[c.series].region+' · ':'')+'출발 '+s.toLocaleString()+'명 · 완주 '+n.toLocaleString()+'명',btn:'기록 보기',u:'/records'})});draw()}).catch(function(){li.insertAdjacentHTML('afterend','<p class="rh-note">지난 대회 기록을 불러오지 못했습니다. <a href="'+SITE+'/records">기록실</a>에서 확인해 주세요.</p>')})}
 // 날씨: 1시간 저장. 1시간 자료가 있으면 1시간, 없으면 6시간 자료를 겹치지 않게 더한다.
 function wx(p){var k='rh-wx-'+p.lat+','+p.lon,c;try{c=JSON.parse(localStorage.getItem(k))}catch(e){}if(c&&c.t>Date.now()-36e5&&c.t<=Date.now())return Promise.resolve(c.d);
  return get('https://api.met.no/weatherapi/locationforecast/2.0/complete?lat='+p.lat+'&lon='+p.lon+'&altitude='+p.alt).then(function(j){var d=daily(j.properties.timeseries);try{localStorage.setItem(k,JSON.stringify({t:Date.now(),d:d}))}catch(e){}return d})}
 function daily(ts){var o={},cov=0;ts.forEach(function(x){var t=Date.parse(x.time),D=kst(t),i=x.data.instant.details,h=x.data.next_1_hours,s=x.data.next_6_hours,g=o[D]||(o[D]={lo:99,hi:-99,fl:99,wind:0,rain:0,peak:null});
   g.lo=Math.min(g.lo,i.air_temperature);g.hi=Math.max(g.hi,i.air_temperature);if(i.apparent_air_temperature!=null)g.fl=Math.min(g.fl,i.apparent_air_temperature);g.wind=Math.max(g.wind,i.wind_speed);
   if(t>=cov){if(h){var a=h.details.precipitation_amount||0;g.rain+=a;g.peak=Math.max(g.peak||0,a);cov=t+36e5}else if(s){g.rain+=s.details.precipitation_amount||0;cov=t+216e5}}});return o}
 window.__rhDaily=daily;
 function weather(box,d,t){var r=pick(t,d),near=r&&t<=r.end&&days(t,r.start)<=7,ds=[];if(near){for(var i=0;i<=days(r.start,r.end);i++)ds.push(kst(Date.parse(r.start)+i*864e5-324e5))}else for(i=0;i<3;i++)ds.push(kst(Date.parse(t)+i*864e5-324e5));
  box.innerHTML='<h2>장수 산악날씨</h2><p class="lead">'+(near?'대회일 예보입니다.':'앞으로 사흘 예보입니다. 대회 7일 전부터 대회일 예보로 바뀝니다.')+'</p><div class="rh-wx">'+d.weather.map(function(p){return'<div class="rh-card"><h3>'+esc(p.name)+'</h3><small>해발 '+p.alt.toLocaleString()+'m</small><div>불러오는 중</div></div>'}).join('')+'</div><p class="rh-note">참고용 예보이며 실제 산 위 날씨와 다를 수 있습니다. 바람은 평균 풍속입니다. 코스 단축과 중단은 기상특보와 현장 상황을 보고 레이스 디렉터가 결정합니다. 자료: <a href="https://api.met.no/" target="_blank" rel="noopener">노르웨이기상연구소(MET Norway)</a>, CC BY 4.0. <a href="https://www.weather.go.kr/" target="_blank" rel="noopener">기상청 특보 확인</a></p>';
  d.weather.forEach(function(p,i){var c=box.querySelectorAll('.rh-card')[i].lastElementChild;wx(p).then(function(o){var w='',R=d.rule;c.innerHTML='<table><thead><tr><th>날짜</th><th>기온</th><th>비·눈</th><th>바람</th></tr></thead><tbody>'+ds.map(function(D){var g=o[D];if(!g)return'<tr><td>'+md(D)+'</td><td colspan="3">아직 예보 없음</td></tr>';
    if(g.wind>=R.stopWind||(g.peak!=null&&g.peak>=R.stopRain))w='<div class="rh-warn stop">'+md(D)+' 대회 중단 검토 기준에 닿는 예보</div>'+w;else if(g.peak!=null&&g.peak>=R.shortenRain)w+='<div class="rh-warn">'+md(D)+' 코스 단축 검토 기준에 닿는 예보</div>';
    return'<tr><td>'+md(D)+'</td><td>'+Math.round(g.lo)+'° / '+Math.round(g.hi)+'°'+(g.fl<g.lo-2&&g.fl<90?'<br>체감 '+Math.round(g.fl)+'°':'')+'</td><td>'+(Math.round(g.rain*10)/10)+'mm</td><td>'+Math.round(g.wind)+'m/s</td></tr>'}).join('')+'</tbody></table>'+w}).catch(function(){c.innerHTML='<p class="rh-note">예보를 불러오지 못했습니다. 기상청에서 확인해 주세요.</p>'})})}
 function seg(o,i){return Math.round((o.cp[i][2]-(i?o.cp[i-1][2]:0))*10)/10}
 function finSeg(o){return Math.round((o.km-o.cp[o.cp.length-1][2])*10)/10}
 function dur(v){var a=v.split(':');return +a[0]+'시간'+(+a[1]?' '+ +a[1]+'분':'')}
 function facts(o){return[['거리',o.km+'km'],['누적상승',o.up.toLocaleString()+'m'],['출발',o.start[0],o.start[1]],['제한시간',dur(o.cut),'결승 '+o.fin+'까지'],['CP',o.cp.filter(function(q){return q[1]!=='WP'}).length+'곳',o.cp.some(function(q){return q[1]==='WP'})?'급수 '+o.cp.filter(function(q){return q[1]==='WP'}).length+'곳':'']]}
 // 휴대폰에 저장해 두고 보는 코스표(1080x1920)
 function sheet(o){var c=document.createElement('canvas'),g=c.getContext('2d');c.width=1080;c.height=1920;var F='Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
  function T(s,x,y,z,col,w,al){g.font=(w||700)+' '+z+'px '+F;g.fillStyle=col;g.textAlign=al||'left';g.fillText(s,x,y)}
  function fit(s,x,y,z,col,w,m){g.font=(w||700)+' '+z+'px '+F;while(z>20&&g.measureText(s).width>m){z--;g.font=(w||700)+' '+z+'px '+F}T(s,x,y,z,col,w)}
  g.fillStyle='#000';g.fillRect(0,0,1080,1920);T('2027 장수트레일레이스 Spring',70,190,38,'#fff');T(o.name,70,300,104,'#FBCB20',800);T(o.km+'km   +'+o.up.toLocaleString()+'m   제한 '+dur(o.cut),70,370,42,'#fff');fit('출발 '+o.start[0]+' · '+o.start[1],70,430,34,'#d0d0cc',500,940);
  var p=o.prof,mn=Math.floor(Math.min.apply(null,p)/200)*200,mx=Math.max.apply(null,p),X=function(k){return 70+940*k/o.km},Y=function(v){return 790-260*(v-mn)/(mx-mn)};
  g.beginPath();g.moveTo(X(0),790);p.forEach(function(v,i){g.lineTo(X(o.km*i/(p.length-1)),Y(v))});g.lineTo(X(o.km),790);g.closePath();g.fillStyle='#FBCB20';g.fill();
  g.strokeStyle='#8a8a86';g.setLineDash([6,6]);var lx=-99,up=0;o.cp.forEach(function(q){var x=X(q[2]);up=x-lx<62&&!up?1:0;lx=x;g.beginPath();g.moveTo(x,505-up*34);g.lineTo(x,790);g.stroke();T(q[1],x,495-up*34,28,'#fff',700,'center')});g.setLineDash([]);
  T('CP',70,860,28,'#b5b5b0');T('거리',560,860,28,'#b5b5b0');T('컷오프',1010,860,28,'#b5b5b0',700,'right');var L=o.cp.concat([['결승','FIN',o.km,o.cut,o.fin]]),H=Math.min(108,840/L.length);
  L.forEach(function(q,i){var y=880+i*H;g.fillStyle='#3a3a3a';g.fillRect(70,y,940,2);T(q[1],70,y+62,44,'#FBCB20',800);fit(q[0],172,y+60,36,'#fff',700,375);T(q[2]+'km',560,y+48,38,'#fff');T('구간 '+(i<o.cp.length?seg(o,i):finSeg(o))+'km',560,y+86,26,'#b5b5b0',500);T(q[4],1010,y+50,42,'#fff',800,'right');T('제한 '+dur(q[3]),1010,y+87,26,'#b5b5b0',500,'right')});
  T('코스와 컷오프는 바뀔 수 있습니다. 대회 전 공지를 확인하세요.',70,1790,28,'#b5b5b0',500);T('rocknrun.kr/JTR',70,1840,30,'#FBCB20');return c}
 window.__rhSheet=sheet;
 // 저장은 기록실(embed.js)과 같은 방식. 휴대폰은 이미지를 띄워 길게 눌러 저장한다. 화면에서 만든 임시 이미지(data:)는 앱에 따라 "사진 받기"가 안 되므로 미리 만든 실제 PNG 주소(sheet-70.png)를 쓴다.
 function save(o){var url=sheet(o).toDataURL('image/png'),png=BASE+'sheet-'+o.id+'.png'+Q,n='JTR2027_'+o.id+'_코스표.png',ua=navigator.userAgent;
  if(!/Android|iPhone|iPad|iPod|Mobile/i.test(ua)&&!(navigator.maxTouchPoints>1&&/Macintosh/.test(ua))){var a=document.createElement('a');a.href=url;a.download=n;document.body.appendChild(a);a.click();a.remove();return}
  var old=document.querySelector('.rh-ov');if(old)old.remove();
  var bin=atob(url.split(',')[1]),u=new Uint8Array(bin.length),file=null,can=false;for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  try{file=new File([u],'JTR2027_'+o.id+'.png',{type:'image/png'});can=!!(navigator.canShare&&navigator.canShare({files:[file]}))}catch(e){}
  var v=document.createElement('div');v.className='rh rh-ov';v.setAttribute('data-on','1');v.setAttribute('role','dialog');v.setAttribute('aria-modal','true');v.setAttribute('aria-label',o.name+' 코스표 저장');
  v.innerHTML='<img alt="'+esc(o.name)+' 코스표"><b>이미지를 길게 눌러 사진첩에 저장하세요</b><small>저장이 안 되면 사진만 열거나 화면을 캡처하세요.</small><div><a class="rh-b" href="'+esc(png)+'" target="_blank" rel="noopener">사진만 열기</a>'+(can?'<button type="button" class="rh-b y" data-a="share">공유하기</button>':'')+'<button type="button" class="rh-b" data-a="close">닫기</button></div>';
  var im=v.querySelector('img');im.onerror=function(){im.onerror=null;im.src=url};im.src=png;var from=document.activeElement;
  function close(){v.remove();document.removeEventListener('keydown',key);if(from&&from.focus)from.focus({preventScroll:true})}function key(e){if(e.key==='Escape')close()}
  v.onclick=function(e){var t=e.target.closest('[data-a]'),k=t&&t.getAttribute('data-a');if(k==='share'){navigator.share({files:[file]}).catch(function(){})}else if(k==='close'||e.target===v)close()};
  document.addEventListener('keydown',key);document.body.appendChild(v);v.querySelector('[data-a=close]').focus()}
 function course(box,cs){var one=box.parentNode.getAttribute('data-course');if(one)cs=cs.filter(function(x){return x.id===one});if(!cs.length)return;var cur=cs[0];box.innerHTML='<h2>코스 고도표와 CP</h2><p class="lead">그래프를 누르거나 좌우로 움직이면 거리별 고도가 보입니다.</p><div class="rh-chips"></div><div class="c"></div><p class="rh-note">2026년 코스 파일과 현재 홈페이지의 공식 CP 표로 만들었습니다. 코스와 CP는 바뀔 수 있습니다. 컷오프 시각은 마지막 그룹 출발을 기준으로 합니다.</p><div class="rh-btns"><button type="button" class="rh-b y rh-save">코스표 이미지 저장</button><a class="rh-b" href="'+SITE+'/records">기록실에서 내 CP 도착 시간 예상하기</a></div>';
  var ch=box.querySelector('.rh-chips'),c=box.querySelector('.c');function draw(){if(!one)ch.innerHTML=cs.map(function(x){return'<button type="button" aria-pressed="'+(x===cur)+'">'+esc(x.name)+'</button>'}).join('');
   var w=Math.max(300,c.clientWidth||900),h=w<600?220:300,L=40,B=30,T=30,p=cur.prof,mn=Math.floor(Math.min.apply(null,p)/200)*200,mx=Math.ceil(Math.max.apply(null,p)/200)*200,X=function(k){return L+(w-L-10)*k/cur.km},Y=function(v){return T+(h-T-B)*(1-(v-mn)/(mx-mn))},n=p.length-1,s='';
   for(var v=mn;v<=mx;v+=200)s+='<line x1="'+L+'" x2="'+(w-10)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="#e4e4e0"/><text x="'+(L-6)+'" y="'+(Y(v)+4)+'" text-anchor="end" font-size="12" fill="#5d5d58">'+v+'</text>';
   var pts=p.map(function(v,i){return X(cur.km*i/n).toFixed(1)+','+Y(v).toFixed(1)}).join(' ');s+='<polygon points="'+X(0)+','+Y(mn)+' '+pts+' '+X(cur.km)+','+Y(mn)+'" fill="#FBCB20"/><polyline points="'+pts+'" fill="none" stroke="#000" stroke-width="2"/>';
   cur.cp.forEach(function(q){s+='<line x1="'+X(q[2])+'" x2="'+X(q[2])+'" y1="'+T+'" y2="'+Y(mn)+'" stroke="#000" stroke-dasharray="3 3"/><text x="'+X(q[2])+'" y="'+(T-10)+'" text-anchor="middle" font-size="13" font-weight="700">'+esc(q[1])+'</text>'});
   [0,.25,.5,.75,1].forEach(function(f){s+='<text x="'+X(cur.km*f)+'" y="'+(h-8)+'" text-anchor="'+(f===1?'end':f?'middle':'start')+'" font-size="12" fill="#5d5d58">'+Math.round(cur.km*f*10)/10+'km</text>'});
   c.innerHTML='<dl class="rh-facts">'+facts(cur).map(function(f){return'<div><dt>'+esc(f[0])+'</dt><dd>'+esc(f[1])+'</dd>'+(f[2]?'<dd class="s">'+esc(f[2])+'</dd>':'')+'</div>'}).join('')+'</dl><div class="rh-read" aria-live="polite">'+esc(cur.name)+' 고도표</div><svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(cur.name)+' 고도 그래프">'+s+'<line class="cur" y1="'+T+'" y2="'+Y(mn)+'" stroke="#b3261e" stroke-width="2" visibility="hidden"/></svg><table class="rh-t"><thead><tr><th>CP</th><th>거리</th><th>컷오프<br><small>제한시간</small></th><th class="o">고도</th><th>먹을거리</th></tr></thead><tbody>'+cur.cp.map(function(q,i){return'<tr><td><b>'+esc(q[1])+'</b> '+esc(q[0])+'</td><td class="nw">'+q[2]+'km<br><small>구간 '+seg(cur,i)+'km</small></td><td class="nw">'+esc(q[4])+'<br><small>'+dur(q[3])+'</small></td><td class="o">'+q[5]+'m</td><td>'+esc(q[6])+'</td></tr>'}).join('')+'<tr><td><b>결승</b></td><td class="nw">'+cur.km+'km<br><small>구간 '+finSeg(cur)+'km</small></td><td class="nw">'+esc(cur.fin)+'<br><small>'+dur(cur.cut)+'</small></td><td class="o">'+cur.prof[n]+'m</td><td></td></tr>'+'</tbody></table>';
   var sv=c.querySelector('svg'),ln=c.querySelector('.cur'),rd=c.querySelector('.rh-read');sv.onpointermove=sv.onpointerdown=function(e){var b=sv.getBoundingClientRect(),k=((e.clientX-b.left)/b.width*w-L)/(w-L-10)*cur.km;k=Math.max(0,Math.min(cur.km,k));ln.setAttribute('x1',X(k));ln.setAttribute('x2',X(k));ln.setAttribute('visibility','visible');var nx=cur.cp.filter(function(q){return q[2]>k})[0];rd.textContent=k.toFixed(1)+'km · 고도 '+p[Math.round(k/cur.km*n)].toLocaleString()+'m · '+(nx?nx[1]+'까지 '+(nx[2]-k).toFixed(1)+'km':'결승까지 '+(cur.km-k).toFixed(1)+'km')}}
  box.querySelector('.rh-save').onclick=function(){save(cur)};
  ch.onclick=function(e){var i=[].indexOf.call(ch.children,e.target);if(i>=0){cur=cs[i];draw();ch.children[i].focus()}};draw();var last=c.clientWidth;addEventListener('resize',function(){if(c.clientWidth!==last){last=c.clientWidth;draw()}})}
 function init(){[].forEach.call(document.querySelectorAll('.rh:not([data-on])'),function(el){el.setAttribute('data-on','1');var v=el.getAttribute('data-view')||'all',t=kst(now(el));function sec(n,p,f){if(v!=='all'&&v!==n)return;var b=document.createElement('section');el.appendChild(b);p().then(function(d){f(b,d,t)}).catch(function(){b.innerHTML='<p class="rh-note">정보를 불러오지 못했습니다. 잠시 후 다시 열어 주세요.</p>'})}
  sec('next',H,next);sec('weather',H,weather);sec('course',K,course);sec('races',H,races)})}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
