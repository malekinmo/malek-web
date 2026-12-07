
/* ======================= v33 · NEGOCIACIÓN Y MENSAJES CON CONTEXTO =======================
   Reserva: se negocian los puntos (comprador / vendedor / acordado). Refuerzo: ya está todo acordado, se firma.
   El mensaje sigue al "Próximo". Si el próximo lo escribiste vos, no hay plantilla: se redacta con el contexto. */
RUTAS.c_reserva={nombre:'Reserva',obj:'Negociar todos los puntos entre la reserva y el refuerzo.',fin:'mismo',pasos:[
  {t:'Presentar la oferta al dueño',gap:1,m:''},
  {t:'Negociar los puntos pendientes',gap:2,m:''}]};
RUTAS.c_oferta=RUTAS.c_reserva;
RUTAS.c_refuerzo={nombre:'Refuerzo',obj:'Todo está acordado. Firmar el refuerzo.',fin:'mismo',pasos:[
  {t:'Firmar el refuerzo',gap:2,m:''}]};
const PUNTOS_NEG=['Precio','Forma de pago','Reserva y refuerzo','Fecha de escritura','Entrega','Escribanía','Inventario','Gastos'];
const NEG_PANEL={'Precio':'valor','Forma de pago':'formaPago','Reserva y refuerzo':'reserva','Fecha de escritura':'plazoFirma','Entrega':'entrega','Escribanía':'escribania','Inventario':'inventario','Gastos':'gastos'};
function negDe(o){return Array.isArray(o.negociacion)&&o.negociacion.length?o.negociacion:PUNTOS_NEG.map(p=>({p,c:'',v:'',ok:false}));}
function boxNegociacion(o){
  const L=negDe(o).map(x=>({...x}));const ref=o.etapa==='refuerzo';
  const guardar=()=>{UNDO.quiet++;try{Store.patch('oportunidades',o.id,{negociacion:L,actualizado:today()});}finally{UNDO.quiet--;}};
  const faltan=L.filter(x=>!x.ok).length;
  const res=ref?(faltan?'Quedan '+faltan+' puntos sin acordar antes del refuerzo':'Todo acordado. Falta firmar el refuerzo'):(faltan?faltan+(faltan===1?' punto sin acordar':' puntos sin acordar'):'Todo acordado. Listo para el refuerzo');
  const fila=(x,i)=>h('div',{class:'ng-r'+(x.ok?' ok':'')},
    h('input',{class:'ng-p',value:x.p,'aria-label':'Punto',onchange:e=>{x.p=e.target.value.trim()||x.p;guardar();}}),
    h('input',{value:x.c,placeholder:'Comprador','aria-label':'Quiere el comprador',onchange:e=>{x.c=e.target.value.trim();guardar();}}),
    h('input',{value:x.v,placeholder:'Vendedor','aria-label':'Quiere el vendedor',onchange:e=>{x.v=e.target.value.trim();guardar();}}),
    h('label',{class:'ng-ok',title:'Acordado'},h('input',{type:'checkbox',checked:x.ok,onchange:e=>{x.ok=e.target.checked;guardar();renderDrawer(true);}}),'Acordado'),
    h('button',{class:'ng-x',type:'button',title:'Quitar este punto','aria-label':'Quitar',onclick:()=>{L.splice(i,1);guardar();renderDrawer(true);}},'×'));
  const pr=o.propiedadId?get('propiedades',o.propiedadId):null;
  const alPanel=()=>{if(!pr)return;const cur=panelDe(pr).condiciones;const nx={...cur};let n=0;
    for(const x of L){const k=NEG_PANEL[x.p];const val=(x.c&&x.v&&x.c!==x.v)?x.c:(x.c||x.v);if(!k||!x.ok||!val)continue;
      nx[k]=k==='inventario'?val.split(/[,;\\n]/).map(s=>s.trim()).filter(Boolean):val;n++;}
    panelSet(pr,{condiciones:nx});toast(n?n+' puntos pasaron al panel de '+pr.direccion:'No hay puntos acordados para pasar');};
  return h('details',{class:'fold ng',open:ref?null:true},
    h('summary',null,h('span',{class:'f-t'},'Negociación'),h('span',{class:'f-s'+(faltan&&ref?' late':'')},res)),
    h('div',{class:'ng-h'},h('span',null,'Punto'),h('span',null,'Quiere el comprador'),h('span',null,'Quiere el vendedor'),h('span',null,'')),
    ...L.map(fila),
    h('div',{class:'msg-a'},
      h('button',{class:'btn sm ghost',type:'button',onclick:()=>{L.push({p:'Otro punto',c:'',v:'',ok:false});guardar();renderDrawer(true);}},'+ Punto'),
      h('span',{style:'flex:1'}),
      pr?h('button',{class:'btn sm',type:'button',title:'Copia lo acordado a las condiciones del panel del cliente',onclick:alPanel},'Pasar lo acordado al panel'):null));
}
/* mensaje redactado con el contexto real de la oportunidad */
async function redactarConContexto(o,ta,key,btn){
  let sample=null;try{sample=window.claude&&window.claude.use?await window.claude.use('sample'):null;}catch(e){}
  if(!sample){toast('Redactar con el contexto no está disponible en esta vista');return;}
  o=get('oportunidades',o.id)||o;const p=get('personas',o.personaId)||{};const paso=pasoActual(o);
  const prop=o.propiedadId?(get('propiedades',o.propiedadId)||{}).direccion:o.propiedadTxt;
  const hist=all('registro').filter(r=>r.oportunidadId===o.id).sort((a,b)=>(b.ts||'').localeCompare(a.ts||'')).slice(0,8).map(r=>'- '+(r.dia||(r.ts||'').slice(0,10))+': '+r.texto).join('\n');
  const ctx=['Cliente: '+(firstName(p.nombre||'')||'(sin nombre)'),
    'Tipo: '+(o.tipo==='compra'?'comprador interesado':'propietario que podría vender'),
    'Etapa: '+((o.tipo==='venta'?ETAPAS_VENTA:ETAPAS_COMPRA)[o.etapa]||o.etapa)+(o.estado==='pausa'?' (en pausa)':''),
    prop?'Propiedad: '+prop:null,
    'Próximo paso que tengo que hacer: '+((o.proximo||'').trim()||(paso?paso.t:'retomar contacto')),
    o.ultimoContacto?'Último contacto: '+o.ultimoContacto:null,
    (o.feedback||'').trim()?'Lo que dice el cliente:\n'+o.feedback.trim():null,
    (o.notas||'').trim()?'Notas mías:\n'+o.notas.trim():null,
    hist?'Historial reciente:\n'+hist:null,
    'Mensaje de base (puede no servir): '+(ta.value||'').trim()].filter(Boolean).join('\n\n');
  const prompt='Sos Jaco (Jacobo Malek), corredor inmobiliario en CABA. Escribí UN mensaje de WhatsApp para hacer el próximo paso con este cliente.\n\n'+
    'Reglas:\n- Español rioplatense, cercano y natural, como lo escribiría él.\n- Que haga exactamente el próximo paso indicado, apoyado en lo último que pasó.\n- Máximo 4 líneas cortas. Sin saludo largo. Como mucho un emoji.\n- Si conviene, cerrá con una pregunta fácil de responder.\n- No inventes datos (precios, fechas, direcciones, nombres). Si falta uno, poné [dato] entre corchetes.\n- Devolvé solo el texto del mensaje.\n\nContexto:\n'+ctx;
  const t0=btn.textContent;btn.disabled=true;btn.textContent='Redactando…';
  try{const r=await sample(prompt,{modelTier:'quick',cache:false,onText:({text})=>{ta.value=text;}});ta.value=(r.text||'').trim();ui.drafts[key]=ta.value;}
  catch(e){toast(e&&e.code==='not_granted'?'Falta permitir que el sistema use Claude':'No se pudo redactar. Probá de nuevo.');}
  finally{btn.disabled=false;btn.textContent=t0;}}
