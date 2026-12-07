
/* ======================= v30 · PANEL DEL CLIENTE =======================
   Cada tarea de propiedad puede salir en el panel del propietario y del comprador
   (malek.com.ar/seguimiento/<slug> y /compra/<slug>).
   Campos de la tarea: grupo (etapa del panel), vista, ayuda, ayudaC, tituloP, tituloC.
   Campos de la propiedad: panel = {slug, condiciones, montos, grupos}. */
/*@@CATALOGO@@*/
const VISTAS_P={ambos:'Propietario y comprador',propietario:'Solo propietario',comprador:'Solo comprador'};
const PANEL_GM=Object.fromEntries(PANEL_G.map(g=>[g.id,g]));
const COND_P=[['valor','Valor'],['formaPago','Forma de pago'],['reserva','Reserva'],['plazoFirma','Plazo de firma'],['entrega','Entrega'],['lugarFirma','Lugar de firma'],['escribania','Escribanía'],['gastos','Gastos']];
function panelDefaults(titulo){const c=PANEL_T[titulo];if(!c)return null;return {grupo:c.g,vista:c.v||'ambos',ayuda:c.a||'',ayudaC:c.ac||'',tituloC:c.tc||''};}
const slugAuto=s=>(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/^av(enida)?\.?\s+/,'').replace(/[^a-z0-9]/g,'');
function panelDe(p){const x=(p&&p.panel)||{};return {slug:x.slug||'',condiciones:x.condiciones||{},montos:x.montos||{},grupos:x.grupos||{}};}
function panelSet(p,cambio){const cur=panelDe(get('propiedades',p.id)||p);const nx={...cur,...cambio};UNDO.quiet++;try{Store.patch('propiedades',p.id,{panel:nx});}finally{UNDO.quiet--;}}
/* las tareas nuevas de propiedad toman los textos del catálogo */
{const p0=Store.put;Store.put=function(c,id,data){
  if(c==='tareas'&&data&&data.propiedadId&&data.grupo===undefined){const d=panelDefaults(data.titulo);if(d)data={...data,...d};}
  return p0.call(this,c,id,data);};}
function panelCompletarTextos(p){let n=0;
  all('tareas').filter(t=>t.propiedadId===p.id&&!t.grupo).forEach(t=>{const d=panelDefaults(t.titulo);if(d){Store.patch('tareas',t.id,d);n++;}});
  return n;}
function panelSumarAlquiler(p){const hay=new Set(all('tareas').filter(t=>t.propiedadId===p.id).map(t=>t.titulo));let n=0;
  PANEL_ALQ.forEach((ti,i)=>{if(hay.has(ti))return;n++;const g=PANEL_T[ti].g;
    Store.put('tareas',uid('t')+i,{titulo:ti,fase:'Escritura',area:'propiedad',propiedadId:p.id,etapa:'reservada',orden:30+i,estado:'pendiente',fecha:null,origen:'manual',creado:today(),grupo:g});});
  return n;}
/* resumen de lo que ve cada cliente */
function panelResumen(p){const ts=all('tareas').filter(t=>t.propiedadId===p.id&&t.grupo);
  const ve=v=>ts.filter(t=>(t.vista||'ambos')==='ambos'||t.vista===v);
  return {prop:ve('propietario'),comp:ve('comprador'),grupos:[...new Set(ts.map(t=>t.grupo))].sort((a,b)=>panelOrden(a)-panelOrden(b))};}
const panelOrden=g=>{const i=PANEL_G.findIndex(x=>x.id===g);return i<0?99:i;};

function boxPanelCliente(p){
  const pn=panelDe(p);const slug=pn.slug||slugAuto(p.direccion);const R=panelResumen(p);
  const sinG=all('tareas').filter(t=>t.propiedadId===p.id&&!t.grupo&&PANEL_T[t.titulo]).length;
  const inp=(val,ph,on,cls)=>h('input',{value:val==null?'':val,placeholder:ph||'',class:cls||'',onchange:e=>on(e.target.value)});
  const cond=pn.condiciones;
  const setC=(k,v)=>panelSet(p,{condiciones:{...panelDe(get('propiedades',p.id)).condiciones,[k]:v.trim()}});
  const setM=(k,v)=>panelSet(p,{montos:{...panelDe(get('propiedades',p.id)).montos,[k]:v===''?null:Number(String(v).replace(/[^\d]/g,''))||0}});
  const setG=(g,k,v)=>{const gs=panelDe(get('propiedades',p.id)).grupos;panelSet(p,{grupos:{...gs,[g]:{...(gs[g]||{}),[k]:v.trim()}}});};
  const link=(ruta,txt)=>h('a',{class:'btn sm',href:'https://malek.com.ar/'+ruta+'/'+slug,target:'_blank',rel:'noopener'},txt);
  const det=h('details',{class:'fold pcl'},
    h('summary',null,'Panel del cliente',h('span',{class:'n'},R.prop.length?R.prop.length+' tareas visibles':'sin tareas visibles')),
    h('div',{class:'pcl-row'},
      F('Dirección del panel',inp(pn.slug,slug,v=>panelSet(p,{slug:slugAuto(v)}))),
      h('div',{class:'pcl-links'},link('seguimiento','Ver panel del propietario'),link('compra','Ver panel del comprador'))),
    h('div',{class:'small muted'},'Propietario ve '+R.prop.length+' tareas · comprador ve '+R.comp.length+'. Las tareas sin etapa del panel no se muestran.'),
    (sinG||!all('tareas').some(t=>t.propiedadId===p.id&&PANEL_ALQ.includes(t.titulo)))?h('div',{class:'pcl-acts'},
      sinG?h('button',{class:'btn sm primary',onclick:()=>{const n=panelCompletarTextos(p);toast(n+' tareas con textos del panel');}},'Cargar textos del panel ('+sinG+')'):null,
      !all('tareas').some(t=>t.propiedadId===p.id&&PANEL_ALQ.includes(t.titulo))?h('button',{class:'btn sm',onclick:()=>{const n=panelSumarAlquiler(p);toast('Se sumaron '+n+' tareas de cesión y entrega');}},'+ Cesión de alquiler y entrega'):null):null,
    h('div',{class:'label',style:'margin-top:10px'},'Condiciones de la operación'),
    h('div',{class:'fields pcl-f'},
      ...COND_P.map(([k,l])=>F(l,inp(cond[k],'',v=>setC(k,v)))),
      F('Inventario (uno por renglón)',h('textarea',{rows:3,onchange:e=>panelSet(p,{condiciones:{...panelDe(get('propiedades',p.id)).condiciones,inventario:e.target.value.split('\n').map(s=>s.trim()).filter(Boolean)}})},(cond.inventario||[]).join('\n')),'full'),
      F('Monto de reserva (USD)',inp(pn.montos.reserva,'5000',v=>setM('reserva',v))),
      F('Monto de refuerzo (USD)',inp(pn.montos.refuerzo,'0',v=>setM('refuerzo',v)))),
    R.grupos.length?h('div',{class:'label',style:'margin-top:10px'},'Etapas del panel'):null,
    ...R.grupos.map(g=>{const d=PANEL_GM[g]||{titulo:g,detalle:'',detalleC:''};const o=pn.grupos[g]||{};
      return h('div',{class:'pcl-g'},
        h('div',{class:'pcl-gh'},h('span',{class:'pill-g'},(d.fase||'')==='reserva'?'Reserva':'Escritura'),inp(o.titulo,d.titulo,v=>setG(g,'titulo',v),'pcl-gt')),
        h('div',{class:'fields'},
          F('Detalle para el propietario',h('textarea',{rows:2,placeholder:d.detalle,onchange:e=>setG(g,'detalle',e.target.value)},o.detalle||'')),
          F('Detalle para el comprador',h('textarea',{rows:2,placeholder:d.detalleC,onchange:e=>setG(g,'detalleC',e.target.value)},o.detalleC||''))));}));
  return det;
}
{const dp1=drawerProp;drawerProp=function(){const r=dp1.apply(this,arguments);if(!r)return r;
  try{const p=get('propiedades',drawer.id);
    if(p&&(['reservada','escriturada'].includes(p.etapa)||(p.panel&&p.panel.slug)||all('tareas').some(t=>t.propiedadId===p.id&&t.grupo))){
      const i=r.body.findIndex(b=>b&&b.classList&&b.classList.contains('cl-box'));
      const box=boxPanelCliente(p);if(i>=0)r.body.splice(i+1,0,box);else r.body.push(box);}
  }catch(e){console.warn(e);}
  return r;};}
/* la ficha de la tarea suma los campos del panel */
{const e1=openModalEditTarea;openModalEditTarea=function(t0){const r=e1.apply(this,arguments);
  try{const t=get('tareas',t0.id)||t0;if(!t.propiedadId)return r;
    const fx=document.querySelector('#modal .fields');if(!fx)return r;
    const st={grupo:t.grupo||'',vista:t.vista||'ambos',ayuda:t.ayuda||'',ayudaC:t.ayudaC||'',tituloP:t.tituloP||'',tituloC:t.tituloC||''};
    const save=k=>{UNDO.quiet++;try{Store.patch('tareas',t.id,{[k]:st[k]});}finally{UNDO.quiet--;}};
    const wrap=h('div',{class:'full pcl-t'});
    const pintar=()=>{const on=!!st.grupo;
      wrap.replaceChildren(
        h('div',{class:'label'},'Panel del cliente'),
        h('div',{class:'fields'},
          F('Etapa del panel',selectOf('pt-g',Object.fromEntries([['','No se muestra'],...PANEL_G.map(g=>[g.id,g.titulo])]),st.grupo,v=>{st.grupo=v;
            if(v&&!st.ayuda){const d=panelDefaults(t.titulo);if(d&&d.grupo===v){Object.assign(st,{ayuda:d.ayuda,ayudaC:d.ayudaC,tituloC:st.tituloC||d.tituloC});UNDO.quiet++;try{Store.patch('tareas',t.id,{grupo:v,ayuda:d.ayuda,ayudaC:d.ayudaC,tituloC:st.tituloC});}finally{UNDO.quiet--;}pintar();return;}}
            save('grupo');pintar();})),
          on?F('Se ve en',selectOf('pt-v',VISTAS_P,st.vista,v=>{st.vista=v;save('vista');})):null,
          on&&st.vista!=='comprador'?F('Ayuda para el propietario',h('input',{id:'pt-a',value:st.ayuda,placeholder:'Una línea que explique la tarea',onchange:e=>{st.ayuda=e.target.value.trim();save('ayuda');}}),'full'):null,
          on&&st.vista!=='propietario'?F('Ayuda para el comprador',h('input',{id:'pt-ac',value:st.ayudaC,placeholder:st.ayuda||'Si queda vacío, usa la del propietario',onchange:e=>{st.ayudaC=e.target.value.trim();save('ayudaC');}}),'full'):null,
          on&&st.vista!=='comprador'?F('Título en el panel del propietario',h('input',{id:'pt-tp',value:st.tituloP,placeholder:t.titulo,onchange:e=>{st.tituloP=e.target.value.trim();save('tituloP');}})):null,
          on&&st.vista!=='propietario'?F('Título en el panel del comprador',h('input',{id:'pt-tc',value:st.tituloC,placeholder:st.tituloP||t.titulo,onchange:e=>{st.tituloC=e.target.value.trim();save('tituloC');}})):null));};
    pintar();fx.appendChild(wrap);
  }catch(e){console.warn(e);}
  return r;};}
openModalFechaTarea=openModalEditTarea;
/* en el checklist, un ojo marca lo que ve el cliente */
{const c0=checklistProp;checklistProp=function(p){const box=c0.apply(this,arguments);
  try{box.querySelectorAll('.cl-r').forEach(row=>{const tx=row.querySelector('.cl-t');if(!tx)return;
      const t=all('tareas').find(x=>x.propiedadId===p.id&&x.titulo===tx.firstChild.textContent);
      if(t&&t.grupo){const v=t.vista||'ambos';tx.appendChild(h('span',{class:'pcl-eye',title:'Se ve en el panel: '+VISTAS_P[v].toLowerCase()},v==='ambos'?'P·C':v==='propietario'?'P':'C'));}});}catch(e){}
  return box;};}
