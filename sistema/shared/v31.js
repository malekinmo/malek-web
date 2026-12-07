
/* ======================= v31 · RESPALDO (exportar e importar) =======================
   Exporta toda la base a un archivo JSON. En la versión web se importa ese archivo. */
const RESP_COLS=['personas','oportunidades','propiedades','tareas','registro','visitas','campanas','rondas','config','recordatorios'];
async function respaldoArmar(onPaso){
  const out={version:1,fecha:new Date().toISOString(),colecciones:{}};
  for(const c of RESP_COLS){onPaso&&onPaso(c);
    const s=await db.collection(c).get();out.colecciones[c]=s.docs.map(d=>({id:d.id,data:d.data()}));}
  for(const r of out.colecciones.rondas||[]){const c='rondas/'+r.id+'/items';onPaso&&onPaso('ronda '+(r.data.nombre||r.id));
    const s=await db.collection(c).get();out.colecciones[c]=s.docs.map(d=>({id:d.id,data:d.data()}));}
  return out;}
async function respaldoDescargar(btn){
  if(!db){toast('La base no está conectada');return;}
  const dl=window.claude&&window.claude.use?await window.claude.use('downloads'):null;
  btn.disabled=true;const t0=btn.textContent;
  try{const r=await respaldoArmar(c=>{btn.textContent='Leyendo '+c+'…';});
    const n=Object.values(r.colecciones).reduce((a,l)=>a+l.length,0);
    const name='sistema-malek-respaldo-'+today()+'.json';const data=JSON.stringify(r);
    if(dl){await dl.save({filename:name,data});toast('Respaldo listo · '+n+' registros');}
    else{const a=h('a',{href:URL.createObjectURL(new Blob([data],{type:'application/json'})),download:name});document.body.appendChild(a);a.click();a.remove();toast('Respaldo listo · '+n+' registros');}
  }catch(e){console.warn(e);toast('No se pudo armar el respaldo');}
  finally{btn.disabled=false;btn.textContent=t0;}}
async function respaldoImportar(file,estado){
  const r=JSON.parse(await file.text());if(!r||!r.colecciones)throw new Error('formato');
  const cols=Object.entries(r.colecciones);let n=0;const tot=cols.reduce((a,[,l])=>a+l.length,0);
  for(const [c,l] of cols){for(let i=0;i<l.length;i+=400){
    const res=await fetch('/api/importar',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({colecciones:{[c]:l.slice(i,i+400)}})});
    const j=await res.json();if(!j.ok)throw new Error(j.error||'importar');n+=j.importados;estado(n,tot);}}
  return n;}
function openModalRespaldo(){
  const web=!!window.__SISTEMA_WEB__;
  const st=h('div',{class:'small muted'});
  const bDesc=h('button',{class:'btn primary',type:'button',onclick:e=>respaldoDescargar(e.currentTarget)},'Descargar respaldo');
  const inp=h('input',{type:'file',accept:'.json,application/json',onchange:async e=>{const f=e.target.files[0];if(!f)return;
    try{st.textContent='Importando…';const n=await respaldoImportar(f,(a,b)=>{st.textContent='Importando '+a+' de '+b+'…';});
      st.textContent='Listo: '+n+' registros. Recargando…';setTimeout(()=>location.reload(),1200);}
    catch(x){console.warn(x);st.textContent='No se pudo importar: '+(x.message||x);}}});
  openModal(h('h2',null,'Respaldo'),
    h('p',{class:'muted'},'Un archivo con todas las personas, propiedades, tareas, oportunidades, visitas y rondas.'),
    h('div',{class:'fields'},
      F('Descargar todo',bDesc,'full'),
      web?F('Importar un respaldo',inp,'full'):null,
      web?h('div',{class:'small muted full'},'Importar agrega o reemplaza registros con el mismo id. No borra nada.'):null),
    st,h('div',{class:'actions'},h('span',{class:'spacer'}),h('button',{class:'btn',onclick:closeModal},'Cerrar')));}
{const n2=renderNav;renderNav=function(){const x=n2.apply(this,arguments);
  try{const f=document.getElementById('side-foot');f&&f.append(h('button',{class:'linkish small resp-btn',type:'button',onclick:openModalRespaldo},'Respaldo'));}catch(e){}
  return x;};}
/* versión web: si la base está vacía, ofrece importar */
if(window.__SISTEMA_WEB__)setTimeout(()=>{try{if(!all('personas').length&&!all('propiedades').length&&!all('tareas').length)openModalRespaldo();}catch(e){}},5000);
/* versión web: Google se conecta con el botón propio; Notion se lee desde el servidor */
if(window.__SISTEMA_WEB__){
  try{Object.assign(GC_ERR,{google_sin_conectar:'Falta conectar Google. Tocá para conectarlo.',needs_reauth:'Falta conectar Google. Tocá para conectarlo.'});}catch(e){}
  const gEstado=async()=>{try{const r=await fetch('/api/google/estado',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:'{}'});return await r.json();}catch(e){return {};}};
  {const oc=openModalCalendar;openModalCalendar=async function(){const e=await gEstado();
    if(e.conectado)return oc.apply(this,arguments);
    openModal(h('h2',null,'Google Calendar'),
      h('p',{class:'muted'},e.configurado?'Conectá tu cuenta de Google una sola vez. Después el sistema copia seguimientos, visitas y tareas a tu calendario, y trae los cambios que hagas allá.':'Falta cargar GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en Cloudflare.'),
      h('div',{class:'actions'},h('span',{class:'spacer'}),h('button',{class:'btn ghost',onclick:closeModal},'Cancelar'),
        e.configurado?h('a',{class:'btn primary',href:'/api/google/conectar'},'Conectar con Google'):null));};}
  try{const q=new URLSearchParams(location.search).get('google');
    if(q){history.replaceState(null,'',location.pathname+location.hash);
      setTimeout(()=>{if(q==='ok'){toast('Google conectado');openModalCalendar();}else toast('No se conectó Google');},2500);}}catch(e){}
}
