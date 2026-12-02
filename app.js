(function(){"use strict";
var $=function(i){return document.getElementById(i)};
/* ---------- PRICES (must match functions/api/checkout.js) ---------- */
/* Price of a shirt with ONE printed side, by design size */
var PRINT={small:20,medium:23,large:26,oversized:30};
/* Extra when BOTH front and back are printed, by the back design's size */
var BACK_ADD={small:5,medium:5,large:8,oversized:8};
/* The design size is measured automatically from how big the design is on the shirt.
   max = biggest side of the design, in inches, for that price band. */
var PRINT_SIZES=[{id:'small',name:'Small',max:4},{id:'medium',name:'Medium',max:8},{id:'large',name:'Large',max:11},{id:'oversized',name:'Oversized',max:99}];
/* real size of the print area in inches (front about 11" x 14.5", back 12" x 16") */
var AREA_INCHES={front:11,back:12};
/* Bulk discount, counted across every shirt in the cart */
function disc(q){return q>=50?.25:q>=24?.2:q>=12?.15:q>=6?.1:0}
function discNote(q){return q>=50?'25% off':q>=24?'20% off':q>=12?'15% off':q>=6?'10% off':''}
/* ---------- DATA ---------- */
/* up = extra for that shirt style */
var STYLES=[{id:'tee',name:'Classic tee',desc:'100% cotton',up:0},{id:'heavy',name:'Heavyweight',desc:'Boxy fit',up:5},
 {id:'longsleeve',name:'Long sleeve',desc:'Soft cotton',up:8},{id:'hoodie',name:'Hoodie',desc:'Fleece lined',up:22}];
var COLORS=[{id:'white',name:'White',hex:'#f7f7f5'},{id:'black',name:'Black',hex:'#1d1d1f'},{id:'navy',name:'Navy',hex:'#1f2a44'},
 {id:'grey',name:'Heather grey',hex:'#b9b8b4'},{id:'red',name:'Red',hex:'#c8323a'},{id:'royal',name:'Royal blue',hex:'#2a52be'},
 {id:'forest',name:'Forest green',hex:'#2f5236'},{id:'maroon',name:'Maroon',hex:'#6b1f2a'},{id:'sand',name:'Sand',hex:'#d8c7a1'},
 {id:'pink',name:'Light pink',hex:'#f4c6cf'},{id:'gold',name:'Gold',hex:'#e7a92b'},{id:'purple',name:'Purple',hex:'#5b3a8c'}];
/* second number = extra charge for that shirt size (0 = same price for every size) */
var SIZES=[['xs',0],['s',0],['m',0],['l',0],['xl',0],['2xl',3],['3xl',3],['4xl',5]];

/* ---------- WHAT'S IN STOCK (change these lists when your stock changes) ---------- */
/* Anything NOT in these lists is greyed out and can't be picked. */
var STYLES_IN_STOCK=['tee'];                      // add 'heavy', 'longsleeve' or 'hoodie' when you have them
var COLORS_IN_STOCK=['black','red','white'];      // add colour ids from the COLORS list above
var SIZES_IN_STOCK=['xs','s','m','l','xl','2xl','3xl','4xl'];  // remove a size if you run out
function inStock(list,id){return list.indexOf(id)>-1}

var FONTS=['Inter','Anton','Bebas Neue','Oswald','Graduate','Bungee','Permanent Marker','Pacifico','Lobster','Dancing Script','Playfair Display'];
var TEXT_COLORS=['gold','silver','rosegold','ruby','#ffffff','#111111','#e8483c','#f2b705','#2a52be','#2f8f4e','#7b3fa0','#ff7ab6','#c0c0c0','#d4af37'];
var CLIPS=['★','♥','⚡','👑','🔥','⚽','🏀','🏈','⚾','🎂','🎉','🌸','🦋','🐾','🎵','✝','☮','♛','✈','☀'];
/* print area, in canvas coords (600x680) */
var AREA={front:{x:190,y:185,w:220,h:290},back:{x:180,y:170,w:240,h:320}};

var state={style:'tee',color:'white',size:'m',qty:1,frontSize:'large',backSize:'large',mixed:false,mix:{},view:'front',sel:null,els:{front:[],back:[]}};
var cart=[];try{cart=JSON.parse(localStorage.getItem('ct73cart'))||[]}catch(e){}
/* drop any saved cart items that are no longer in stock */
cart=cart.filter(function(i){return inStock(STYLES_IN_STOCK,i.style)&&inStock(COLORS_IN_STOCK,i.color)&&itemLines(i).every(function(l){return inStock(SIZES_IN_STOCK,l.size)})});
var history=[],future=[],uid=1;

/* ---------- REALISTIC GARMENT DRAWING ---------- */
function shade(hex,amt){var n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;
 function f(c){return Math.max(0,Math.min(255,Math.round(amt<0?c*(1+amt):c+(255-c)*amt)))}
 return 'rgb('+f(r)+','+f(g)+','+f(b)+')'}
function bodyPath(style,view){
 var p=new Path2D(),hood=style==='hoodie',long=style==='longsleeve'||hood,boxy=style==='heavy';
 var sw=boxy?8:0, nk=view==='front'?(hood?60:52):34;
 p.moveTo(225,70);
 p.bezierCurveTo(250,70+nk,350,70+nk,375,70);           // neckline
 p.lineTo(460+sw,105);                                  // right shoulder
 if(long){p.lineTo(520,330);p.lineTo(545,560);p.lineTo(500,572);p.lineTo(468,350);p.lineTo(450,230);}
 else{p.lineTo(545,215);p.lineTo(478,262);}
 p.lineTo(455+sw,250);p.bezierCurveTo(458+sw,400,462+sw,520,465+sw,625);
 p.bezierCurveTo(360,640,240,640,135-sw,625);
 p.bezierCurveTo(138-sw,520,142-sw,400,145-sw,250);
 if(long){p.lineTo(150,230);p.lineTo(132,350);p.lineTo(100,572);p.lineTo(55,560);p.lineTo(80,330);}
 else{p.lineTo(122,262);p.lineTo(55,215);}
 p.lineTo(140-sw,105);p.closePath();return p}
function drawGarment(ctx,style,colorHex,view){
 ctx.clearRect(0,0,600,680);
 var body=bodyPath(style,view);
 ctx.save();ctx.shadowColor='rgba(0,0,0,.25)';ctx.shadowBlur=24;ctx.shadowOffsetY=10;ctx.fillStyle=colorHex;ctx.fill(body);ctx.restore();
 ctx.save();ctx.clip(body);
 var g=ctx.createLinearGradient(0,0,600,0);   // side shading for a 3D look
 g.addColorStop(0,'rgba(0,0,0,.22)');g.addColorStop(.18,'rgba(0,0,0,0)');g.addColorStop(.5,'rgba(255,255,255,.07)');
 g.addColorStop(.82,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.22)');ctx.fillStyle=g;ctx.fillRect(0,0,600,680);
 var v=ctx.createLinearGradient(0,60,0,640);v.addColorStop(0,'rgba(255,255,255,.08)');v.addColorStop(1,'rgba(0,0,0,.12)');ctx.fillStyle=v;ctx.fillRect(0,0,600,680);
 // fabric folds
 ctx.filter='blur(6px)';ctx.lineCap='round';
 [[200,300,180,600,.10],[410,320,425,610,.10],[260,520,300,630,.07],[340,500,380,630,.06],[150,240,200,290,.12],[450,240,400,290,.12]].forEach(function(f){
  ctx.strokeStyle='rgba(0,0,0,'+f[4]+')';ctx.lineWidth=14;ctx.beginPath();ctx.moveTo(f[0],f[1]);ctx.quadraticCurveTo((f[0]+f[2])/2+15,(f[1]+f[3])/2,f[2],f[3]);ctx.stroke();
  ctx.strokeStyle='rgba(255,255,255,.07)';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(f[0]+14,f[1]);ctx.quadraticCurveTo((f[0]+f[2])/2+29,(f[1]+f[3])/2,f[2]+14,f[3]);ctx.stroke();});
 ctx.filter='none';
 // seams and hems
 ctx.strokeStyle='rgba(0,0,0,.18)';ctx.lineWidth=1.2;ctx.setLineDash([3,3]);
 ctx.beginPath();ctx.moveTo(130,612);ctx.bezierCurveTo(240,627,360,627,470,612);ctx.stroke();
 ctx.beginPath();ctx.moveTo(145,250);ctx.lineTo(140,105);ctx.moveTo(455,250);ctx.lineTo(460,105);ctx.stroke();ctx.setLineDash([]);
 ctx.restore();
 // collar / hood
 if(style==='hoodie'){
  var hood=new Path2D();hood.moveTo(222,72);hood.bezierCurveTo(200,-5,400,-5,378,72);
  if(view==='front')hood.bezierCurveTo(350,130,250,130,222,72);else hood.bezierCurveTo(360,150,240,150,222,72);
  ctx.fillStyle=shade(colorHex,-.08);ctx.fill(hood);ctx.strokeStyle='rgba(0,0,0,.2)';ctx.lineWidth=2;ctx.stroke(hood);
  if(view==='front'){ctx.fillStyle=shade(colorHex,-.35);ctx.beginPath();ctx.ellipse(300,88,58,24,0,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle=shade(colorHex,.5);ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(280,112);ctx.lineTo(276,200);ctx.moveTo(320,112);ctx.lineTo(324,200);ctx.stroke();
   var pk=new Path2D();pk.moveTo(205,470);pk.lineTo(395,470);pk.lineTo(420,580);pk.lineTo(180,580);pk.closePath();
   ctx.fillStyle='rgba(0,0,0,.05)';ctx.fill(pk);ctx.strokeStyle='rgba(0,0,0,.2)';ctx.lineWidth=1.5;ctx.stroke(pk);}
 } else {
  var nk=view==='front'?52:34;
  ctx.strokeStyle=shade(colorHex,-.18);ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(225,72);ctx.bezierCurveTo(250,72+nk,350,72+nk,375,72);ctx.stroke();
  ctx.fillStyle=shade(colorHex,-.3);ctx.beginPath();ctx.moveTo(225,70);ctx.bezierCurveTo(250,70+nk-6,350,70+nk-6,375,70);ctx.bezierCurveTo(340,62,260,62,225,70);ctx.fill();
 }
}/* ---------- LUXURY FINISHES (metal gradients with glitter) ---------- */
var LUX={gold:['#fff6c2','#f0cf6a','#b8891f','#f7dc7c','#9c7212'],silver:['#ffffff','#dfe3e8','#8d939b','#f4f6f9','#a5abb3'],
 rosegold:['#ffe6dc','#eeb3a2','#b76e5d','#f7cfc2','#a35f4f'],ruby:['#ff8a98','#ff2a48','#a30020','#ff5c76','#7a0018']};
function luxCss(c){return LUX[c]?'linear-gradient(160deg,'+LUX[c].join(',')+')':c}
function seeded(n){var t=n||1;return function(){t=(t*16807)%2147483647;return t/2147483647}}
function luxFill(x,el,h){var g=LUX[el.color];if(!g)return el.color;var gr=x.createLinearGradient(0,0,0,h);
 g.forEach(function(c,i){gr.addColorStop(i/(g.length-1),c)});return gr}
function glitter(x,w,h){var r=seeded(Math.round(w*7+h*13)),n=Math.round(w*h/90);x.save();x.globalCompositeOperation='source-atop';
 for(var i=0;i<n;i++){x.fillStyle='rgba(255,255,255,'+(r()*.7).toFixed(2)+')';x.fillRect(r()*w,r()*h,1+r()*2,1+r()*2)}
 for(i=0;i<n/3;i++){x.fillStyle='rgba(0,0,0,'+(r()*.25).toFixed(2)+')';x.fillRect(r()*w,r()*h,1+r()*2,1+r()*2)}x.restore()}
/* ---------- TEXT RENDERING (same function for screen and print file) ---------- */
function textCanvas(el,px){
 var fs=px,font=(el.italic?'italic ':'')+(el.bold?'800 ':'400 ')+fs+'px "'+el.font+'"';
 var c=document.createElement('canvas'),x=c.getContext('2d');x.font=font;
 var w=Math.max(1,x.measureText(el.text).width),sw=el.strokeW*fs/40,pad=sw+fs*.2,curve=el.curve/100;
 if(Math.abs(curve)<.02){
  c.width=w+pad*2;c.height=fs*1.35+pad*2;x=c.getContext('2d');x.font=font;x.textBaseline='middle';x.lineJoin='round';
  if(sw>0){x.lineWidth=sw*2;x.strokeStyle=el.stroke;x.strokeText(el.text,pad,c.height/2)}
  x.fillStyle=luxFill(x,el,c.height);x.fillText(el.text,pad,c.height/2);if(LUX[el.color])glitter(x,c.width,c.height);return c}
 var ang=Math.abs(curve)*Math.PI*1.2,R=w/ang,h=R*(1-Math.cos(ang/2))+fs*1.4+pad*2;
 c.width=Math.max(w,2*R*Math.sin(ang/2))+fs+pad*2;c.height=h;x=c.getContext('2d');x.font=font;x.textBaseline='middle';x.lineJoin='round';
 var cx=c.width/2,cy=curve>0?R+fs*.7+pad:h-R-fs*.7-pad,a=-ang/2;
 for(var i=0;i<el.text.length;i++){var ch=el.text[i],cw=x.measureText(ch).width,t=a+cw/2/R;
  x.save();if(curve>0){x.translate(cx+R*Math.sin(t),cy-R*Math.cos(t));x.rotate(t)}else{x.translate(cx+R*Math.sin(t),cy+R*Math.cos(t));x.rotate(-t)}
  if(sw>0){x.lineWidth=sw*2;x.strokeStyle=el.stroke;x.strokeText(ch,-cw/2,0)}x.fillStyle=LUX[el.color]?luxFill(x,el,fs):el.color;x.fillText(ch,-cw/2,0);x.restore();a+=cw/R}
 if(LUX[el.color])glitter(x,c.width,c.height);return c}

/* ---------- ELEMENTS ---------- */
function els(){return state.els[state.view]}
function selEl(){return els().filter(function(e){return e.id===state.sel})[0]}
function snapshot(){history.push(JSON.stringify(state.els));if(history.length>50)history.shift();future=[]}
function restore(s){state.els=JSON.parse(s);state.sel=null;renderEls();syncPanels();update()}
function areaPx(){var st=$('stage').getBoundingClientRect(),k=st.width/600,a=AREA[state.view];return{k:k,x:a.x*k,y:a.y*k,w:a.w*k,h:a.h*k}}
function addEl(o){snapshot();o.id=uid++;o.x=o.x||.5;o.y=o.y||.4;o.rot=0;els().push(o);state.sel=o.id;renderEls();syncPanels();update()}
function renderEls(){
 var A=areaPx(),pa=$('printArea');pa.style.left=A.x+'px';pa.style.top=A.y+'px';pa.style.width=A.w+'px';pa.style.height=A.h+'px';pa.innerHTML='';
 els().forEach(function(e){
  var d=document.createElement('div');d.className='el'+(e.id===state.sel?' sel':'');
  var img=new Image();
  if(e.type==='text'){var c=textCanvas(e,120);img.src=c.toDataURL();e.ar=c.height/c.width}else img.src=e.src;
  var w=e.size*A.w;d.style.width=w+'px';
  d.style.left=(e.x*A.w-w/2)+'px';d.style.top=(e.y*A.h-w*e.ar/2)+'px';d.style.transform='rotate('+e.rot+'deg)';
  d.appendChild(img);
  if(e.id===state.sel){var h=document.createElement('div');h.className='handle';d.appendChild(h);var r=document.createElement('div');r.className='rhandle';d.appendChild(r);bindHandle(h,e,'size');bindHandle(r,e,'rot')}
  bindDrag(d,e);pa.appendChild(d)});
}
function bindDrag(d,e){d.addEventListener('pointerdown',function(ev){
 if(ev.target.classList.contains('handle')||ev.target.classList.contains('rhandle'))return;
 ev.preventDefault();if(state.sel!==e.id){state.sel=e.id;renderEls();syncPanels()}
 snapshot();var A=areaPx(),sx=ev.clientX,sy=ev.clientY,ox=e.x,oy=e.y;
 function mv(m){e.x=Math.max(0,Math.min(1,ox+(m.clientX-sx)/A.w));e.y=Math.max(0,Math.min(1,oy+(m.clientY-sy)/A.h));
  if(Math.abs(e.x-.5)<.02)e.x=.5;renderEls()}   // snaps to centre line
 function up(){removeEventListener('pointermove',mv);removeEventListener('pointerup',up);update()}
 addEventListener('pointermove',mv);addEventListener('pointerup',up)})}
function bindHandle(h,e,mode){h.addEventListener('pointerdown',function(ev){ev.preventDefault();ev.stopPropagation();snapshot();
 var A=areaPx(),r=$('printArea').getBoundingClientRect(),cx=r.left+e.x*A.w,cy=r.top+e.y*A.h,d0=Math.hypot(ev.clientX-cx,ev.clientY-cy),s0=e.size;
 function mv(m){if(mode==='size'){e.size=Math.max(.08,Math.min(2,s0*Math.hypot(m.clientX-cx,m.clientY-cy)/d0))}
  else{var a=Math.atan2(m.clientY-cy,m.clientX-cx)*180/Math.PI+90;if(Math.abs(a)<4)a=0;e.rot=Math.round(a>180?a-360:a)}
  syncPanels();renderEls()}
 function up(){removeEventListener('pointermove',mv);removeEventListener('pointerup',up);update()}
 addEventListener('pointermove',mv);addEventListener('pointerup',up)})}
function syncPanels(){var e=selEl();$('layerPanel').classList.toggle('hidden',!e);$('textEdit').classList.toggle('hidden',!(e&&e.type==='text'));
 if(!e)return;$('sizeRange').value=Math.round(e.size*100);$('rotRange').value=e.rot;
 if(e.type==='text'){$('textInput').value=e.text;$('fontSel').value=e.font;$('strokeColor').value=e.stroke;$('strokeW').value=e.strokeW;$('curve').value=e.curve;
  $('addText').textContent='Add another text'}}

/* ---------- IMAGE UPLOAD ---------- */
function handleFile(f){
 if(!/^image\//.test(f.type)){toast('Please choose an image file');return}
 if(f.size>15*1024*1024){toast('That file is over 15 MB');return}
 var rd=new FileReader();rd.onload=function(){var im=new Image();im.onload=function(){
  // keep up to 2400px for print quality
  var s=Math.min(1,2400/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s)||800;c.height=Math.round(im.height*s)||800;
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  var inches=12*(AREA[state.view].w/240)*.8,dpi=Math.round(c.width/inches);
  $('dpiNote').textContent=dpi<150?'Heads up: this image is low resolution ('+c.width+'px wide) and may print blurry at full size.':'Image looks good for printing.';
  $('dpiNote').className='hint'+(dpi<150?' warn':'');
  addEl({type:'img',src:c.toDataURL('image/png'),ar:c.height/c.width,size:.8})};im.src=rd.result};rd.readAsDataURL(f)}
/* ---------- READY-MADE TEMPLATES ---------- */
/* Each template has a few boxes for the customer to fill in, then builds the text for the shirt.
   x / y = position inside the print box (0 to 1), size = width compared with the print box. */
function ordinal(n){n=String(n).trim();var d=parseInt(n,10);if(isNaN(d))return n;var t=d%100,u=d%10;
 return d+((t>10&&t<14)?'TH':u===1?'ST':u===2?'ND':u===3?'RD':'TH')}
function tplColors(){var light=state.color==='white'||state.color==='sand'||state.color==='pink';
 return{main:light?'#111111':'#ffffff',accent:state.color==='red'?'#f2b705':'#e8483c'}}
function T(text,font,size,y,o){o=o||{};return{type:'text',text:String(text),font:font,color:o.color,stroke:o.stroke||'#000000',strokeW:o.strokeW||0,
 curve:o.curve||0,bold:false,italic:false,size:size,x:.5,y:y}}
var TEMPLATES=[
 {id:'birthday',name:'Birthday',icon:'🎂',
  fields:[{k:'name',label:'Name',def:'Jayden'},{k:'age',label:'Age',def:'5'}],
  build:function(v,c){return{front:[
   T(v.name.toUpperCase()+"'S",'Bebas Neue',.75,.2,{color:c.main}),
   T(ordinal(v.age),'Anton',.55,.48,{color:c.accent}),
   T('Birthday','Pacifico',.8,.78,{color:c.main})],back:[]}}},
 {id:'reunion',name:'Family reunion',icon:'👨‍👩‍👧‍👦',
  fields:[{k:'family',label:'Family name',def:'Johnson'},{k:'year',label:'Year',def:String(new Date().getFullYear())},{k:'place',label:'Place (optional)',def:''}],
  build:function(v,c){var f=[
   T('THE '+v.family.toUpperCase(),'Graduate',.9,.2,{color:c.main,curve:30}),
   T('FAMILY REUNION','Bebas Neue',.95,.48,{color:c.accent}),
   T(v.year,'Anton',.4,.7,{color:c.main})];
   if(v.place.trim())f.push(T(v.place,'Inter',.6,.9,{color:c.main}));return{front:f,back:[]}}},
 {id:'team',name:'Sports team',icon:'🏆',note:'Prints on the front and back.',
  fields:[{k:'team',label:'Team name',def:'Tigers'},{k:'name',label:'Player name',def:'Smith'},{k:'number',label:'Number',def:'23'}],
  build:function(v,c){return{
   front:[T(v.team.toUpperCase(),'Graduate',.9,.25,{color:c.main,curve:25}),
          T(v.number,'Anton',.45,.65,{color:c.accent,stroke:c.main,strokeW:3})],
   back:[T(v.name.toUpperCase(),'Graduate',.75,.14,{color:c.main,curve:15}),
         T(v.number,'Anton',.75,.55,{color:c.accent,stroke:c.main,strokeW:3})]}}},
 {id:'memorial',name:'Memorial',icon:'🕊️',note:'Tip: add their photo in the Upload art tab.',
  fields:[{k:'name',label:'Name',def:'Mary Johnson'},{k:'years',label:'Years',def:'1950 - '+new Date().getFullYear()},{k:'msg',label:'Message',def:'Forever in our hearts'}],
  build:function(v,c){var f=[
   T('In Loving Memory','Dancing Script',.85,.12,{color:c.main}),
   T(v.name,'Playfair Display',.9,.72,{color:c.main}),
   T(v.years,'Inter',.5,.83,{color:c.main})];
   if(v.msg.trim())f.push(T(v.msg,'Dancing Script',.8,.94,{color:c.accent}));return{front:f,back:[]}}},
 {id:'grad',name:'Graduation',icon:'🎓',
  fields:[{k:'name',label:'Name',def:'Alex'},{k:'school',label:'School',def:'Lincoln High'},{k:'year',label:'Year',def:String(new Date().getFullYear())}],
  build:function(v,c){return{front:[
   T('CLASS OF','Bebas Neue',.6,.15,{color:c.main}),
   T(v.year,'Anton',.65,.4,{color:c.accent}),
   T(v.name,'Permanent Marker',.75,.68,{color:c.main}),
   T(v.school.toUpperCase(),'Oswald',.7,.88,{color:c.main})],back:[]}}}
];
var curTpl=null;
function showTplForm(t){curTpl=t;
 document.querySelectorAll('#tplGrid button').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-t')===t.id)});
 $('tplForm').innerHTML='<h4>'+t.icon+' '+t.name+'</h4>'+t.fields.map(function(f){
   return '<label>'+f.label+'</label><input data-k="'+f.k+'" maxlength="40" value="'+f.def.replace(/"/g,'&quot;')+'">'}).join('')+
  (t.note?'<p class="hint">'+t.note+'</p>':'')+
  '<button class="btn accent block" id="tplApply" type="button">Put it on my shirt</button>'+
  '<p class="hint">This replaces anything already on the shirt. You can still move or change the text afterwards.</p>';
 $('tplForm').classList.remove('hidden');
 $('tplApply').onclick=applyTemplate}
function applyTemplate(){if(!curTpl)return;var v={};
 document.querySelectorAll('#tplForm input').forEach(function(i){var f=curTpl.fields.filter(function(x){return x.k===i.getAttribute('data-k')})[0];
  v[i.getAttribute('data-k')]=i.value.trim()||(f.label.indexOf('optional')>-1?'':f.def)});
 var d=curTpl.build(v,tplColors());snapshot();
 ['front','back'].forEach(function(side){d[side].forEach(function(e){e.id=uid++;e.rot=0})});
 state.els={front:d.front,back:d.back};state.sel=null;
 var fonts={};d.front.concat(d.back).forEach(function(e){fonts[e.font]=1});
 setView('front');
 Promise.all(Object.keys(fonts).map(function(f){return document.fonts.load('400 40px "'+f+'"')})).then(function(){renderEls();update()});
 toast(d.back.length?'Template added to the front and back. Tap any text to change it.':'Template added. Tap any text to change it.')}

            /* ---------- PRODUCT OPTIONS + PRICE ---------- */
function find(a,id){return a.filter(function(x){return x.id===id})[0]}
function build(){
 // look for options that aren't in stock
 var css=document.createElement('style');
 css.textContent='.opt.unavailable,.sw.unavailable{opacity:.4;cursor:not-allowed}'+
  '.sw.unavailable{position:relative;overflow:hidden}'+
  '.sw.unavailable::after{content:"";position:absolute;left:50%;top:-20%;height:140%;width:2px;background:#777;transform:translateX(-50%) rotate(45deg)}'+
  '.opt .soon{display:block;font-size:10px;font-weight:600;margin-top:2px}'+
  '.stock-note{margin:6px 0 0;font-size:12px;opacity:.75}';
 document.head.appendChild(css);

 $('styleOpts').innerHTML=STYLES.map(function(s){var ok=inStock(STYLES_IN_STOCK,s.id);
  return '<button class="opt'+(ok?'':' unavailable')+'" data-v="'+s.id+'"'+(ok?'':' disabled title="Not available at the moment"')+'>'+s.name+
   (ok?'<small>'+s.desc+' &middot; '+(s.up?'+$'+s.up:'from $'+PRINT.small)+'</small>':'<span class="soon">Not available at the moment</span>')+'</button>'}).join('');
 $('colorOpts').innerHTML=COLORS.map(function(c){var ok=inStock(COLORS_IN_STOCK,c.id);
  return '<button class="sw'+(ok?'':' unavailable')+'" title="'+c.name+(ok?'':' (coming soon)')+'" data-v="'+c.id+'" style="background:'+c.hex+'"'+(ok?'':' disabled')+'></button>'}).join('');
 if(COLORS_IN_STOCK.length<COLORS.length)$('colorOpts').insertAdjacentHTML('afterend','<p class="stock-note">Greyed-out colours are coming soon.</p>');
 $('sizeOpts').innerHTML=SIZES.map(function(s){var ok=inStock(SIZES_IN_STOCK,s[0]);
  return '<button class="opt'+(ok?'':' unavailable')+'" data-v="'+s[0]+'"'+(ok?'':' disabled title="Sold out"')+'>'+s[0].toUpperCase()+
   (ok?(s[1]?'<small>+$'+s[1]+'</small>':''):'<span class="soon">Sold out</span>')+'</button>'}).join('');
 // design size picker (front and back)
 css.textContent+='.ps-box{margin:14px 0 6px}.ps-title{font-weight:700;margin:0 0 4px}.ps-side{margin:6px 0}.ps-side.hidden{display:none}'+
  '.ps-side b{display:block;font-size:13px;margin:0 0 4px}.ps-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px}'+
  '.ps-grid .opt small{display:block}';
 $('styleOpts').insertAdjacentHTML('afterend','<div class="ps-box" id="psBox"><p class="ps-title">Design size</p>'+
  '<p class="hint" id="psHint">Add a design and the price follows how big it is: small $'+PRINT.small+', medium $'+PRINT.medium+', large $'+PRINT.large+', oversized $'+PRINT.oversized+'.</p>'+
  '<p class="ps-side hidden" id="ps-front"></p><p class="ps-side hidden" id="ps-back"></p></div>');
 // group order: different sizes for one design
 css.textContent+='.mix-toggle{display:flex;align-items:center;gap:8px;margin:10px 0 4px;font-weight:600;cursor:pointer}'+
  '.mix-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:6px;margin:6px 0 4px}.mix-grid.hidden{display:none}'+
  '.mix-row{display:flex;align-items:center;gap:4px}.mix-row span{width:34px;font-weight:600}'+
  '.mix-row input{width:44px;text-align:center}.mix-row button{width:28px;height:28px;cursor:pointer}'+
  '.mix-total{font-size:13px;margin:4px 0 0;font-weight:600}';
 $('sizeOpts').insertAdjacentHTML('afterend','<label class="mix-toggle"><input type="checkbox" id="mixToggle"> Group order: different sizes</label>'+
  '<div class="mix-grid hidden" id="mixGrid">'+SIZES.filter(function(z){return inStock(SIZES_IN_STOCK,z[0])}).map(function(z){
   return '<div class="mix-row"><span>'+z[0].toUpperCase()+'</span><button type="button" data-s="'+z[0]+'" data-d="-1">-</button>'+
    '<input type="number" min="0" max="500" value="0" data-s="'+z[0]+'"><button type="button" data-s="'+z[0]+'" data-d="1">+</button></div>'}).join('')+
  '</div><p class="mix-total hidden" id="mixTotal"></p>');
 $('mixToggle').addEventListener('change',function(){state.mixed=this.checked;
  if(state.mixed&&!totalQty(lines())){state.mix={};state.mix[state.size]=state.qty;syncMix()}
  $('mixGrid').classList.toggle('hidden',!state.mixed);$('mixTotal').classList.toggle('hidden',!state.mixed);
  $('sizeOpts').classList.toggle('hidden',state.mixed);$('qty').parentNode.classList.toggle('hidden',state.mixed);
  $('qty').parentNode.previousElementSibling.classList.toggle('hidden',state.mixed);update()});
 $('mixGrid').addEventListener('click',function(ev){var b=ev.target.closest('button[data-d]');if(!b)return;var z=b.getAttribute('data-s');
  state.mix[z]=Math.max(0,Math.min(500,(state.mix[z]||0)+parseInt(b.getAttribute('data-d'))));syncMix();update()});
 $('mixGrid').addEventListener('input',function(ev){var z=ev.target.getAttribute('data-s');if(!z)return;
  state.mix[z]=Math.max(0,Math.min(500,parseInt(ev.target.value)||0));update()});
 // Share button under Add to cart
 css.textContent+='.share-btn{margin-top:8px}.share-box{margin-top:8px;display:flex;gap:6px}.share-box.hidden{display:none}.share-box input{flex:1;min-width:0;font-size:12px}';
 $('addCart').insertAdjacentHTML('afterend','<button class="btn block share-btn" id="shareBtn" type="button">Share this design</button>'+
  '<div class="share-box hidden" id="shareBox"><input id="shareLink" readonly><button class="btn sm" id="copyShare" type="button">Copy</button></div>');
 $('shareBtn').onclick=shareDesign;$('copyShare').onclick=copyShare;
 // Templates tab
 css.textContent+='.tpl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:8px;margin-bottom:12px}'+
  '.tpl-grid button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 6px;border:1px solid rgba(0,0,0,.15);border-radius:12px;background:transparent;color:inherit;cursor:pointer;font-weight:600;font-size:13px}'+
  '.tpl-grid button span{font-size:28px;line-height:1}.tpl-grid button.active{border-color:#e8483c;box-shadow:0 0 0 2px #e8483c inset}'+
  '#tplForm h4{margin:0 0 6px}#tplForm input{width:100%;box-sizing:border-box}';
 var tb=document.createElement('button');tb.setAttribute('data-tab','templates');tb.textContent='Templates';
 var tabs=document.querySelector('.tabs');tabs.insertBefore(tb,tabs.children[1]);
 $('tab-clipart').insertAdjacentHTML('afterend','<div class="tab hidden" id="tab-templates"><p class="hint">Pick a ready-made design, type your details, and you\'re done.</p>'+
  '<div class="tpl-grid" id="tplGrid">'+TEMPLATES.map(function(t){return '<button type="button" data-t="'+t.id+'"><span>'+t.icon+'</span>'+t.name+'</button>'}).join('')+'</div>'+
  '<div id="tplForm" class="hidden"></div></div>');
 // Design it for me tab
 css.textContent+='#reqForm textarea,#reqForm select,#reqForm input:not([type=file]){width:100%;box-sizing:border-box}'+
  '#reqForm .hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}'+
  '.req-thumbs{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.req-thumb{position:relative}'+
  '.req-thumb img{width:64px;height:64px;object-fit:cover;border-radius:8px;display:block}'+
  '.req-thumb button{position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;border:0;background:#111;color:#fff;cursor:pointer;line-height:1}'+
  '.req-done{padding:12px 0}';
 var db=document.createElement('button');db.setAttribute('data-tab','custom');db.textContent='Design it for me';tabs.appendChild(db);
 var opt=function(list,ids){return list.filter(function(x){return inStock(ids,x.id)}).map(function(x){return '<option value="'+x.id+'">'+x.name+'</option>'}).join('')};
 $('tab-templates').insertAdjacentHTML('afterend','<div class="tab hidden" id="tab-custom">'+
  '<p class="hint">Not sure how to design it? Tell us your idea and we\'ll make it for you. We\'ll contact you with a design and a price before you pay anything.</p>'+
  '<form id="reqForm">'+
  '<label>Your idea</label><textarea name="idea" required maxlength="1500" rows="4" placeholder="For example: a birthday shirt for my son with his photo and Happy 7th Birthday Liam"></textarea>'+
  '<label>Photos or pictures (optional, up to 3)</label><input type="file" id="reqFiles" accept="image/*" multiple><div class="req-thumbs" id="reqThumbs"></div>'+
  '<label>Shirt</label><select name="style">'+opt(STYLES,STYLES_IN_STOCK)+'</select>'+
  '<label>Colour</label><select name="color">'+opt(COLORS,COLORS_IN_STOCK)+'</select>'+
  '<label>How many and what sizes?</label><input name="sizes" maxlength="200" placeholder="For example: 2 medium, 1 large">'+
  '<label>Needed by (optional)</label><input name="needBy" type="date">'+
  '<label>Your name</label><input name="name" required maxlength="100" autocomplete="name">'+
  '<label>Email</label><input name="email" type="email" required maxlength="150" autocomplete="email">'+
  '<label>Phone (optional)</label><input name="phone" type="tel" maxlength="30" autocomplete="tel">'+
  '<input name="company" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">'+
  '<button class="btn accent block" type="submit" id="reqBtn">Send my idea</button><p class="hint" id="reqMsg"></p>'+
  '</form></div>');
 $('reqFiles').onchange=function(){addReqPhotos(this.files);this.value=''};
 $('reqThumbs').onclick=function(ev){var i=ev.target.getAttribute('data-i');if(i!==null){reqPhotos.splice(+i,1);renderReqThumbs()}};
 $('reqForm').onsubmit=submitRequest;
 $('tplGrid').addEventListener('click',function(ev){var b=ev.target.closest('[data-t]');if(!b)return;
  showTplForm(TEMPLATES.filter(function(t){return t.id===b.getAttribute('data-t')})[0])});
 $('fontSel').innerHTML=FONTS.map(function(f){return '<option style="font-family:\''+f+'\'">'+f+'</option>'}).join('');
 $('textColors').innerHTML=TEXT_COLORS.map(function(c){return '<button class="sw" data-v="'+c+'" title="'+(LUX[c]?c:'')+'" style="background:'+luxCss(c)+'"></button>'}).join('');
 $('clipGrid').innerHTML=CLIPS.map(function(c){return '<button>'+c+'</button>'}).join('');
 [['styleOpts','style'],['colorOpts','color'],['sizeOpts','size']].forEach(function(p){
  $(p[0]).addEventListener('click',function(ev){var b=ev.target.closest('[data-v]');
   if(!b||b.disabled||b.classList.contains('unavailable'))return;   // can't pick out-of-stock options
   state[p[1]]=b.getAttribute('data-v');update()})});
}
/* measures the design on one side: the box around everything, in inches */
function designInches(side,list){list=list||state.els[side];if(!list.length)return 0;
 var a=AREA[side],ratio=a.h/a.w,minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
 list.forEach(function(e){var w=e.size,h=e.size*(e.ar||1)/ratio,r=(e.rot||0)*Math.PI/180,c=Math.abs(Math.cos(r)),s=Math.abs(Math.sin(r));
  var bw=(w*c+h*ratio*s),bh=(w*s/ratio+h*c);   // box after rotation, in print-area units
  minX=Math.min(minX,e.x-bw/2);maxX=Math.max(maxX,e.x+bw/2);minY=Math.min(minY,e.y-bh/2);maxY=Math.max(maxY,e.y+bh/2)});
 var wIn=(Math.min(1,maxX)-Math.max(0,minX))*AREA_INCHES[side],hIn=(Math.min(1,maxY)-Math.max(0,minY))*AREA_INCHES[side]*ratio;
 return Math.max(0,wIn,hIn)}
function bandFor(inches){return PRINT_SIZES.filter(function(z){return inches<=z.max})[0].id}
function measure(){state.frontIn=designInches('front');state.backIn=designInches('back');
 state.frontSize=bandFor(state.frontIn);state.backSize=bandFor(state.backIn)}
/* same maths as the checkout: print price by design size + style extra + size extra */
function priceOf(style,size,front,back,frontSize,backSize){
 var st=find(STYLES,style),z=SIZES.filter(function(x){return x[0]===size})[0];
 var fs=PRINT[frontSize]?frontSize:'large',bs=PRINT[backSize]?backSize:'large',p;
 if(front&&back)p=PRINT[fs]+BACK_ADD[bs];else if(back)p=PRINT[bs];else p=PRINT[fs];
 return p+(st?st.up:0)+(z?z[1]:0)}
function unitFor(size){measure();return priceOf(state.style,size,state.els.front.length>0,state.els.back.length>0,state.frontSize,state.backSize)}
function unitPrice(){return unitFor(state.size)}
/* the sizes being ordered right now: one size, or a group breakdown */
function lines(){
 if(!state.mixed)return[{size:state.size,qty:state.qty,unit:unitFor(state.size)}];
 return SIZES.filter(function(z){return (state.mix[z[0]]||0)>0}).map(function(z){return{size:z[0],qty:state.mix[z[0]],unit:unitFor(z[0])}})}
function totalQty(L){return L.reduce(function(s,l){return s+l.qty},0)}
function syncMix(){document.querySelectorAll('#mixGrid input').forEach(function(i){i.value=state.mix[i.getAttribute('data-s')]||0})}
function sizeText(L){return L.map(function(l){return l.size.toUpperCase()+' &times; '+l.qty}).join(', ')}
function cartShirts(){return cart.reduce(function(s,i){return s+totalQty(itemLines(i))},0)}
function update(){
 drawGarment($('shirtCanvas').getContext('2d'),state.style,find(COLORS,state.color).hex,state.view);
 document.querySelectorAll('#styleOpts .opt,#sizeOpts .opt,#colorOpts .sw').forEach(function(b){
  var v=b.getAttribute('data-v');b.classList.toggle('active',v===state.style||v===state.color||v===state.size)});
 $('colorName').textContent=find(COLORS,state.color).name;
 // design size picker: show a row for each printed side, with live prices
 var hasF=state.els.front.length>0,hasB=state.els.back.length>0;
 $('ps-front').classList.toggle('hidden',!hasF);$('ps-back').classList.toggle('hidden',!hasB);$('psHint').classList.toggle('hidden',hasF||hasB);
 measure();
 ['front','back'].forEach(function(side){var z=state[side+'Size'],price=side==='back'&&hasF?'+$'+BACK_ADD[z]:'$'+PRINT[z];
  $('ps-'+side).innerHTML='<b>'+(side==='front'?'Front':'Back')+':</b> about '+state[side+'In'].toFixed(1)+'" &rarr; '+find(PRINT_SIZES,z).name+' ('+price+')'});
 var L=lines(),q=totalQty(L),sub=L.reduce(function(s,l){return s+l.unit*l.qty},0),all=cartShirts()+q,d=disc(all),t=sub*(1-d);
 if(state.mixed)$('mixTotal').textContent='Total shirts: '+q+(d?' ('+discNote(all)+' with your cart)':q?' - order 6+ to save 10%':'');
 $('sumLines').innerHTML='<div><span>'+find(STYLES,state.style).name+', '+find(COLORS,state.color).name+'</span></div>'+
  (L.length?L.map(function(l){return '<div><span>'+l.size.toUpperCase()+': $'+l.unit.toFixed(2)+' &times; '+l.qty+'</span><span>$'+(l.unit*l.qty).toFixed(2)+'</span></div>'}).join(''):'<div><span>Pick at least one size</span></div>')+
  (hasF?'<div><span>Front design: '+find(PRINT_SIZES,state.frontSize).name+'</span></div>':'')+
  (hasB?'<div><span>Back design: '+find(PRINT_SIZES,state.backSize).name+(hasF?' (+$'+BACK_ADD[state.backSize]+')':'')+'</span></div>':'')+
  (d?'<div><span>Bulk discount '+Math.round(d*100)+'%'+(all>q?' (counts your cart)':'')+'</span><span>-$'+(sub*d).toFixed(2)+'</span></div>':'');
 $('sumTotal').textContent='$'+t.toFixed(2);
 var hasDesign=!!(state.els.front.length||state.els.back.length);
 $('addCart').disabled=!hasDesign||!q;
 $('addCart').textContent=!hasDesign?'Add a design first':!q?'Pick at least one size':'Add to cart';
}

/* ---------- EXPORT: print file (transparent PNG) + mockup ---------- */
function drawEls(ctx,list,area,k){list.forEach(function(e){
 var src=e.type==='text'?textCanvas(e,Math.round(160*k)):(function(){var i=new Image();i.src=e.src;return i})();
 var w=e.size*area.w*k,h=w*e.ar;ctx.save();ctx.translate((area.x+e.x*area.w)*k,(area.y+e.y*area.h)*k);ctx.rotate(e.rot*Math.PI/180);
 ctx.drawImage(src,-w/2,-h/2,w,h);ctx.restore()})}
function exportSide(view,style,color){
 var list=state.els[view];if(!list.length)return null;var a=AREA[view],k=1800/a.w;
 var pf=document.createElement('canvas');pf.width=a.w*k;pf.height=a.h*k;
 drawEls(pf.getContext('2d'),list,{x:0,y:0,w:a.w,h:a.h},k);
 var mk=document.createElement('canvas');mk.width=600;mk.height=680;var mc=mk.getContext('2d');
 drawGarment(mc,style,find(COLORS,color).hex,view);drawEls(mc,list,a,1);
 return{file:pf.toDataURL('image/png'),mock:mk.toDataURL('image/png')}}
function shrink(d,max){return new Promise(function(res){var i=new Image();i.onload=function(){var s=Math.min(1,max/i.width),c=document.createElement('canvas');
 c.width=i.width*s;c.height=i.height*s;c.getContext('2d').drawImage(i,0,0,c.width,c.height);res(c.toDataURL('image/png'))};i.src=d})}

/* ---------- CART ---------- */
function saveCart(){try{localStorage.setItem('ct73cart',JSON.stringify(cart))}catch(e){toast('Cart is too big to save if you leave the page')}}
async function addToCart(){
 var L=lines();if(!totalQty(L)){toast('Pick at least one size');return}
 if(!inStock(STYLES_IN_STOCK,state.style)||!inStock(COLORS_IN_STOCK,state.color)||!L.every(function(l){return inStock(SIZES_IN_STOCK,l.size)})){toast('Sorry, that option is not available at the moment');return}
 await document.fonts.ready;
 var f=exportSide('front',state.style,state.color),b=exportSide('back',state.style,state.color);
 var texts=[].concat(state.els.front,state.els.back).filter(function(e){return e.type==='text'}).map(function(e){return '"'+e.text+'" ('+e.font+')'});
 var item={id:Date.now(),style:state.style,styleName:find(STYLES,state.style).name,color:state.color,colorName:find(COLORS,state.color).name,
  size:L.length>1?'mixed':L[0].size,qty:totalQty(L),lines:L,front:!!f,back:!!b,unit:L[0].unit,
  frontSize:f?state.frontSize:null,backSize:b?state.backSize:null,
  summary:'Print: '+(f&&b?'front ('+state.frontSize+') + back ('+state.backSize+')':f?'front ('+state.frontSize+')':'back ('+state.backSize+')')+(texts.length?'. Text: '+texts.join(', '):''),
  files:{front:f&&f.file,back:b&&b.file},mockups:{front:f&&await shrink(f.mock,500),back:b&&await shrink(b.mock,500)},thumb:await shrink((f||b).mock,160)};
 cart.push(item);saveCart();renderCart();update();openCart();toast('Added to cart')}
function itemLines(i){return i.lines&&i.lines.length?i.lines:[{size:i.size,qty:i.qty,unit:i.unit}]}
/* prices are worked out fresh, so older cart items get the new prices too */
function itemUnit(i,size){return priceOf(i.style,size,i.front,i.back,i.frontSize,i.backSize)}
function itemTotal(i){return itemLines(i).reduce(function(s,l){return s+itemUnit(i,l.size)*l.qty},0)*(1-disc(cartShirts()))}
function renderCart(){
 $('cartCount').textContent=cart.reduce(function(s,i){return s+i.qty},0);
 $('cartItems').innerHTML=cart.length?cart.map(function(i){return '<div class="ci"><img src="'+i.thumb+'" alt=""><div><b>'+i.styleName+'</b><br>'+i.colorName+', '+sizeText(itemLines(i))+
  '<br>'+i.summary+'<br><b>$'+itemTotal(i).toFixed(2)+'</b><br><button data-id="'+i.id+'">Remove</button></div></div>'}).join(''):'<p class="hint">Your cart is empty.</p>';
 $('cartTotal').textContent='$'+cart.reduce(function(s,i){return s+itemTotal(i)},0).toFixed(2);$('toCheckout').disabled=!cart.length}
function openCart(){$('overlay').classList.add('show');$('drawer').classList.add('show')}
function closeCart(){$('overlay').classList.remove('show');$('drawer').classList.remove('show')}
function toast(m){var t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(function(){t.classList.remove('show')},2500)}

/* ---------- SHARE A DESIGN ---------- */
async function shareDesign(){
 if(!state.els.front.length&&!state.els.back.length){toast('Add a design first');return}
 var btn=$('shareBtn');btn.disabled=true;btn.textContent='Making your link...';
 try{
  var els={};
  for(var side of ['front','back']){els[side]=[];
   for(var e of state.els[side]){var c=JSON.parse(JSON.stringify(e));delete c.id;
    if(c.type==='img')c.src=await shrink(c.src,1600);   // keeps the link small enough to save
    els[side].push(c)}}
  var r=await fetch('/api/design',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({style:state.style,color:state.color,els:els})});
  var d=await r.json();if(!r.ok||!d.id)throw new Error(d.error||'could not save');
  var link=location.origin+location.pathname+'?design='+d.id;
  $('shareLink').value=link;$('shareBox').classList.remove('hidden');
  if(navigator.share){try{await navigator.share({title:'My CustomTshirt73 design',text:'What do you think of this shirt?',url:link});return}catch(x){}}
  copyShare();
 }catch(err){toast('Sorry, the link could not be made: '+err.message)}
 finally{btn.disabled=false;btn.textContent='Share this design'}}
function copyShare(){var i=$('shareLink');i.select();
 (navigator.clipboard?navigator.clipboard.writeText(i.value):Promise.reject()).then(function(){toast('Link copied - paste it in a text or message')},
  function(){try{document.execCommand('copy');toast('Link copied')}catch(e){toast('Copy the link from the box')}})}
async function loadSharedDesign(){
 var id=new URLSearchParams(location.search).get('design');if(!id)return;
 try{var r=await fetch('/api/design?id='+encodeURIComponent(id));var d=await r.json();if(!r.ok)throw new Error(d.error);
  if(inStock(STYLES_IN_STOCK,d.style)&&find(STYLES,d.style))state.style=d.style;
  if(inStock(COLORS_IN_STOCK,d.color)&&find(COLORS,d.color))state.color=d.color;
  ['front','back'].forEach(function(side){(d.els[side]||[]).forEach(function(e){e.id=uid++})});
  state.els={front:d.els.front||[],back:d.els.back||[]};state.sel=null;
  var fonts={};state.els.front.concat(state.els.back).forEach(function(e){if(e.type==='text')fonts[e.font]=1});
  setView(state.els.front.length?'front':'back');
  await Promise.all(Object.keys(fonts).map(function(f){return document.fonts.load('400 40px "'+f+'"')}));renderEls();update();
  $('design').scrollIntoView({behavior:'smooth'});toast('Shared design loaded. Change anything you like, then add it to your cart.');
 }catch(e){toast('Sorry, that design link did not work')}}

/* ---------- DESIGN IT FOR ME (customer sends an idea, shop replies with a quote) ---------- */
var reqPhotos=[];
function photoToJpeg(f){return new Promise(function(res,rej){
 if(!/^image\//.test(f.type))return rej(new Error('Please choose a picture file'));
 if(f.size>15*1024*1024)return rej(new Error('That picture is over 15 MB'));
 var rd=new FileReader();rd.onload=function(){var im=new Image();im.onload=function(){
  var s=Math.min(1,1600/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);
  var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.85))};
  im.onerror=function(){rej(new Error('That picture could not be opened'))};im.src=rd.result};rd.readAsDataURL(f)})}
function renderReqThumbs(){$('reqThumbs').innerHTML=reqPhotos.map(function(p,i){
 return '<div class="req-thumb"><img src="'+p+'" alt="Photo '+(i+1)+'"><button type="button" data-i="'+i+'" aria-label="Remove photo">&times;</button></div>'}).join('')}
async function addReqPhotos(files){
 for(var f of Array.from(files)){if(reqPhotos.length>=3){toast('You can add up to 3 pictures');break}
  try{reqPhotos.push(await photoToJpeg(f))}catch(e){toast(e.message)}}
 renderReqThumbs()}
async function submitRequest(ev){ev.preventDefault();var fd=new FormData($('reqForm')),body={};fd.forEach(function(v,k){body[k]=String(v)});
 body.style=find(STYLES,body.style).name;body.color=find(COLORS,body.color).name;body.photos=reqPhotos;
 $('reqBtn').disabled=true;$('reqBtn').textContent='Sending...';$('reqMsg').textContent='';
 try{var r=await fetch('/api/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  var d=await r.json();if(!r.ok)throw new Error(d.error||'could not send');
  $('reqForm').innerHTML='<div class="req-done"><h3>Thanks, '+body.name.replace(/[<>&"]/g,'')+'!</h3><p>We got your idea. We will get back to you soon with a design and a price. You don\'t pay anything until you\'re happy with it.</p>'+
   '<p class="hint">Questions? Call or text 220-204-0090.</p></div>';reqPhotos=[]}
 catch(e){$('reqMsg').textContent='Sorry, that did not send: '+e.message+' You can also call or text 220-204-0090.';$('reqBtn').disabled=false;$('reqBtn').textContent='Send my idea'}}

/* ---------- CHECKOUT -> SQUARE ---------- */
async function submitOrder(ev){ev.preventDefault();var fd=new FormData($('coForm')),customer={};fd.forEach(function(v,k){customer[k]=String(v).trim()});
 $('payBtn').disabled=true;$('payBtn').textContent='Preparing secure checkout...';$('coMsg').textContent='';
 try{var r=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({customer:customer,items:cart.map(function(i){return{style:i.style,styleName:i.styleName,colorName:i.colorName,size:i.size,qty:i.qty,lines:itemLines(i).map(function(l){return{size:l.size,qty:l.qty}}),front:i.front,back:i.back,frontSize:i.frontSize||'large',backSize:i.backSize||'large',summary:i.summary,files:i.files,mockups:i.mockups}})})});
  var d=await r.json();if(!r.ok||!d.url)throw new Error(d.error||'Checkout failed');location.href=d.url}
 catch(e){$('coMsg').textContent='Sorry, something went wrong: '+e.message+'. Please try again or email us.';$('payBtn').disabled=false;$('payBtn').textContent='Continue to secure payment'}}

/* ---------- DESIGN IDEAS GALLERY (sample shirts people can start from) ---------- */
/* Artwork for the sample shirts, drawn as SVG and turned into PNG pictures when the page loads. */
var GOLD='<linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c2"/><stop offset=".35" stop-color="#f0cf6a"/><stop offset=".6" stop-color="#a87b19"/><stop offset=".8" stop-color="#f7dc7c"/><stop offset="1" stop-color="#9c7212"/></linearGradient>';
function sparkle(x,y,r,col){return '<path fill="'+col+'" d="M'+x+' '+(y-r)+' Q'+(x+r*.18)+' '+(y-r*.18)+' '+(x+r)+' '+y+' Q'+(x+r*.18)+' '+(y+r*.18)+' '+x+' '+(y+r)+' Q'+(x-r*.18)+' '+(y+r*.18)+' '+(x-r)+' '+y+' Q'+(x-r*.18)+' '+(y-r*.18)+' '+x+' '+(y-r)+'Z"/>'}
function sparkles(seed,n,w,h,col){var r=seeded(seed),o='';for(var i=0;i<n;i++)o+=sparkle(Math.round(r()*w),Math.round(r()*h),Math.round(6+r()*16),col);return o}
function dots(seed,n,w,h,col){var r=seeded(seed),o='';for(var i=0;i<n;i++)o+='<circle cx="'+(r()*w).toFixed(1)+'" cy="'+(r()*h).toFixed(1)+'" r="'+(.6+r()*1.8).toFixed(1)+'" fill="'+col+'" opacity="'+(.3+r()*.7).toFixed(2)+'"/>';return o}
function burstLines(cx,cy,R,n,col,seed){var r=seeded(seed),o='';for(var i=0;i<n;i++){var a=i/n*Math.PI*2,l=R*(.6+r()*.4),x1=cx+Math.cos(a)*R*.18,y1=cy+Math.sin(a)*R*.18,x2=cx+Math.cos(a)*l,y2=cy+Math.sin(a)*l;
 o+='<line x1="'+x1.toFixed(1)+'" y1="'+y1.toFixed(1)+'" x2="'+x2.toFixed(1)+'" y2="'+y2.toFixed(1)+'" stroke="'+col+'" stroke-width="5" stroke-linecap="round"/><circle cx="'+x2.toFixed(1)+'" cy="'+y2.toFixed(1)+'" r="5" fill="#fff6c2"/>'}return o}
var GFX_SVG={
 /* gold fireworks for New Year */
 fireworks:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 300"><defs>'+GOLD+'</defs>'+burstLines(110,110,95,22,'url(#gd)',3)+burstLines(390,95,85,20,'url(#gd)',7)+burstLines(250,60,55,16,'#ffffff',11)+
  sparkles(5,14,500,300,'#fff6c2')+dots(9,120,500,300,'#f0cf6a')+'</svg>',
 /* jewelled gold crown for Birthday Queen */
 crown:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260"><defs>'+GOLD+'<radialGradient id="rb"><stop offset="0" stop-color="#ff8a98"/><stop offset=".6" stop-color="#d0002a"/><stop offset="1" stop-color="#5e0012"/></radialGradient></defs>'+
  '<path d="M40 210 L20 70 L110 140 L200 30 L290 140 L380 70 L360 210 Z" fill="url(#gd)" stroke="#6b4c0c" stroke-width="5"/>'+
  '<rect x="38" y="200" width="324" height="40" rx="8" fill="url(#gd)" stroke="#6b4c0c" stroke-width="5"/>'+
  '<circle cx="200" cy="150" r="26" fill="url(#rb)" stroke="#fff6c2" stroke-width="4"/><circle cx="110" cy="170" r="16" fill="url(#rb)" stroke="#fff6c2" stroke-width="3"/><circle cx="290" cy="170" r="16" fill="url(#rb)" stroke="#fff6c2" stroke-width="3"/>'+
  '<circle cx="20" cy="66" r="12" fill="#fff"/><circle cx="200" cy="26" r="14" fill="#fff"/><circle cx="380" cy="66" r="12" fill="#fff"/>'+
  [80,120,160,200,240,280,320].map(function(x){return '<circle cx="'+x+'" cy="220" r="7" fill="#fff" stroke="#c9a23c" stroke-width="2"/>'}).join('')+
  dots(21,90,400,250,'#ffffff')+sparkles(4,6,400,260,'#ffffff')+'</svg>',
 /* ruby glitter heart for Valentine's */
 heart:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 380"><defs>'+GOLD+'<linearGradient id="hr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5c76"/><stop offset=".5" stop-color="#d0002a"/><stop offset="1" stop-color="#6b0014"/></linearGradient>'+
  '<clipPath id="hc"><path d="M200 350 C60 260 10 180 30 110 C50 40 150 20 200 95 C250 20 350 40 370 110 C390 180 340 260 200 350 Z"/></clipPath></defs>'+
  '<path d="M200 350 C60 260 10 180 30 110 C50 40 150 20 200 95 C250 20 350 40 370 110 C390 180 340 260 200 350 Z" fill="url(#hr)" stroke="url(#gd)" stroke-width="14"/>'+
  '<g clip-path="url(#hc)">'+dots(31,600,400,380,'#ffffff')+'<ellipse cx="120" cy="110" rx="60" ry="28" fill="#fff" opacity=".25" transform="rotate(-30 120 110)"/></g>'+
  sparkles(8,7,400,380,'#fff6c2')+'</svg>',
 /* gold swirl ribbon under text */
 swash:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 90"><defs>'+GOLD+'</defs><path d="M20 60 C120 10 200 80 250 45 C300 10 380 80 480 30" fill="none" stroke="url(#gd)" stroke-width="9" stroke-linecap="round"/>'+
  '<path d="M60 70 C150 40 210 85 250 62 C290 40 360 85 440 55" fill="none" stroke="url(#gd)" stroke-width="4" stroke-linecap="round" opacity=".8"/>'+sparkle(250,45,14,'#fff6c2')+sparkle(30,58,9,'#fff6c2')+sparkle(470,32,9,'#fff6c2')+'</svg>'
};
/* Full-colour artwork saved as files next to index.html on GitHub */
var GFX_FILES={xmasCat:'christmas-mood.webp'};
var GFX={};   // finished pictures, filled in by loadGfx()
function loadFiles(){return Promise.all(Object.keys(GFX_FILES).map(function(k){return new Promise(function(res){
 var im=new Image();im.onload=function(){GFX[k]={src:GFX_FILES[k],ar:im.naturalHeight/im.naturalWidth,img:im};res()};im.onerror=function(){res()};im.src=GFX_FILES[k]})}))}
function loadGfx(){return Promise.all([loadFiles()].concat(Object.keys(GFX_SVG).map(function(k){return new Promise(function(res){
 var im=new Image();im.onload=function(){var w=im.naturalWidth||400,h=im.naturalHeight||400,sc=1000/Math.max(w,h),c=document.createElement('canvas');
  c.width=Math.round(w*sc);c.height=Math.round(h*sc);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  var png=new Image();png.onload=function(){GFX[k]={src:c.toDataURL('image/png'),ar:c.height/c.width,img:png};res()};png.src=c.toDataURL('image/png')};
 im.onerror=function(){res()};im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(GFX_SVG[k])})})))}
/* G = a line of text, P = a picture. x / y = position in the print box (0 to 1), size = width vs the print box. */
function G(text,font,size,x,y,color,o){o=o||{};return{type:'text',text:text,font:font,color:color,stroke:o.stroke||'#000000',strokeW:o.strokeW||0,
 curve:o.curve||0,bold:!!o.bold,italic:false,size:size,x:x,y:y,rot:o.rot||0}}
function P(key,size,x,y,rot){return{type:'img',gfx:key,size:size,x:x,y:y,rot:rot||0}}
var GALLERY=[
 {name:'Christmas mood',color:'black',els:[P('xmasCat',1,.5,.42)]},
 {name:'Happy New Year',color:'black',els:[P('fireworks',1,.5,.16),G('Happy','Pacifico',.62,.5,.3,'gold',{stroke:'#3a2a05',strokeW:3,rot:-6}),
   G('NEW YEAR','Playfair Display',.82,.5,.46,'silver',{bold:true,stroke:'#111111',strokeW:2}),G('2027','Anton',.6,.5,.64,'gold',{stroke:'#3a2a05',strokeW:4}),P('swash',.85,.5,.8)]},
 {name:"Valentine's Day",color:'black',els:[P('heart',.78,.5,.38),G('Be Mine','Pacifico',.78,.5,.36,'#ffffff',{stroke:'#5e0012',strokeW:5,rot:-6}),
   G('XOXO','Playfair Display',.5,.5,.72,'rosegold',{bold:true,stroke:'#111111',strokeW:2}),P('swash',.75,.5,.84)]},
 {name:'Birthday Queen',color:'black',els:[P('crown',.55,.5,.13),G('Birthday','Pacifico',.9,.5,.36,'ruby',{stroke:'#ffffff',strokeW:4,rot:-5}),
   G('QUEEN','Playfair Display',.75,.5,.56,'gold',{bold:true,stroke:'#3a2a05',strokeW:2}),P('swash',.85,.5,.7),G('Your Name','Dancing Script',.55,.5,.84,'silver',{bold:true})]}
];
/* copies an idea's pieces, ready to draw or load into the designer */
function galleryList(g){return g.els.map(function(e){var c=JSON.parse(JSON.stringify(e));
 if(c.type==='img'){var art=GFX[c.gfx];if(!art)return null;c.src=art.src;c.ar=art.ar;delete c.gfx}
 else{var tc=textCanvas(c,120);c.ar=tc.height/tc.width}
 return c}).filter(Boolean)}
/* draws pictures from the ready-made PNGs so they appear straight away */
function drawGalleryEls(ctx,list,area){list.forEach(function(e){
 var art=null;if(e.type==='img')Object.keys(GFX).forEach(function(k){if(GFX[k].src===e.src)art=GFX[k].img});
 var src=e.type==='text'?textCanvas(e,160):art;if(!src)return;
 var w=e.size*area.w,h=w*e.ar;ctx.save();ctx.translate(area.x+e.x*area.w,area.y+e.y*area.h);ctx.rotate(e.rot*Math.PI/180);
 ctx.drawImage(src,-w/2,-h/2,w,h);ctx.restore()})}
function drawGallery(){
 document.querySelectorAll('#galleryGrid canvas').forEach(function(cv){var g=GALLERY[+cv.getAttribute('data-g')],list=galleryList(g);
  var missing=g.els.some(function(e){return e.type==='img'&&!GFX[e.gfx]});cv.closest('.g-card').style.display=missing?'none':'';if(missing)return;
  var ctx=cv.getContext('2d');drawGarment(ctx,'tee',find(COLORS,g.color).hex,'front');drawGalleryEls(ctx,list,AREA.front);
  var band=bandFor(designInches('front',list));
  cv.parentNode.querySelector('.g-price').textContent='from $'+priceOf('tee','m',true,false,band,band)})}
function useGallery(i){var g=GALLERY[i];snapshot();
 if(inStock(COLORS_IN_STOCK,g.color))state.color=g.color;state.style='tee';
 var list=galleryList(g);list.forEach(function(e){e.id=uid++});
 state.els={front:list,back:[]};state.sel=null;setView('front');renderEls();update();
 setTimeout(function(){renderEls();update()},300);   // redraw once pictures have loaded
 $('design').scrollIntoView({behavior:'smooth'});toast('Design added. Tap any text to change it to yours.')}
function buildGallery(){
 var anchor=$('design');if(!anchor)return;
 var css=document.createElement('style');
 css.textContent='.gallery{padding:48px 16px;max-width:1200px;margin:0 auto}.gallery h2{margin:0 0 6px;text-align:center}'+
  '.gallery .g-sub{text-align:center;margin:0 0 24px;opacity:.75}'+
  '.g-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}@media(max-width:900px){.g-grid{grid-template-columns:repeat(2,1fr)}}'+
  '.g-card{border:1px solid rgba(0,0,0,.1);border-radius:16px;overflow:hidden;background:#fff;color:#111;display:flex;flex-direction:column;transition:transform .15s,box-shadow .15s}'+
  '.g-card:hover{transform:translateY(-3px);box-shadow:0 10px 24px rgba(0,0,0,.12)}'+
  '.g-card canvas{width:100%;height:auto;display:block;background:radial-gradient(circle at 50% 30%,#6b5a2e,#1a1408 75%)}'+'.g-card{background:#111;color:#fff;border-color:#2a2a2a}'+'.g-card .g-price{color:#f0cf6a;opacity:1}'+
  '.g-info{padding:12px 14px 14px;display:flex;flex-direction:column;gap:8px}.g-row{display:flex;justify-content:space-between;align-items:baseline;gap:8px}'+
  '.g-name{font-weight:700}.g-price{font-size:13px;opacity:.7;white-space:nowrap}';
 document.head.appendChild(css);
 anchor.insertAdjacentHTML('beforebegin','<section class="gallery" id="ideas"><h2>Need ideas? Start with one of these</h2>'+
  '<p class="g-sub">Pick a design, then change the words, colours and size to make it yours.</p><div class="g-grid" id="galleryGrid">'+
  GALLERY.map(function(g,i){return '<div class="g-card"><canvas width="600" height="680" data-g="'+i+'" aria-label="'+g.name+' shirt design"></canvas>'+
   '<div class="g-info"><div class="g-row"><span class="g-name">'+g.name+'</span><span class="g-price"></span></div>'+
   '<button class="btn accent block" type="button" data-use="'+i+'">Make it mine</button></div></div>'}).join('')+'</div></section>');
 $('galleryGrid').addEventListener('click',function(ev){var b=ev.target.closest('[data-use]');if(b)useGallery(+b.getAttribute('data-use'))});
 var fonts={};GALLERY.forEach(function(g){g.els.forEach(function(e){if(e.font)fonts[e.font]=1})});
 Promise.all([loadGfx()].concat(Object.keys(fonts).map(function(f){return document.fonts.load('400 40px "'+f+'"').catch(function(){})}))).then(drawGallery);
 document.fonts.ready.then(function(){if(Object.keys(GFX).length)drawGallery()})}

/* ---------- PICTURE IN THE TOP-RIGHT OF THE BANNER ---------- */
var HERO_PIC='dear-santa.webp';   // change to another picture file any time
function buildHeroPic(){
 var h1=document.querySelector('h1'),box=h1&&(h1.closest('section')||h1.closest('header'));
 if(!box||box.contains($('design')))return;
 if(getComputedStyle(box).position==='static')box.style.position='relative';
 var css=document.createElement('style');
 css.textContent='.hero-pic{position:absolute;right:5%;top:50%;width:min(30vw,380px);transform:translateY(-50%) rotate(4deg);'+
  'filter:drop-shadow(0 18px 30px rgba(0,0,0,.35));pointer-events:none;z-index:1;animation:heroFloat 6s ease-in-out infinite}'+
  '@keyframes heroFloat{0%,100%{transform:translateY(-50%) rotate(4deg)}50%{transform:translateY(-54%) rotate(2deg)}}'+
  '@media(max-width:900px){.hero-pic{display:none}}@media(prefers-reduced-motion:reduce){.hero-pic{animation:none}}';
 document.head.appendChild(css);
 var im=new Image();im.className='hero-pic';im.alt='Custom shirt design';im.onload=function(){box.appendChild(im)};im.src=HERO_PIC}

/* ---------- GOOGLE REVIEWS (real reviews, initials only) ---------- */
var REVIEW_SCORE='4.8',REVIEW_COUNT='111';
/* Swap this for your own Google review link if you like (Google Business Profile > Ask for reviews) */
var REVIEWS_LINK='https://www.google.com/maps/search/?api=1&query=CustomTshirt73+Columbus+Ohio';
var REVIEWS=[
 {who:'J.E.',text:'They were super friendly, even laughed at the meme I wanted printed! Took less than 10 minutes to get two shirts made, very good quality. Very happy I found them!'},
 {who:'T.A.',text:'Great work on spur of the moment'},
 {who:'I.F.',text:'He funny and cool and very sweet'}
];
function buildReviews(){
 var ideas=$('ideas');if(!ideas)return;
 var css=document.createElement('style');
 css.textContent='.reviews{max-width:1200px;margin:0 auto;padding:8px 16px 44px;text-align:center}.reviews h2{margin:0 0 6px}'+
  '.rv-score{display:inline-flex;align-items:center;gap:10px;margin:0 0 22px;font-size:17px}.rv-score b{font-size:30px}.rv-stars{color:#f2b705;font-size:22px;letter-spacing:2px}'+
  '.rv-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;text-align:left}'+
  '.rv{padding:20px;border-radius:16px;border:1px solid rgba(0,0,0,.1);background:#fff;color:#111;display:flex;flex-direction:column;gap:10px}'+
  '.rv q{font-size:16px;line-height:1.45;quotes:"\\201C" "\\201D"}.rv-who{display:flex;align-items:center;gap:8px;font-size:14px;opacity:.8;margin-top:auto}'+
  '.rv-who span{display:inline-flex;width:30px;height:30px;border-radius:50%;background:#e8483c;color:#fff;align-items:center;justify-content:center;font-weight:700;font-size:12px}'+
  '.rv-link{display:inline-block;margin-top:18px;font-weight:700;color:#e8483c;text-decoration:none}.rv-link:hover{text-decoration:underline}';
 document.head.appendChild(css);
 ideas.insertAdjacentHTML('afterend','<section class="reviews" id="reviews"><h2>What our customers say</h2>'+
  '<div class="rv-score"><b>'+REVIEW_SCORE+'</b><span class="rv-stars">★★★★★</span><span>'+REVIEW_COUNT+' reviews on Google</span></div>'+
  '<div class="rv-grid">'+REVIEWS.map(function(r){return '<div class="rv"><span class="rv-stars">★★★★★</span><q>'+r.text+'</q>'+
   '<div class="rv-who"><span>'+r.who.replace(/\./g,'')+'</span>'+r.who+' &middot; Google review</div></div>'}).join('')+'</div>'+
  '<a class="rv-link" href="'+REVIEWS_LINK+'" target="_blank" rel="noopener">See all '+REVIEW_COUNT+' reviews on Google &rarr;</a></section>')}

/* ---------- SELLING SECTIONS: trust strip, how it works, group order banner ---------- */
function buildPromo(){
 var ideas=$('ideas');if(!ideas)return;
 var css=document.createElement('style');
 css.textContent='.promo-wrap{max-width:1200px;margin:0 auto;padding:0 16px}'+
  '.trust{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:32px auto 0}'+
  '.trust>div{display:flex;gap:10px;align-items:center;padding:14px 16px;border-radius:14px;background:rgba(232,72,60,.08);font-size:14px;line-height:1.3}'+
  '.trust span{font-size:24px}.trust b{display:block}'+
  '.how{padding:44px 0 4px}.how h2,.group h2{margin:0 0 6px;text-align:center}.how .g-sub{text-align:center;margin:0 0 22px;opacity:.75}'+
  '.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;counter-reset:st}'+
  '.step{padding:20px;border-radius:16px;border:1px solid rgba(0,0,0,.1);position:relative}'+
  '.step:before{counter-increment:st;content:counter(st);display:inline-flex;width:34px;height:34px;border-radius:50%;background:#e8483c;color:#fff;font-weight:800;align-items:center;justify-content:center;margin-bottom:10px}'+
  '.step b{display:block;font-size:17px;margin-bottom:4px}.step p{margin:0;opacity:.8;font-size:14px}'+
  '.group{margin:8px auto 48px;padding:32px 24px;border-radius:20px;background:#111;color:#fff;text-align:center}'+
  '.group p{margin:0 0 18px;opacity:.85}.tiers{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin:0 0 22px}'+
  '.tier{padding:12px 16px;border-radius:12px;background:rgba(255,255,255,.08);min-width:110px}.tier b{display:block;font-size:22px;color:#f2b705}.tier small{opacity:.8}'+
  '.group-btns{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}.group-btns .btn{min-width:200px}'+
  '.group-btns .ghost{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.5)}';
 document.head.appendChild(css);
 ideas.insertAdjacentHTML('beforebegin','<div class="promo-wrap">'+
  '<div class="trust">'+
   '<div><span>📍</span><div><b>Printed locally</b>Right here in Columbus, Ohio</div></div>'+
   '<div><span>🚚</span><div><b>Free pickup or USPS shipping</b>Pick up inside Saraga International Grocery</div></div>'+
   '<div><span>👕</span><div><b>No minimum order</b>Order 1 shirt or 100</div></div>'+
   '<div><span>🎨</span><div><b>Free design help</b>Send your idea, see it before you pay</div></div>'+
  '</div>'+
  '<section class="how"><h2>How it works</h2><p class="g-sub">Your own shirt in three easy steps.</p><div class="steps">'+
   '<div class="step"><b>Design it</b><p>Add your words, photos or logo, or start from one of our ideas below.</p></div>'+
   '<div class="step"><b>We print it</b><p>We print every shirt ourselves, with care.</p></div>'+
   '<div class="step"><b>Pick up or ship</b><p>Collect it free in Columbus, or we ship it to your door by USPS.</p></div>'+
  '</div></section></div>');
 ideas.insertAdjacentHTML('afterend','<div class="promo-wrap"><section class="group" id="groupOrders">'+
  '<h2>Ordering for a team, family or business?</h2><p>The more shirts in your cart, the more you save. Mix sizes in one order.</p>'+
  '<div class="tiers"><div class="tier"><b>10% off</b><small>6+ shirts</small></div><div class="tier"><b>15% off</b><small>12+ shirts</small></div>'+
  '<div class="tier"><b>20% off</b><small>24+ shirts</small></div><div class="tier"><b>25% off</b><small>50+ shirts</small></div></div>'+
  '<div class="group-btns"><button class="btn accent" type="button" id="groupStart">Start a group order</button>'+
  '<button class="btn ghost" type="button" id="groupHelp">Have us design it</button></div></section></div>');
 $('groupStart').onclick=function(){var t=$('mixToggle');if(t&&!t.checked){t.checked=true;t.dispatchEvent(new Event('change'))}
  var pt=document.querySelector('.tabs button[data-tab="product"]');if(pt)pt.click();
  $('design').scrollIntoView({behavior:'smooth'});toast('Group order is on. Add a design, then enter how many of each size.')};
 $('groupHelp').onclick=function(){var b=document.querySelector('.tabs button[data-tab="custom"]');if(b)b.click();
  $('design').scrollIntoView({behavior:'smooth'})}}

/* ---------- INIT ---------- */
function setView(v){state.view=v;state.sel=null;$('vFront').classList.toggle('active',v==='front');$('vBack').classList.toggle('active',v==='back');syncPanels();update();renderEls()}
function editSel(fn){var e=selEl();if(!e)return;fn(e);renderEls();update()}
function init(){
 build();buildGallery();buildPromo();buildReviews();buildHeroPic();update();renderEls();renderCart();syncPanels();
 document.querySelectorAll('.tabs button').forEach(function(b){b.addEventListener('click',function(){
  document.querySelectorAll('.tabs button').forEach(function(x){x.classList.toggle('active',x===b)});
  document.querySelectorAll('.tab').forEach(function(t){t.classList.toggle('hidden',t.id!=='tab-'+b.getAttribute('data-tab'))})})});
 $('qMinus').onclick=function(){state.qty=Math.max(1,state.qty-1);$('qty').value=state.qty;update()};
 $('qPlus').onclick=function(){state.qty=Math.min(500,state.qty+1);$('qty').value=state.qty;update()};
 $('qty').oninput=function(){state.qty=Math.max(1,Math.min(500,parseInt(this.value)||1));update()};
 $('addText').onclick=function(){var t=$('textInput').value.trim()||'Your Name';
  addEl({type:'text',text:t,font:$('fontSel').value||'Anton',color:state.color==='white'||state.color==='sand'||state.color==='pink'?'#111111':'#ffffff',stroke:'#000000',strokeW:0,curve:0,bold:false,italic:false,size:.7});
  document.fonts.load('400 40px "'+selEl().font+'"').then(renderEls)};
 $('textInput').oninput=function(){var v=this.value;editSel(function(e){if(e.type==='text'&&v)e.text=v})};
 $('fontSel').onchange=function(){var f=this.value;document.fonts.load('400 40px "'+f+'"').then(function(){editSel(function(e){e.font=f})})};
 $('textColors').onclick=function(ev){var b=ev.target.closest('[data-v]');if(b)editSel(function(e){e.color=b.getAttribute('data-v')})};
 $('strokeColor').oninput=function(){var v=this.value;editSel(function(e){e.stroke=v})};
 $('strokeW').oninput=function(){var v=+this.value;editSel(function(e){e.strokeW=v})};
 $('curve').oninput=function(){var v=+this.value;editSel(function(e){e.curve=v})};
 $('boldBtn').onclick=function(){editSel(function(e){e.bold=!e.bold})};$('italicBtn').onclick=function(){editSel(function(e){e.italic=!e.italic})};
 $('clipGrid').onclick=function(ev){var b=ev.target.closest('button');if(!b)return;
  addEl({type:'text',text:b.textContent,font:'Inter',color:'#e8483c',stroke:'#000000',strokeW:0,curve:0,bold:false,italic:false,size:.35})};
 var dz=$('drop'),fi=$('fileIn');dz.onclick=function(){fi.click()};dz.onkeydown=function(e){if(e.key==='Enter')fi.click()};
 fi.onchange=function(){if(fi.files[0])handleFile(fi.files[0]);fi.value=''};
 ['dragover','dragenter'].forEach(function(t){dz.addEventListener(t,function(e){e.preventDefault();dz.classList.add('drag')})});
 ['dragleave','drop'].forEach(function(t){dz.addEventListener(t,function(e){e.preventDefault();dz.classList.remove('drag')})});
 dz.addEventListener('drop',function(e){var f=e.dataTransfer.files[0];if(f)handleFile(f)});
 $('sizeRange').oninput=function(){var v=+this.value/100;editSel(function(e){e.size=v})};
 $('rotRange').oninput=function(){var v=+this.value;editSel(function(e){e.rot=v})};
 $('centerBtn').onclick=function(){snapshot();editSel(function(e){e.x=.5})};
 $('delBtn').onclick=function(){snapshot();state.els[state.view]=els().filter(function(e){return e.id!==state.sel});state.sel=null;syncPanels();renderEls();update()};
 $('dupBtn').onclick=function(){var e=selEl();if(!e)return;var c=JSON.parse(JSON.stringify(e));c.x=Math.min(1,c.x+.05);c.y=Math.min(1,c.y+.05);addEl(c)};
 $('fwdBtn').onclick=function(){var a=els(),i=a.indexOf(selEl());if(i>-1&&i<a.length-1){snapshot();a.splice(i+1,0,a.splice(i,1)[0]);renderEls()}};
 $('backBtn2').onclick=function(){var a=els(),i=a.indexOf(selEl());if(i>0){snapshot();a.splice(i-1,0,a.splice(i,1)[0]);renderEls()}};
 $('undoBtn').onclick=function(){if(history.length){future.push(JSON.stringify(state.els));restore(history.pop())}};
 $('redoBtn').onclick=function(){if(future.length){history.push(JSON.stringify(state.els));restore(future.pop())}};
 document.addEventListener('keydown',function(e){if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;
  if((e.key==='Delete'||e.key==='Backspace')&&state.sel)$('delBtn').onclick();
  if((e.ctrlKey||e.metaKey)&&e.key==='z')$('undoBtn').onclick()});
 $('stage').addEventListener('pointerdown',function(e){if(e.target.id==='shirtCanvas'||e.target.id==='stage'||e.target.id==='printArea'){state.sel=null;renderEls();syncPanels()}});
 $('vFront').onclick=function(){setView('front')};$('vBack').onclick=function(){setView('back')};
 $('addCart').onclick=addToCart;$('cartOpen').onclick=openCart;$('cartClose').onclick=closeCart;$('overlay').onclick=closeCart;
 $('cartItems').onclick=function(ev){var id=ev.target.getAttribute('data-id');if(id){cart=cart.filter(function(i){return String(i.id)!==id});saveCart();renderCart();update()}};
 $('toCheckout').onclick=function(){if(cart.length){closeCart();$('checkout').classList.remove('hidden')}};
 $('coClose').onclick=function(){$('checkout').classList.add('hidden')};$('coForm').onsubmit=submitOrder;
 addEventListener('resize',renderEls);document.fonts.ready.then(renderEls);
 loadSharedDesign();
}
document.addEventListener('DOMContentLoaded',init);
})();
