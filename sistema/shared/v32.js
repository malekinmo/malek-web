
/* ======================= v32 · REPARTIR SEGUIMIENTOS VENCIDOS =======================
   Reparte los seguimientos vencidos en tandas por día hábil, sumados a lo que ya hay.
   Primero las oportunidades activas, después las pausadas. Dentro de cada grupo, la más vieja primero. */
const FERIADOS_REP=new Set(['2026-12-08','2026-12-25','2027-01-01','2027-02-15','2027-02-16','2027-03-24','2027-04-02']);
const habilRep=d=>{d=d.slice(0,10);while(esFinde(d)||FERIADOS_REP.has(d))d=addDays(d,1);return d;};
function vencidosParaRepartir(){
  const v=hoyDatos().opsVenc.slice();
  const peso=o=>o.estado==='activa'?0:1;
  return v.sort((a,b)=>peso(a)-peso(b)||(a.fecha||'9999').localeCompare(b.fecha||'9999')||(a.creado||'').localeCompare(b.creado||''));}
function planReparto(desde,porDia){
  const items=vencidosParaRepartir();const plan=[];let d=habilRep(desde);let n=0;
  for(const o of items){if(n>=porDia){d=habilRep(addDays(d,1));n=0;}plan.push([o,d]);n++;}
  return {plan,primero:plan.length?plan[0][1]:null,ultimo:plan.length?plan[plan.length-1][1]:null,dias:new Set(plan.map(x=>x[1])).size};}
function repartirVencidos(desde,porDia){
  const P=planReparto(desde,porDia);
  UNDO.quiet++;try{for(const [o,d] of P.plan)Store.patch('oportunidades',o.id,{fecha:d});}finally{UNDO.quiet--;}
  log('nota','Repartí '+P.plan.length+' seguimientos vencidos: '+porDia+' por día, del '+fmt(P.primero)+' al '+fmt(P.ultimo));
  return P;}
function openModalRepartir(){
  const st={desde:habilRep(addDays(today(),1)),por:25};
  const info=h('div',{class:'small muted'});
  const pintar=()=>{const P=planReparto(st.desde,st.por);
    info.textContent=P.plan.length?P.plan.length+(P.plan.length===1?' seguimiento en ':' seguimientos en ')+P.dias+(P.dias===1?' día hábil, del ':' días hábiles, del ')+fmt(P.primero)+' al '+fmt(P.ultimo)+'. Se suman a lo que ya tengas anotado.':'No hay seguimientos vencidos.';};
  openModal(h('h2',null,'Repartir seguimientos vencidos'),
    h('p',{class:'muted',style:'margin-top:-8px'},'Primero las oportunidades activas. Después las pausadas. Sin sábados, domingos ni feriados.'),
    h('div',{class:'fields'},
      F('Desde',h('input',{type:'date',value:st.desde,onchange:e=>{st.desde=e.target.value||st.desde;pintar();}})),
      F('Por día',h('input',{type:'number',min:5,max:100,value:st.por,onchange:e=>{st.por=Math.max(1,Number(e.target.value)||25);pintar();}}))),
    info,
    h('div',{class:'actions'},h('span',{class:'spacer'}),h('button',{class:'btn ghost',onclick:closeModal},'Cancelar'),
      h('button',{class:'btn primary',onclick:()=>{const P=repartirVencidos(st.desde,st.por);closeModal();toast(P.plan.length+' seguimientos repartidos hasta el '+fmt(P.ultimo));render();}},'Repartir')));
  pintar();}
{const hv=hoyVencido;hoyVencido=function(D){const out=hv.apply(this,arguments);
  try{if(D.opsVenc.length>1){const b=h('button',{class:'btn',onclick:openModalRepartir},'Repartir en tandas');
      const tb=out.find(x=>x&&x.classList&&x.classList.contains('toolbar'));
      if(tb)tb.appendChild(b);else out.splice(1,0,h('div',{class:'toolbar'},h('span',{style:'flex:1'}),b));}}catch(e){console.warn(e);}
  return out;};}
/* pedido del 7/12: repartir los vencidos desde el miércoles 9, de a 25 por día (se hace una sola vez) */
{const r0=render;render=function(){const x=r0.apply(this,arguments);
  try{if(!render._rep1209&&ready.oportunidades&&ready.config&&tengoLease()&&!get('config','reparto1209')&&today()<='2026-12-09'){
      render._rep1209=true;
      setTimeout(()=>{if(get('config','reparto1209'))return;const P=repartirVencidos('2026-12-09',25);
        Store.put('config','reparto1209',{hecho:new Date().toISOString(),n:P.plan.length,hasta:P.ultimo});
        toast(P.plan.length+' seguimientos vencidos repartidos desde el miércoles 9 hasta el '+fmt(P.ultimo));render();},1500);}}catch(e){}
  return x;};}
