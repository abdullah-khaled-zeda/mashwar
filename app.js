/* مشوار — منطق المسارات */
(function(){
var D=window.MASHWAR;
var NODES={},ADJ={};
function norm(s){return (s||'').replace(/[\u064B-\u0652\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا')
 .replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/\s+/g,' ').trim();}
D.cities.forEach(function(c){NODES['c:'+c.n]={k:'c:'+c.n,n:c.n,g:c.g,lat:c.lat,lng:c.lng,rail:c.rail,type:'city'};});
D.stations.forEach(function(s){NODES['s:'+s.n]={k:'s:'+s.n,n:s.n,c:s.c,lat:s.lat,lng:s.lng,note:s.note,type:'station'};});
(D.areas||[]).forEach(function(s){NODES['a:'+s.n]={k:'a:'+s.n,n:s.n,c:s.c,lat:s.lat,lng:s.lng,type:'area'};});
D.edges.forEach(function(e){e.min=e.min||5;(ADJ[e.a]=ADJ[e.a]||[]).push(e);
 var r={a:e.b,b:e.a,m:e.m,f:e.f,s:e.s,c:e.c,km:e.km,min:e.min,note:e.note};(ADJ[e.b]=ADJ[e.b]||[]).push(r);});
function hav(a,b,c,d){var R=6371,p1=a*Math.PI/180,p2=c*Math.PI/180,dp=p2-p1,dl=(d-b)*Math.PI/180;
 var h=Math.sin(dp/2)*Math.sin(dp/2)+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)*Math.sin(dl/2);
 return 2*R*Math.asin(Math.sqrt(h));}
function nearestCity(lat,lng){var best=null,bd=1e9;D.cities.forEach(function(c){var d=hav(lat,lng,c.lat,c.lng);
 if(d<bd){bd=d;best=c;}});return {city:best,km:bd};}
function nearestStation(lat,lng,maxKm){var best=null,bd=maxKm||5;D.stations.forEach(function(s){var d=hav(lat,lng,s.lat,s.lng);
 if(d<bd){bd=d;best=s;}});return best?{st:best,km:bd}:null;}
function nearestLandmark(lat,lng,maxKm){var best=null,bd=maxKm||3;D.landmarks.forEach(function(l){var d=hav(lat,lng,l.lat,l.lng);
 if(d<bd){bd=d;best=l;}});return best?{lm:best,km:bd}:null;}
var MODEPEN={'micro':4,'train':6,'tuk':0,'walk':0,'bus':4};
var MODESW=8;
function route(fromK,toK,opt){
 opt=opt||{};
 var dist={},prev={},done={},pq=[[0,fromK,'*']];
 dist[fromK+'|*']=0;
 var bestKey=null,bestCost=1e9;
 while(pq.length){
  pq.sort(function(x,y){return x[0]-y[0];});
  var it=pq.shift(),cost=it[0],node=it[1],mode=it[2],key=node+'|'+mode;
  if(done[key])continue;done[key]=1;
  if(node===toK&&cost<bestCost){bestCost=cost;bestKey=key;}
  if(cost>bestCost)continue;
  var list=ADJ[node]||[];
  for(var i=0;i<list.length;i++){
   var e=list[i];
   if(opt.noTrain&&e.m==='train')continue;
   var w=e.min+(MODEPEN[e.m]||0)+(mode!=='*'&&mode!==e.m?MODESW:0);
   if(opt.prefer==='train'){if(e.m==='train')w*=0.45;else if(e.m==='micro')w*=1.8;}
   if(opt.prefer==='micro'){if(e.m==='micro')w*=0.5;else if(e.m==='train')w*=2.2;}
   if(e.m==='walk'&&e.km>2.5)w+=40;
   var nk=e.b+'|'+e.m,nc=cost+w;
   if(dist[nk]===undefined||nc<dist[nk]){dist[nk]=nc;prev[nk]={key:key,edge:e};pq.push([nc,e.b,e.m]);}
  }
 }
 if(!bestKey)return null;
 var path=[],k=bestKey;
 while(prev[k]){path.unshift(prev[k].edge);k=prev[k].key;}
 var realMin=0;path.forEach(function(e){realMin+=e.min;});
 return {edges:path,min:Math.round(realMin)};
}
function lineNumbersFor(stopName){var n=norm(stopName),out=[];
 D.lines10.forEach(function(l){l.stops.forEach(function(s){if(norm(s)===n||norm(s).indexOf(n)>-1&&n.length>3){if(out.indexOf(l.n)<0)out.push(l.n);}});});
 return out;}
function fare(n){if(n===null||n===undefined)return null;return n;}
function money(n){return (Math.round(n*100)/100).toString().replace('.',',')+' ج';}
/* ===== الخطوط الداخلية للمدن ===== */
var IC=D.intracity||{},ICADJ={},ICIDX={},ICNODES={},ZONEGOVS={};
var ICMODE={'metro':'مترو','lrt':'قطار كهربائي','mono':'مونوريل','brt':'أتوبيس ترددي','bus':'أتوبيس','mini':'ميني باص','micro':'ميكروباص','tuk':'توك توك','walk':'مشي'};
var ICSEG={'metro':2,'lrt':2.5,'mono':2,'brt':4,'bus':3,'mini':3,'micro':2.5};
var ICIC={'metro':'🚇','lrt':'🚊','mono':'🚝','brt':'🚌','bus':'🚌','mini':'🚐','micro':'🚐','tuk':'🛺','walk':'🚶'};
function icKey(z,n){return 'i:'+z+'|'+n;}
function zoneOfCity(n){if(!n)return null;if(D.zonemap&&D.zonemap[n])return D.zonemap[n];if(IC[n])return n;return null;}
Object.keys(IC).forEach(function(z){
 var Z=IC[z],st=Z.stops,adj={},ix={};
 st.forEach(function(n){var k=icKey(z,n);ix[norm(n)]=n;ICNODES[k]=1;
  NODES[k]={k:k,n:n,zone:z,type:'ic',c:z};});
 ICIDX[z]=ix;
 (Z.routes||[]).forEach(function(r){
  var m=r[0],lab=r[1]||'',ids=r[2]||[],fare=r[3]||null;
  for(var i=0;i<ids.length-1;i++){
   var a=st[ids[i]],b=st[ids[i+1]];
   if(a===undefined||b===undefined||a===b)continue;
   var ka=icKey(z,a),kb=icKey(z,b),mn=(ids.length===2?15:(ICSEG[m]||3));
   (adj[ka]=adj[ka]||[]).push({a:ka,b:kb,m:m,line:lab,f:fare,min:mn,km:null,src:Z.src,c:'c',zone:z});
   (adj[kb]=adj[kb]||[]).push({a:kb,b:ka,m:m,line:lab,f:fare,min:mn,km:null,src:Z.src,c:'c',zone:z});
  }
 });
 (Z.districts||[]).forEach(function(d){
  var a=d.n,b=d.to;
  if(st.indexOf(a)<0){ix[norm(a)]=a;ICNODES[icKey(z,a)]=1;NODES[icKey(z,a)]={k:icKey(z,a),n:a,zone:z,type:'ic',c:z};}
  if(st.indexOf(b)<0)return;
  var ka=icKey(z,a),kb=icKey(z,b);
  (adj[ka]=adj[ka]||[]).push({a:ka,b:kb,m:'tuk',line:'',f:null,min:8,km:null,src:'access',c:'p',zone:z});
  (adj[kb]=adj[kb]||[]).push({a:kb,b:ka,m:'tuk',line:'',f:null,min:8,km:null,src:'access',c:'p',zone:z});
 });
 ICADJ[z]=adj;
});
Object.keys(D.zonemap||{}).forEach(function(cn){var z=D.zonemap[cn];var c=D.cities.filter(function(x){return x.n===cn;})[0];
 if(!c)return;ZONEGOVS[z]=ZONEGOVS[z]||{};ZONEGOVS[z][c.g]=1;});
function icStopName(z,key){
 var n=NODES[key];if(!n||!ICIDX[z])return null;
 if(n.type==='ic'&&n.zone===z)return n.n;
 if(n.type==='city')return null;
 var nm=norm(n.n);if(ICIDX[z][nm])return ICIDX[z][nm];
 if(nm.length<4)return null;
 var hit=null;
 for(var k in ICIDX[z]){if(ICIDX[z][k].length<4)continue;
  if(k===nm||k.indexOf(nm)>-1){hit=ICIDX[z][k];break;}
  if(nm.indexOf(k)>-1&&!hit)hit=ICIDX[z][k];}
 return hit;
}
function routeIC(z,fromN,toN){
 var adj=ICADJ[z];if(!adj||!fromN||!toN)return null;
 var s=icKey(z,fromN),t=icKey(z,toN);
 if(!adj[s]||!adj[t])return null;
 if(s===t)return {edges:[],min:0};
 var dist={},prev={},done={},pq=[[0,s,'*']];dist[s+'|*']=0;
 var best=null,bc=1e9;
 while(pq.length){
  pq.sort(function(x,y){return x[0]-y[0];});
  var it=pq.shift(),cost=it[0],node=it[1],mode=it[2],key=node+'|'+mode;
  if(done[key])continue;done[key]=1;
  if(node===t&&cost<bc){bc=cost;best=key;}
  if(cost>bc)continue;
  var list=adj[node]||[];
  for(var i=0;i<list.length;i++){
   var e=list[i],sig=e.m+'|'+e.line;
   var w=e.min+(mode!=='*'&&mode!==sig?6:0);
   var nk=e.b+'|'+sig,nc=cost+w;
   if(dist[nk]===undefined||nc<dist[nk]){dist[nk]=nc;prev[nk]={key:key,edge:e};pq.push([nc,e.b,sig]);}
  }
 }
 if(!best)return null;
 var path=[],k=best;
 while(prev[k]){path.unshift(prev[k].edge);k=prev[k].key;}
 var realMin=0;path.forEach(function(e){realMin+=e.min;});
 return {edges:path,min:Math.round(realMin)};
}
function mergeIC(edges){
 var out=[];
 edges.forEach(function(e){
  var last=out[out.length-1];
  if(last&&last.m===e.m&&last.line===e.line&&last.b===e.a){last.b=e.b;last.min+=e.min;last.stops=(last.stops||2)+1;if(e.f&&!last.f)last.f=e.f;}
  else out.push({a:e.a,b:e.b,m:e.m,line:e.line,f:e.f,min:e.min,stops:2,zone:e.zone});
 });
 return out;
}
window.MW={D:D,NODES:NODES,ADJ:ADJ,hav:hav,norm:norm,nearestCity:nearestCity,nearestStation:nearestStation,
 nearestLandmark:nearestLandmark,route:route,lineNumbersFor:lineNumbersFor,money:money,
 IC:IC,ICADJ:ICADJ,ICIDX:ICIDX,ICNODES:ICNODES,ICMODE:ICMODE,ICIC:ICIC,ICSEG:ICSEG,ZONEGOVS:ZONEGOVS,
 zoneOfCity:zoneOfCity,icStopName:icStopName,icKey:icKey,routeIC:routeIC,mergeIC:mergeIC};
})();
/* الواجهة */
(function(){
var MW=window.MW,D=MW.D;
var S={start:null,startLabel:'',dest:null,noTrain:false,route:null,geo:null};
var MODEIC={'micro':'🚐','train':'🚆','tuk':'🛺','walk':'🚶','bus':'🚌'};
var MODEN={'micro':'ميكروباص / سرفيس','train':'قطر','tuk':'توك توك','walk':'مشي','bus':'أتوبيس'};
function el(id){return document.getElementById(id);}
function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function nodeName(k){var n=MW.NODES[k];return n?n.n:k;}
var P=window.PLACES||[],PG=window.PLACE_GOVS||[],PN=null;
var GOVIDX=null;
function govIdx(){if(GOVIDX)return GOVIDX;GOVIDX={};for(var i=0;i<P.length;i++){var g=PG[P[i][1]];
 if(!GOVIDX[g])GOVIDX[g]={s:i,e:i};GOVIDX[g].e=i;}return GOVIDX;}
function normArr(){if(PN)return PN;PN=[];for(var i=0;i<P.length;i++)PN.push(MW.norm(P[i][0]+(P[i][6]?' '+P[i][6]:'')));return PN;}
function score(nm,q){
 if(nm===q)return 100;
 if(nm.indexOf(q)===0)return 85;
 var w=q.split(' ');
 if(w.length>1){var all=true;for(var i=0;i<w.length;i++){if(nm.indexOf(w[i])<0){all=false;break;}}
  if(all)return 78;}
 if(nm.indexOf(' '+q)>-1||nm.indexOf(q+' ')>-1)return 70;
 if(nm.indexOf(q)>-1)return 55;
 return 0;}
function citySearch(q,govFilter){
 var n=MW.norm(q||'');if(!n)return [];
 var out=[];
 D.cities.forEach(function(c){if(govFilter&&c.g!==govFilter)return;
  var sc=score(MW.norm(c.n),n);if(sc>0)out.push({k:'c:'+c.n,t:c.n,s:c.g+' — مدينة/مركز رئيسي',hub:c.n,sc:sc+5,exact:MW.norm(c.n)===n});});
 (D.areas||[]).forEach(function(x){if(govFilter&&x.c!==govFilter)return;
  var sc3=score(MW.norm(x.n),n);if(sc3>0)out.push({k:'a:'+x.n,t:x.n,s:'منطقة جوّه '+x.c,hub:x.c,sc:sc3+2});});
 var nearZone=null;
 [S.start,S.dest].forEach(function(k){var nn=MW.NODES[k];if(nn&&nn.zone)nearZone=nn.zone;});
 Object.keys(MW.IC).forEach(function(z){
  if(govFilter&&!(MW.ZONEGOVS[z]&&MW.ZONEGOVS[z][govFilter]))return;
  var ix=MW.ICIDX[z]||{},boost=(nearZone===z)?14:3,part=0;
  for(var k in ix){
   if(k!==n){if(part>=6)continue;var sc4=score(k,n);if(sc4<60)continue;part++;
    out.push({k:'i:'+z+'|'+ix[k],t:ix[k],s:'🚏 خط داخلي — '+z,hub:z,sc:sc4+boost});}
  }
  if(ix[n])out.push({k:'i:'+z+'|'+ix[n],t:ix[n],s:'🚏 خط داخلي — '+z,hub:z,sc:100+boost+2,exact:true});
 });
 var arr=normArr();
 for(var i=0;i<P.length;i++){
  if(govFilter&&PG[P[i][1]]!==govFilter)continue;
  var sc2=score(arr[i],n);if(sc2<50)continue;
  var h=D.cities[P[i][4]];
  out.push({k:'p:'+P[i][0]+'|'+P[i][1],t:P[i][0],s:PG[P[i][1]]+' — قريبة من '+h.n,hub:h.n,pl:P[i],sc:sc2,exact:MW.norm(P[i][0])===n});
 }
 out.sort(function(x,y){return y.sc-x.sc||x.t.length-y.t.length;});
 var top=out.slice(0,25);
 var byName={};
 top.forEach(function(o){var g=(o.k.charAt(0)==='c')?(D.cities.filter(function(c){return 'c:'+c.n===o.k;})[0]||{}).g:(o.pl?PG[o.pl[1]]:(o.hub||''));
  o.gov=g||'';(byName[MW.norm(o.t)]=byName[MW.norm(o.t)]||{})[g]=1;});
 top.forEach(function(o){if(Object.keys(byName[MW.norm(o.t)]||{}).length>1)
  o.s='⚠️ فيه مكان تاني بنفس الاسم — '+o.s;});
 // استبعاد قرية مكررة بنفس اسم مدينة وقريبة منها
 top=top.filter(function(o){if(o.k.charAt(0)!=='p')return true;
  return !D.cities.some(function(c){return MW.norm(c.n)===MW.norm(o.t)&&MW.hav(c.lat,c.lng,o.pl[2],o.pl[3])<3;});});
 return top;}
function mergeTrain(path){
 var out=[];
 path.forEach(function(e){
  var last=out[out.length-1];
  if(last&&last.m==='train'&&e.m==='train'&&last.b===e.a){last.via=last.via||[];last.via.push(MW.NODES[last.b]?MW.NODES[last.b].n:last.b);last.b=e.b;last.km=Math.round((last.km+e.km)*10)/10;last.min+=e.min;}
  else out.push({a:e.a,b:e.b,m:e.m,f:e.f,s:e.s,c:e.c,km:e.km,min:e.min,note:e.note});
 });
 return out;
}
function renderHome(){
 window.onscroll=null;
 el('app').innerHTML=
 '<div class="card"><h2>انت فين؟</h2>'+
 '<button class="btn" onclick="UI.gps()">📍 حدد مكاني بالـ GPS</button>'+
 '<div class="btnrow"><input type="search" id="qstart" placeholder="أو اكتب مدينتك أو منطقتك" oninput="UI.searchStart()"></div>'+
 '<div id="sstart" class="sugg hidden"></div>'+
 '<div id="startnow" class="muted" style="margin-top:8px"></div></div>'+
 '<div class="card"><h2>رايح فين؟</h2>'+
 '<div class="chips" style="margin:0 0 8px"><button class="chip'+(S.gov?'':' on')+'" onclick="UI.setGov(\'\')">كل المحافظات</button>'+
  PG.map(function(g){return '<button class="chip'+(S.gov===g?' on':'')+'" onclick="UI.setGov(\''+esc(g)+'\')">'+esc(g)+'</button>';}).join('')+'</div>'+
 '<input type="search" id="qdest" placeholder="اكتب اسم المدينة أو القرية" oninput="UI.searchDest()">'+
 '<div id="sdest" class="sugg hidden"></div>'+
 '<div class="chips">'+['أبو حماد','الزقازيق','القاهرة','ديرب نجم','المنصورة','الإسكندرية']
   .map(function(c){return '<button class="chip" onclick="UI.pickDest(\''+c+'\')">'+c+'</button>';}).join('')+'</div>'+
 '<div id="goWrap" style="margin-top:10px;display:none"><button class="btn primary" style="width:100%" onclick="UI.goNow()">شوف المشوار</button></div></div>'+
 '<div class="card" style="padding:10px 14px"><div class="muted" style="font-size:13px">💡 وكمان المشوار جوّه المدن الكبيرة: القاهرة والجيزة والإسكندرية والزقازيق والمنصورة والعاشر من رمضان — من حي لحي بخطوطها الداخلية.</div></div>'+
 '<div id="result"></div>'+
 '<div class="card"><h2>آخر مشاوير</h2><div id="recent" class="muted">لسه مفيش مشاوير.</div></div>';
 showRecent();
 if(S.start)setStartLabel();
 if(S.dest&&el('qdest'))el('qdest').value=nodeName(S.dest);
 updateGoBtn();
}
function startMsg(t){if(el('startnow'))el('startnow').innerHTML=t;}
function updateGoBtn(){
 var w=el('goWrap'); if(!w)return;
 var hasDest=S.dest||((el('qdest')||{}).value||'').trim();
 var hasStart=S.start||((el('qstart')||{}).value||'').trim();
 w.style.display=(hasDest&&hasStart)?'':'none';
}
function resolveStartFromText(){
 var q=((el('qstart')||{}).value||'').trim();
 if(!q)return false;
 var res=citySearch(q);
 if(!res.length)return false;
 var r=res[0];
 if(r.k.charAt(0)==='p'){var pl=r.pl;MW.NODES[r.k]={k:r.k,n:pl[0],type:'place',lat:pl[2],lng:pl[3],c:r.hub};
  S.start=r.k;S.startLabel=pl[0]+' — '+PG[pl[1]];}
 else{S.start=r.k;S.startLabel=r.t;}
 S.geo=null;S.lm=null;setStartLabel();return true;
}
function resolveDestFromText(){
 var q=((el('qdest')||{}).value||'').trim();
 if(!q)return false;
 var res=citySearch(q,S.gov);
 if(!res.length)return false;
 var r=res[0];
 if(r.k.charAt(0)==='p'){var pl=r.pl;MW.NODES[r.k]={k:r.k,n:pl[0],type:'place',lat:pl[2],lng:pl[3],c:r.hub};
  S.dest=r.k;S.destPl=pl;}
 else{S.dest=r.k;S.destPl=null;}
 return true;
}
function goNow(){
 if(!S.start&&!resolveStartFromText()){
  startMsg('مش لاقي المكان ده، جرّب اسم تاني.');
  el('result').innerHTML='';
  return;
 }
 if(!S.dest&&!resolveDestFromText()){
  el('result').innerHTML='<div class="card"><p class="muted">مش لاقي المكان ده، جرّب اسم تاني.</p></div>';
  return;
 }
 go();
}
function toast(msg){
 var t=document.getElementById('mw-toast');
 if(!t){t=document.createElement('div');t.id='mw-toast';document.body.appendChild(t);}
 t.textContent=msg;
 t.style.cssText='position:fixed;bottom:88px;left:50%;transform:translateX(-50%);background:#7fe6d6;color:#0b1a18;'+
  'font-weight:800;font-size:14px;padding:11px 20px;border-radius:12px;z-index:99;box-shadow:0 8px 24px rgba(0,0,0,.45)';
 clearTimeout(t._h);t._h=setTimeout(function(){if(t)t.remove();},2400);
}
function setStartLabel(){var t='انت في: '+S.startLabel;if(S.geo)t+=' — '+S.geo;
 if(el('startnow'))el('startnow').innerHTML=t;}
function showRecent(){
 var list=[];try{list=JSON.parse(localStorage.getItem('mw_recent')||'[]');}catch(e){}
 if(!list.length)return;
 el('recent').innerHTML=list.map(function(r,i){
  return '<div class="lineItem"><b>'+esc(r.from)+' ← '+esc(r.to)+'</b><p>'+esc(r.sum||'')+
  ' <a href="#" onclick="UI.replay('+i+');return false" style="color:#7fe6d6">افتح تاني</a></p></div>';
 }).join('');
}
function saveRecent(rec){
 var list=[];try{list=JSON.parse(localStorage.getItem('mw_recent')||'[]');}catch(e){}
 list=list.filter(function(x){return !(x.from===rec.from&&x.to===rec.to);});
 list.unshift(rec);localStorage.setItem('mw_recent',JSON.stringify(list.slice(0,8)));
}
function searchStart(){
 var q=el('qstart').value,res=citySearch(q),box=el('sstart');
 updateGoBtn();
 if(!res.length){
  box.classList.add('hidden');
  el('result').innerHTML='';
  startMsg(q.trim()?'مش لاقي المكان ده، جرّب اسم تاني.':'');
  S.start=null;
  return;
 }
 if(res.length===1){pickStartObj(0);return;}
 box.classList.remove('hidden');
 S._resS=res;
 box.innerHTML=res.map(function(c,i){return '<button onclick="UI.pickStartObj('+i+')">'+esc(c.t)+'<small>'+esc(c.s)+'</small></button>';}).join('');
}
function searchDest(){
 var q=el('qdest').value,res=citySearch(q,S.gov),box=el('sdest');
 updateGoBtn();
 if(!res.length){
  box.classList.add('hidden');
  el('result').innerHTML='';
  box.innerHTML='<div class="muted" style="padding:6px 2px">مش لاقي المكان ده، جرّب اسم تاني.</div>';
  box.classList.remove('hidden');
  S.dest=null;S.destPl=null;
  return;
 }
 if(res.length===1){pickDestObj(0);return;}
 box.classList.remove('hidden');
 S._res=res;
 box.innerHTML=res.map(function(c,i){return '<button onclick="UI.pickDestObj('+i+')">'+esc(c.t)+'<small>'+esc(c.s)+'</small></button>';}).join('');
}
function pickStartObj(i){
 var r=S._resS&&S._resS[i];if(!r)return;
 el('sstart').classList.add('hidden');el('qstart').value=r.t;
 if(r.k.charAt(0)==='p'){var pl=r.pl;MW.NODES[r.k]={k:r.k,n:pl[0],type:'place',lat:pl[2],lng:pl[3],c:r.hub};
  S.start=r.k;S.startLabel=pl[0]+' — '+PG[pl[1]];S.geo=null;S.lm=null;}
 else{S.start=r.k;S.startLabel=r.t;S.geo=null;S.lm=null;}
 setStartLabel();go();
}
function pickStart(name){
 S.start='c:'+name;S.startLabel=name;S.geo=null;S.lm=null;
 el('sstart').classList.add('hidden');el('qstart').value=name;setStartLabel();go();
}
function pickDest(name){
 S.dest='c:'+name;S.destPl=null;S.pick=0;S.route=null;S.opts=[];el('sdest').classList.add('hidden');el('qdest').value=name;go();
}
function pickDestObj(i){
 var r=S._res&&S._res[i];if(!r)return;
 el('sdest').classList.add('hidden');el('qdest').value=r.t;
 if(r.k.charAt(0)==='p'){
  var pl=r.pl;MW.NODES[r.k]={k:r.k,n:pl[0],type:'place',lat:pl[2],lng:pl[3],c:r.hub};
  S.dest=r.k;S.destPl=pl;
 }else{S.dest=r.k;S.destPl=null;}
 S.pick=0;S.route=null;S.opts=[];go();
}
function gps(){
 if(!navigator.geolocation){alert('المتصفح مش بيدعم تحديد الموقع');return;}
 el('startnow').innerHTML='<span class="spin"></span> بحدد مكانك…';
 navigator.geolocation.getCurrentPosition(function(p){
  var lat=p.coords.latitude,lng=p.coords.longitude;
  S.geo=Math.round(lat*1000)/1000+','+Math.round(lng*1000)/1000;
  var st=MW.nearestStation(lat,lng,4),ci=MW.nearestCity(lat,lng),lm=MW.nearestLandmark(lat,lng,3);
  if(st&&ci.km>st.km*0+0&&st.km<=Math.max(3,ci.km)){S.start='s:'+st.st.n;S.startLabel='قريب من '+st.st.n+' ('+st.km.toFixed(1)+' كم)';S.lm=null;}
  else {S.start='c:'+ci.city.n;S.startLabel=ci.city.n+' (أقرب نقطة معروفة، '+ci.km.toFixed(0)+' كم)';S.lm=null;}
  if(lm&&lm.km<1.2&&MW.norm(ci.city.n).indexOf('العاشر')>-1){S.lm=lm.lm;S.startLabel='قريب من '+lm.lm.n+' — العاشر من رمضان ('+Math.round(lm.km*1000)+' م)';}
  var pl=nearestPlace(lat,lng,2.5);
  if(pl&&!S.lm){S.startLabel=S.startLabel+' — أقرب مكان مسجّل: '+pl.pl[0]+' ('+PG[pl.pl[1]]+')';}
  setStartLabel();go();
 },function(err){el('startnow').innerHTML='معرفتش آخد موقعك. اسمح بالموقع من إعدادات المتصفح أو اكتب مدينتك فوق.';},
 {enableHighAccuracy:true,timeout:12000,maximumAge:60000});
}
function go(){
 if(!S.start||!S.dest)return;
 var sc=(MW.NODES[S.start]||{}), dc=(MW.NODES[S.dest]||{});
 var startHub=sc.type==='city'?sc.n:(sc.c||sc.n);
 var destHub=dc.type==='place'?dc.c:dc.n;
 var destKey=S.destPl?'c:'+destHub:S.dest;
 var startKey=S.startPl?'c:'+startHub:S.start;
 var scity=startHub, dcity=destHub;
 var zs=MW.zoneOfCity(sc.type==='ic'?sc.zone:scity), zd=MW.zoneOfCity(dc.type==='ic'?dc.zone:dcity);
 if(zs&&zd&&zs===zd){goIntra(zs);return;}
 function zoneCity(z){if(D.cities.some(function(c){return c.n===z;}))return z;return 'القاهرة';}
 if(sc.type==='ic')startKey='c:'+zoneCity(sc.zone);
 if(dc.type==='ic')destKey='c:'+zoneCity(dc.zone);
 if(scity===dcity){
  el('result').innerHTML='<div class="card"><h2>انت رايح مكان جوّه '+esc(dcity)+'</h2>'+
   '<p class="muted">مفيش خط بين المدن هنا. المشوار جوّه المدينة بمواصلات داخلية أو توك توك — اسأل في الموقف.</p></div>';
  return;
 }
 var rAll=MW.route(startKey,destKey,{});
 var rTr=MW.route(startKey,destKey,{prefer:'train'});
 var rMb=MW.route(startKey,destKey,{prefer:'micro'});
 function sig(r){return r?r.edges.map(function(e){return e.m;}).join('>'):'';}
 S.opts=[];
 if(rAll)S.opts.push({r:rAll,t:'الأنسب (أسرع)',why:'أقل وقت إجمالي'});
 if(rTr&&sig(rTr)!==sig(rAll)&&rTr.edges.some(function(e){return e.m==='train';}))
   S.opts.push({r:rTr,t:'بالقطر',why:'مريح وأرخص عادة، بس لازم تلتزم بمواعيد المحطة'});
 if(rMb&&sig(rMb)!==sig(rAll)&&sig(rMb)!==sig(rTr))
   S.opts.push({r:rMb,t:'بالميكروباص',why:'بيتحرك أول ما يتملى، من غير مواعيد'});
 if(!S.opts.length){S.opts.push({r:null,t:'',why:''});}
 S.pick=S.pick||0;if(S.pick>=S.opts.length)S.pick=0;
 var r=S.opts[S.pick].r;
 var box=el('result');
 if(!r){box.innerHTML='<div class="card"><h2>مفيش مسار معروف</h2><p class="muted">مفيش بيانات معلنة توصل '+esc(nodeName(S.dest))+' من هنا. جرّب تروح موقف العاصمة الأول (اكتب اسم المحافظة) أو غيّر مكان البداية.</p></div>';return;}
 r.edges=mergeTrain(r.edges);
 if(S.destPl){var pk=S.dest,pl=S.destPl;
  var km=MW.hav(MW.NODES[destKey].lat,MW.NODES[destKey].lng,pl[2],pl[3]);
  r.edges.push({a:destKey,b:pk,m:km<=3?'tuk':'micro',f:null,s:'local',c:'p',km:Math.round(km*10)/10,min:Math.max(8,Math.round(km/(km<=3?18:45)*60)),note:'من موقف '+destHub+' لـ '+pl[0]+' — أكّد العربية من الموقف'});}
 S.route=r;renderRoute(r);
 var total=r.edges.reduce(function(s,e){return s+(e.f||0);},0);
 saveRecent({from:nodeName(S.start),to:nodeName(S.dest),sum:Math.round(r.min)+' دقيقة'+(total?' — '+MW.money(total):'')});
 if(el('recent'))showRecent();
}
function goIntra(z){
 var Z=MW.IC[z]||{},hub=Z.hub;
 var fromN=MW.icStopName(z,S.start),toN=MW.icStopName(z,S.dest);
 var pre=false,post=false;
 var r=(fromN&&toN)?MW.routeIC(z,fromN,toN):null;
 if(r&&r.edges&&r.edges.length){r.edges=MW.mergeIC(r.edges);renderIntra(z,fromN,toN,r,false,false);return;}
 var fb=MW.route(S.start,S.dest,{});
 if(fb&&fb.edges&&fb.edges.length){fb.edges=mergeTrain(fb.edges);S.route=fb;S.opts=[];S.pick=0;renderRoute(fb);return;}
 if(!fromN&&hub){fromN=hub;pre=true;}
 if(!toN&&hub){toN=hub;post=true;}
 r=(fromN&&toN)?MW.routeIC(z,fromN,toN):null;
 if(r&&r.edges&&r.edges.length)r.edges=MW.mergeIC(r.edges);
 if(!r||(!r.edges.length&&fromN!==toN)){
  var hasLines=(Z.routes||[]).length>0;
  el('result').innerHTML='<div class="card"><h2>مفيش خط موثّق جوّه '+esc(z)+'</h2>'+
   '<p class="muted">'+(hasLines?'في '+esc(z)+' عندنا '+Z.routes.length+' خط داخلي موثّق، بس مفيش منهم خط بيوصل '+esc(nodeName(S.start))+' بـ '+esc(nodeName(S.dest))+' على طول.':'خطوط السرفيس الداخلية في '+esc(z)+' مش منشورة على النت، فمش هنخترعها.')+'</p>'+
   (hub?'<p class="muted">أقرب مخرج: روح <b>'+esc(hub)+'</b> بتوك توك أو ميكروباص من عندك (تقديري)، ومنه تسأل على أي عربية رايحة ناحيتك.</p>':'')+
   '</div>';
  return;
 }
 renderIntra(z,fromN,toN,r,pre,post);
}
function icLineLabel(e){
 if(e.line)return e.line;
 return MW.ICMODE[e.m]||'عربية';
}
function renderIntra(z,fromN,toN,r,pre,post){
 var Z=MW.IC[z]||{};
 var legs=r.edges||[];
 var fare=0,hasFare=false;
 legs.forEach(function(e){if(e.f){fare+=e.f;hasFare=true;}});
 var vehicles=legs.length+(pre?1:0)+(post?1:0);
 var extra=(pre?10:0)+(post?10:0);
 var startName=pre?nodeName(S.start):fromN;
 var srcs={};(Z.src?srcs[Z.src]=1:0);
 var h='<div class="card"><h2>المشوار جوّه '+esc(z)+': من '+esc(startName)+' لـ '+esc(post?nodeName(S.dest):toN)+'</h2>'+
  '<div class="sum"><div class="box"><b>'+Math.round(r.min+extra)+'</b><span>دقيقة (تقديري)</span></div>'+
  '<div class="box"><b>'+vehicles+'</b><span>مركبة</span></div>'+
  '<div class="box"><b>'+(hasFare?MW.money(fare):'—')+'</b><span>'+(hasFare?'أجرة معروفة':'الأجرة مش معلنة')+'</span></div></div>'+
  '<p class="muted" style="margin-top:8px">دي خطوط جوّه المدينة (مش بين المدن). الوقت محسوب بعدد المحطات ومتوسط الزمن، فخُده تقديري.</p></div>';
 var body='';
 if(pre){body+='<div class="leg"><div class="ic">🛺</div><div class="bd"><div class="t">من '+esc(nodeName(S.start))+' لموقف '+esc(fromN)+'</div>'+
  '<div class="d">توك توك أو ميكروباص — تقديري، أكّد من السواق</div><div class="meta"><span class="tag warn">تقديري</span></div></div></div>';}
 legs.forEach(function(e){
  var a=nodeName(e.a),b=nodeName(e.b);
  var t='اركب '+esc(icLineLabel(e))+' من '+esc(a)+' لـ '+esc(b);
  var d=(e.stops&&e.stops>2?'حوالي '+(e.stops-1)+' محطة/موقف على الخط':'مشوار قصير على نفس الخط');
  var tags='<span class="tag">'+(MW.ICMODE[e.m]||'')+'</span>';
  tags+=e.f?'<span class="tag fare">'+MW.money(e.f)+'</span>':'<span class="tag">الأجرة مش معلنة</span>';
  tags+=e.c==='p'?'<span class="tag warn">تقديري</span>':'<span class="tag ok">من مصدر</span>';
  body+='<div class="leg"><div class="ic">'+(MW.ICIC[e.m]||'🚐')+'</div><div class="bd"><div class="t">'+t+'</div>'+
   '<div class="d">'+esc(d)+'</div><div class="meta">'+tags+'</div></div></div>';
 });
 if(post){body+='<div class="leg"><div class="ic">🛺</div><div class="bd"><div class="t">من موقف '+esc(toN)+' لـ '+esc(nodeName(S.dest))+'</div>'+
  '<div class="d">توك توك أو ميكروباص — تقديري، أكّد من السواق</div><div class="meta"><span class="tag warn">تقديري</span></div></div></div>';}
 var arrive='<div class="leg"><div class="ic">🏁</div><div class="bd"><div class="t">وصلت '+esc(post?nodeName(S.dest):toN)+'</div>'+
  '<div class="d">'+esc(z)+'</div></div></div>';
 var srcList=Object.keys(srcs).filter(function(k){return D.sources[k]&&D.sources[k].u;})
  .map(function(k){return '<a href="'+D.sources[k].u+'" target="_blank" rel="noopener">'+esc(D.sources[k].t)+'</a>';}).join('');
 el('result').innerHTML=h+'<div class="card">'+body+arrive+'</div>'+
  (srcList?'<div class="card srcs"><h2>المصادر</h2>'+srcList+'</div>':'')+
  '<div class="card"><button class="btn ghost" onclick="UI.copy()">انسخ خطوات المشوار</button></div>';
 S.route={edges:legs,min:r.min+extra,ic:z};
 saveRecent({from:startName,to:(post?nodeName(S.dest):toN),sum:Math.round(r.min+extra)+' دقيقة'+(hasFare?' — '+MW.money(fare):'')});
 if(el('recent'))showRecent();
 el('result').scrollIntoView({behavior:'smooth',block:'start'});
}
function legText(e){
 var a=nodeName(e.a),b=nodeName(e.b),A=MW.NODES[e.a];
 if(e.zone&&e.m!=='tuk'&&e.m!=='walk'){
  return {t:'اركب '+icLineLabel(e)+' من '+a+' لـ '+b,d:(MW.ICMODE[e.m]||'')+' — '+(e.stops&&e.stops>2?((e.stops-1)+' محطة/موقف'):'مشوار قصير')};
 }
 if(e.m==='walk')return {t:'امشي لـ '+b,d:'حوالي '+Math.round(e.km*1000)+' متر'};
 if(e.m==='tuk')return {t:'توك توك / مشي لـ '+b,d:(e.km?('حوالي '+e.km+' كم — '+a):('من '+a+' — تقديري'))};
 if(e.m==='train'){var via=e.via&&e.via.length?' — بيعدي بـ: '+e.via.join('، '):'';
  return {t:'اركب القطر لـ '+b,d:'من محطة القطارات في '+a+' — '+e.km+' كم'+via+' (راجع المواعيد في المحطة)'};}
 if(e.m==='micro'){
  var B=MW.NODES[e.b];
  var t=A&&A.type==='station'?'اركب ميكروباص من '+a:'اركب ميكروباص لـ '+b;
  var d=A&&A.type==='station'?'لـ '+b:'من موقف '+a;
  if(B&&B.type==='station')d='لـ '+b;
  return {t:t,d:d+(e.km?' — '+e.km+' كم':'')};}
 return {t:'اركب '+MODEN[e.m]+' لـ '+b,d:a};
}
function mapLink(k){var n=MW.NODES[k];if(!n)return '';
 if(!n.lat)return '<a class="tag" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(n.n+(n.zone?' '+n.zone:''))+'" data-src="google">📍 على الخريطة</a>';
 return '<a class="tag" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat='+n.lat+'&mlon='+n.lng+'#map=17/'+n.lat+'/'+n.lng+'">📍 مكانها على الخريطة</a>';}
function renderRoute(r){
 var legs=r.edges,total=r.edges.reduce(function(s,e){return s+(e.f||0);},0);
 var hasFare=r.edges.some(function(e){return e.f;});
 var unsure=r.edges.filter(function(e){return e.c==='p';});
 var srcs={};r.edges.forEach(function(e){srcs[e.s]=1;});
 var extra=S.lm?15:0;
 var startName=S.lm?S.lm.n:nodeName(S.start);
 var urlq='?from='+encodeURIComponent(nodeName(S.start))+'&to='+encodeURIComponent(nodeName(S.dest));
 try{history.replaceState(null,'',urlq);}catch(e){}
 var cmp='';
 if(S.opts&&S.opts.length>1){cmp='<div class="card"><h2>قدامك أكتر من طريقة — اختار</h2>'+
  S.opts.map(function(o,i){var rr=o.r;var f=rr.edges.reduce(function(s,e){return s+(e.f||0);},0);
   return '<div class="lineItem" onclick="UI.pickOpt('+i+')" style="cursor:pointer"><b>'+(i===S.pick?'✔ ':'')+esc(o.t)+'</b>'+
   '<p>'+Math.round(rr.min)+' دقيقة · '+rr.edges.filter(function(e){return e.m!=='walk';}).length+' مركبة · '+(f?MW.money(f):'أجرة مش معلنة')+' — '+esc(o.why)+'</p></div>';}).join('')+'</div>';}
 var head='<div class="card"><h2>المشوار من '+esc(startName)+' لـ '+esc(nodeName(S.dest))+'</h2>'+
  '<div class="muted" style="margin-bottom:6px">رايح: <b>'+esc(nodeName(S.dest))+'</b> · <a href="#" style="color:#7fe6d6" onclick="UI.clearDest();return false">تغيير الوجهة</a></div>'+
  '<div class="sum"><div class="box"><b>'+Math.round(r.min+extra)+'</b><span>دقيقة (تقديري)</span></div>'+
  '<div class="box"><b>'+(legs.filter(function(e){return e.m!=='walk';}).length+(S.lm?1:0))+'</b><span>مركبة</span></div>'+
  '<div class="box"><b>'+(hasFare?MW.money(total):'—')+'</b><span>'+(hasFare?'أجرة معروفة':'الأجرة مش معلنة')+'</span></div></div>';
 if(unsure.length)head+='<div class="warnbox">⚠️ فيه '+unsure.length+' خطوة من المسار ده مش متأكد منها ١٠٠٪ (مش لاقي مصدر منشور ليها). اسأل في الموقف قبل ما تتحرك، وممكن تسأل على بديل من نفس المكان.</div>';
 var startLeg='';
 if(S.lm){
  var lns=MW.lineNumbersFor(S.lm.n);
  startLeg='<div class="leg"><div class="ic">🚐</div><div class="bd"><div class="t">من '+esc(S.lm.n)+': اركب سرفيس داخلي لـ الموقف الجديد</div>'+
   '<div class="d">'+(lns.length?'الخطوط اللي بتعدي من هنا: '+lns.join(' / '):'اسأل السواق على خط الموقف الجديد')+' — العاشر من رمضان</div>'+
   '<div class="meta"><span class="tag">داخلي</span></div></div></div>';
 }
 var body=legs.map(function(e,i){
  var x=legText(e);
  var tags='<span class="tag">'+(MODEN[e.m]||'')+'</span>';
  tags+= e.f?'<span class="tag fare">'+MW.money(e.f)+'</span>':'<span class="tag">الأجرة مش معلنة</span>';
  tags+= e.c==='p'?'<span class="tag warn">مش متأكد</span>':'<span class="tag ok">من مصدر</span>';
  tags+=mapLink(e.a);
  if(MW.NODES[e.a]&&MW.NODES[e.a].type==='station')tags+='<a class="tag" style="text-decoration:none;cursor:pointer" onclick="UI.station(\''+e.a+'\')">كل وجهات الموقف</a>';
  return '<div class="leg"><div class="ic">'+(MODEIC[e.m]||'•')+'</div><div class="bd">'+
   '<div class="t">'+esc(x.t)+'</div><div class="d">'+esc(x.d)+'</div><div class="meta">'+tags+'</div></div></div>';
 }).join('');
 var notes=r.edges.filter(function(e){return e.note;}).map(function(e){return '<div class="muted">• '+esc(e.note)+'</div>';}).join('');
 var srcList=Object.keys(srcs).filter(function(k){return D.sources[k]&&D.sources[k].u;})
  .map(function(k){return '<a href="'+D.sources[k].u+'" target="_blank" rel="noopener">'+esc(D.sources[k].t)+'</a>';}).join('');
 var arrive='<div class="leg"><div class="ic">🏁</div><div class="bd"><div class="t">وصلت '+esc(nodeName(S.dest))+'</div>'+
  '<div class="d">تنزل في موقف '+esc(nodeName(S.dest))+'، ومنه توك توك أو مشي لعنوانك</div></div></div>';
 el('result').innerHTML=cmp+head+'<div class="card">'+startLeg+body+arrive+
  (notes?'<div style="margin-top:10px">'+notes+'</div>':'')+'</div>'+
  (srcList?'<div class="card srcs"><h2>المصادر</h2>'+srcList+'</div>':'')+
  '<div class="card"><button class="btn ghost" onclick="UI.copy()">انسخ خطوات المشوار</button></div>';
 el('result').scrollIntoView({behavior:'smooth',block:'start'});
}
function copyRoute(){
 if(!S.route)return;
 var txt='مشوارك: '+nodeName(S.start)+' → '+nodeName(S.dest)+'\n';
 S.route.edges.forEach(function(e){var x=legText(e);txt+='- '+x.t+' ('+x.d+')\n';});
 txt+='الوقت التقديري: '+Math.round(S.route.min)+' دقيقة';
 function ok(){toast('اتنسخ ✓');}
 function fallback(quiet){
  try{
   var ta=document.createElement('textarea');ta.value=txt;ta.setAttribute('readonly','');
   ta.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.appendChild(ta);
   ta.select();ta.setSelectionRange(0,txt.length);
   var done=document.execCommand('copy');ta.remove();
   if(done)return true;
  }catch(e){}
  if(!quiet)toast('مش قادر أنسخ — اختار النص وانسخه بإيدك');
  return false;
 }
 if(fallback(true)){ok();return;}
 if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(ok,fallback);}
 else fallback();
}
function buildGovList(g,q){
 var n=MW.norm(q||'');
 var cities=D.cities.filter(function(c){return c.g===g&&(!n||MW.norm(c.n).indexOf(n)>-1);})
   .map(function(c){return {t:c.n,kind:'city',sub:'مدينة / مركز'};});
 var gi=govIdx()[g],out=[];
 if(gi){var arr=normArr();
  for(var i=gi.s;i<=gi.e;i++){if(n&&arr[i].indexOf(n)<0)continue;
   var pl=P[i];out.push({t:pl[0],kind:'place',pl:pl,sub:'قريبة من '+D.cities[pl[4]].n+' · '+pl[5]+' كم'});}}
 S.govList=cities.concat(out);S.shown=0;
 var box=el('govlist');box.innerHTML='';
 el('govcount').textContent=S.govList.length.toLocaleString('ar-EG')+' وجهة في '+g;
 moreGov();
}
function moreGov(){
 if(!S.govList)return;
 var end=Math.min(S.govList.length,S.shown+80),box=el('govlist'),h='';
 for(var i=S.shown;i<end;i++){var it=S.govList[i];
  h+='<button class="rowItem" onclick="UI.govPick('+i+')"><b>'+esc(it.t)+'</b><small>'+esc(it.sub)+'</small></button>';}
 box.insertAdjacentHTML('beforeend',h);S.shown=end;
 if(S.shown>=S.govList.length){var m=el('govmore');if(m)m.remove();}
}
function renderGov(g){
 var gi=govIdx()[g],cnt=gi?(gi.e-gi.s+1):0;
 var cities=D.cities.filter(function(c){return c.g===g;}).length;
 el('app').innerHTML='<div class="card"><button class="btn ghost" style="width:auto;padding:8px 14px" onclick="UI.setGov(\'\')">→ رجوع</button>'+
  '<h2 style="margin-top:10px">'+esc(g)+'</h2><p class="muted">'+cities+' مدينة/مركز + '+cnt.toLocaleString('ar-EG')+' قرية وبلدة</p>'+
  '<input type="search" id="gq" placeholder="دوّر جوه '+esc(g)+'" oninput="UI.govFilter()">'+
  '<div class="muted" id="govcount" style="margin-top:8px"></div></div>'+
  '<div class="card" id="govlist"></div><div class="card" id="govmore" style="text-align:center"><button class="btn ghost" onclick="UI.moreGov()">عرض المزيد</button></div>';
 window.onscroll=function(){var b=el('govmore');if(!b)return;
  if(window.innerHeight+window.scrollY>document.body.offsetHeight-400)moreGov();};
 buildGovList(g,'');
}
function renderStation(key){
 var n=MW.NODES[key];if(!n)return;
 var list=(MW.ADJ[key]||[]).map(function(e){var t=MW.NODES[e.b]||{};
  return {n:t.n||e.b,km:e.km,f:e.f,c:e.c,m:e.m,k:e.b};})
  .filter(function(x){return x.m!=='walk';})
  .sort(function(x,y){return x.km-y.km;});
 S.stList=list;S.stKey=key;
 el('app').innerHTML='<div class="card"><button class="btn ghost" style="width:auto;padding:8px 14px" onclick="UI.tab(\'route\')">→ رجوع</button>'+
  '<h2 style="margin-top:10px">'+esc(n.n)+'</h2>'+
  (n.note?'<p class="muted">'+esc(n.note)+'</p>':'')+
  '<a class="tag" target="_blank" rel="noopener" style="text-decoration:none" href="https://www.openstreetmap.org/?mlat='+n.lat+'&mlon='+n.lng+'#map=17/'+n.lat+'/'+n.lng+'">📍 مكان الموقف على الخريطة</a>'+
  '<input type="search" id="stq" style="margin-top:10px" placeholder="دوّر في وجهات الموقف" oninput="UI.stFilter()">'+
  '<div class="muted" id="stcount" style="margin-top:8px"></div></div><div class="card" id="stlist"></div>';
 drawSt('');
}
function drawSt(q){
 var n=MW.norm(q||''),h='',c=0;
 (S.stList||[]).forEach(function(x){
  if(n&&MW.norm(x.n).indexOf(n)<0)return;c++;
  h+='<button class="rowItem" onclick="UI.goFromStation(\''+esc(x.k).replace(/'/g,'')+'\')"><b>'+esc(x.n)+'</b><small>'+x.km+' كم'+
   (x.f?' · '+MW.money(x.f):'')+' · '+(x.c==='p'?'مش متأكد':'من مصدر')+'</small></button>';});
 el('stlist').innerHTML=h||'<p class="muted">مفيش وجهة مطابقة.</p>';
 el('stcount').innerHTML=c+' وجهة مباشرة معروفة من الموقف ده. <b>الموقف ده بيروح أماكن أكتر — دي اللي عندنا مصدر بيها.</b>';
}
function renderLines(){
 var zs=Object.keys(D.intracity||{});
 var h='<div class="card"><h2>الخطوط الداخلية للمدن</h2>'+
 '<p class="muted">دي خطوط جوّه المدن (مش بين المدن). القاهرة الكبرى والإسكندرية من قاعدة خطوط منشورة، والعاشر من رمضان من دليل السرفيس الداخلي، والمنصورة من إعلانات المحافظة. أي مدينة خطوطها مش منشورة مش بنخترع لها خطوط.</p>'+
 '<input type="search" id="lq" placeholder="دوّر على خط أو موقف جوه المدن" oninput="UI.lineFilter()"></div>';
 zs.forEach(function(z){var Z=D.intracity[z];
  h+='<div class="card" style="padding:10px 14px"><b>'+esc(z)+'</b><div class="muted" style="font-size:13px">'+
   ((Z.routes||[]).length?Z.routes.length+' خط داخلي · ':'')+Z.stops.length+' موقف/محطة'+(Z.hub?' · الرئيسي: '+esc(Z.hub):'')+
   ((Z.routes||[]).length?'':' — الخطوط الداخلية هنا مش منشورة، فبنقولها بصراحة')+'</div></div>';});
 h+='<div class="card" id="llist"></div>';
 el('app').innerHTML=h;
 S.linesList=[];
 zs.forEach(function(z){var Z=D.intracity[z];(Z.routes||[]).forEach(function(r){
  S.linesList.push({z:z,m:r[0],lab:r[1]||'',f:r[3]||null,stops:r[2].map(function(i){return Z.stops[i];})});});});
 drawLines('');
}
function drawLines(q){
 var n=MW.norm(q||''),out='',c=0;
 for(var i=0;i<(S.linesList||[]).length&&c<30;i++){
  var L=S.linesList[i];
  if(n&&MW.norm(L.lab+' '+L.z+' '+L.stops.join(' ')).indexOf(n)<0)continue;
  c++;
  out+='<div class="lineItem"><b>'+esc(L.z)+' — '+esc(L.lab||MW.ICMODE[L.m]||'خط')+'</b><p>'+esc(L.stops.slice(0,14).join(' ← '))+(L.stops.length>14?' …':'')+'</p></div>';
 }
 el('llist').innerHTML=(c?'<div class="muted" style="margin-bottom:8px">'+c+' خط'+(c>=30?' (الأول ٣٠)':'')+'</div>':'<p class="muted">مفيش خط مطابق. جرّب اسم موقف أو رقم خط.</p>')+out;
}
function renderCover(){
 var byGov={};D.cities.forEach(function(c){(byGov[c.g]=byGov[c.g]||[]).push(c);});
 var rows=Object.keys(byGov).sort().map(function(g){
  return '<div class="lineItem"><b>'+esc(g)+'</b><p>'+byGov[g].map(function(c){return esc(c.n);}).join(' · ')+'</p></div>';}).join('');
 var srcs=Object.keys(D.sources).filter(function(k){return D.sources[k].u;})
  .map(function(k){return '<a href="'+D.sources[k].u+'" target="_blank" rel="noopener">'+esc(D.sources[k].t)+'</a>';}).join('');
 el('app').innerHTML='<div class="card"><h2>التغطية</h2><p class="muted">'+(D.cities.length+P.length).toLocaleString('ar-EG')+' وجهة ('+D.cities.length+' مدينة ومركز + '+P.length.toLocaleString('ar-EG')+' قرية وبلدة) في '+Object.keys(byGov).length+' محافظة، و'+D.stations.length+' موقف.'+
  (Object.keys(D.intracity||{}).length?' ومعاهم خطوط جوّه المدن: '+Object.keys(D.intracity).map(function(z){return esc(z)+' ('+((D.intracity[z].routes||[]).length||0)+' خط)';}).join(' · ')+'.':'')+
  ' الخطوط المتأكد منها بس هي اللي بتتحسب من غير علامة، وأي خطوة من غير مصدر بتظهر بـ«مش متأكد» أو «تقديري».</p></div>'+
 '<div class="card">'+rows+'</div><div class="card srcs"><h2>المصادر</h2>'+srcs+'</div>';
}
function nearestPlace(lat,lng,maxKm){var best=null,bd=maxKm||3;for(var i=0;i<P.length;i++){
 var d=MW.hav(lat,lng,P[i][2],P[i][3]);if(d<bd){bd=d;best=P[i];}}
 return best?{pl:best,km:bd}:null;}
window.UI={
 setGov:function(g){S.gov=g||'';if(g)renderGov(g);else renderHome();},
 govPick:function(i){var it=S.govList&&S.govList[i];if(!it)return;
  if(it.kind==='city'){S.dest='c:'+it.t;S.destPl=null;}
  else{var pl=it.pl;MW.NODES['p:'+pl[0]+'|'+pl[1]]={k:'p:'+pl[0]+'|'+pl[1],n:pl[0],type:'place',lat:pl[2],lng:pl[3],c:D.cities[pl[4]].n};
   S.dest='p:'+pl[0]+'|'+pl[1];S.destPl=pl;}
  S.pick=0;renderHome();if(el('qdest'))el('qdest').value=it.t;
  if(!S.start){if(el('startnow'))el('startnow').innerHTML='اختار مكانك الأول (GPS أو اكتب مدينتك) وأنا هجيبلك الطريق لـ '+esc(it.t);window.scrollTo({top:0,behavior:'smooth'});return;}
  go();},
 govFilter:function(){var q=el('gq').value;buildGovList(S.gov,q);},
 pickDestObj:pickDestObj,pickStartObj:pickStartObj,moreGov:moreGov,goNow:goNow,toast:toast,
 tab:function(t){
  ['route','lines','cover'].forEach(function(x){var b=el('tab-'+x);if(b)b.className=(x===t?'on':'');});
  if(t==='route')renderHome();else if(t==='lines')renderLines();else renderCover();
 },
 gps:gps,pickStart:pickStart,pickDest:pickDest,searchStart:searchStart,searchDest:searchDest,
 clearDest:function(){S.dest=null;S.destPl=null;S.opts=[];S.route=null;S.pick=0;
  if(el('result'))el('result').innerHTML='';if(el('qdest')){el('qdest').value='';el('qdest').focus();}},
 station:function(k){renderStation(k);},
 stFilter:function(){drawSt(el('stq').value);},
 goFromStation:function(k){S.dest=k;S.destPl=null;S.pick=0;S.opts=[];UI.tab('route');if(S.start)go();},
 pickOpt:function(i){S.pick=i;S.route=S.opts[i].r;renderRoute(S.opts[i].r);},
 lineFilter:function(){drawLines(el('lq').value);},
 copy:copyRoute,replay:function(i){
  var list=JSON.parse(localStorage.getItem('mw_recent')||'[]'),r=list[i];if(!r)return;
  S.destPl=null;S.pick=0;S.route=null;S.opts=[];
  var fc=D.cities.filter(function(c){return c.n===r.from;})[0];
  if(fc){S.start='c:'+fc.n;S.startLabel=fc.n;S.geo=null;}
  else{var sk=icFind(r.from);if(sk){S.start=sk;S.startLabel=r.from;S.geo=null;}}
  var dc=D.cities.filter(function(c){return c.n===r.to;})[0];
  if(dc){S.dest='c:'+dc.n;}
  else{var dk=icFind(r.to);if(dk)S.dest=dk;}
  renderHome();if((dc||S.dest)&&S.start)go();
 }
};
function icFindExact(name){
 var n=MW.norm(name||'');if(!n)return null;
 var hit=null;
 Object.keys(MW.IC).forEach(function(z){if(hit)return;var ix=MW.ICIDX[z]||{};
  if(ix[n])hit='i:'+z+'|'+ix[n];});
 return hit;
}
function icFind(name){
 var n=MW.norm(name||'');if(!n)return null;
 var hit=null;
 Object.keys(MW.IC).forEach(function(z){if(hit)return;var ix=MW.ICIDX[z]||{};
  if(ix[n]){hit='i:'+z+'|'+ix[n];return;}
  for(var k in ix){if(k.indexOf(n)>-1||n.indexOf(k)>-1){hit='i:'+z+'|'+ix[k];return;}}});
 return hit;
}
function restoreFromUrl(){
 try{var q=new URLSearchParams(location.search);var to=q.get('to'),from=q.get('from');
  if(from){var c=D.cities.filter(function(x){return x.n===from;})[0];
   if(c){S.start='c:'+c.n;S.startLabel=c.n;}
   else{var ik=icFindExact(from)||icFind(from);if(ik){S.start=ik;S.startLabel=from;}}}
  if(to){var c2=D.cities.filter(function(x){return x.n===to;})[0];
   if(c2){S.dest='c:'+c2.n;S.destPl=null;}
   else{var ikx=icFindExact(to);
    if(ikx){S.dest=ikx;S.destPl=null;}
    else{var pl=P.filter(function(p){return p[0]===to;})[0];
    if(pl){MW.NODES['p:'+pl[0]+'|'+pl[1]]={k:'p:'+pl[0]+'|'+pl[1],n:pl[0],type:'place',lat:pl[2],lng:pl[3],c:D.cities[pl[4]].n};
     S.dest='p:'+pl[0]+'|'+pl[1];S.destPl=pl;}
    else{var ik2=icFind(to);if(ik2){S.dest=ik2;S.destPl=null;}}}}}
 }catch(e){}}
function selfTest(){
 try{var pairs=[['s:موقف العاشر الجديد','c:الزقازيق'],['s:موقف العاشر الجديد','c:الإسكندرية'],['s:موقف العاشر الجديد','c:المنيا']];
  var sigs=pairs.map(function(p){var r=MW.route(p[0],p[1],{});return r?r.edges.map(function(e){return e.m+e.b;}).join('>'):'none';});
  var ok=sigs[0]!==sigs[1]&&sigs[1]!==sigs[2];
  window.MW_SELFTEST={ok:ok,sigs:sigs};
  if(!ok&&window.console)console.warn('MASHWAR SELFTEST FAILED',sigs);
  return ok;}catch(e){return false;}}
document.addEventListener('DOMContentLoaded',function(){renderHome();restoreFromUrl();selfTest();
 if(S.start&&S.dest)go();
 if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(function(){});}});
})();
