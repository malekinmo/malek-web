/* generado por build.py desde shared/catalogo.js */
/* Catálogo del panel del cliente: grupos (etapas del panel) y textos por tarea.
   Lo usan el sistema (al cargar checklists) y el worker (como respaldo de títulos y orden).
   g: grupo · a: ayuda para el propietario · ac: ayuda para el comprador
   tc: título para el comprador · v: vista (ambos | propietario | comprador) */
const PANEL_G=[
  {id:'reserva',fase:'reserva',titulo:'Reserva firmada',detalle:'El comprador reservó la propiedad con una oferta formal.',detalleC:'Reservaste el departamento con una oferta formal.'},
  {id:'aceptacion',fase:'reserva',titulo:'Aceptación de la oferta',detalle:'Aceptaste la oferta y la reserva quedó confirmada.',detalleC:'El propietario aceptó y la reserva quedó confirmada.'},
  {id:'refuerzo',fase:'reserva',titulo:'Refuerzo',detalle:'El comprador suma dinero a la reserva como garantía de que sigue adelante.',detalleC:'Sumás dinero a la reserva como garantía de que seguís adelante.'},
  {id:'credito',fase:'escritura',titulo:'Crédito hipotecario',detalle:'El banco aprueba el crédito del comprador y tasa el departamento.',detalleC:'El banco aprueba tu crédito y tasa el departamento.'},
  {id:'escribania',fase:'escritura',titulo:'Escribanía y documentación',detalle:'Presento la operación a la escribanía y le paso los papeles del departamento.',detalleC:'Elegís la escribanía y le paso todos los papeles del departamento.'},
  {id:'fichas',fase:'escritura',titulo:'Fichas de datos personales y UIF',detalle:'Completamos y enviamos a la escribanía las fichas que pide para la escritura.',detalleC:'Completamos las fichas que pide la escribanía para la escritura.'},
  {id:'papeles',fase:'escritura',titulo:'Papeles para poder escriturar',detalle:'La escribanía revisa la historia legal del departamento para confirmar que se puede vender sin problemas.',detalleC:'La escribanía revisa la historia legal del departamento para confirmar que se puede comprar sin problemas.'},
  {id:'firma',fase:'escritura',titulo:'Fecha y lugar de firma',detalle:'Coordinamos con la escribanía el día y la hora.',detalleC:'Fijamos día, horario y lugar de la firma.'},
  {id:'alquiler',fase:'escritura',titulo:'Cesión del contrato de alquiler',detalle:'El contrato de alquiler pasa al comprador, así sigue cobrando el alquiler desde la escritura.',detalleC:'El contrato de alquiler pasa a tu nombre y cobrás el alquiler desde la escritura.'},
  {id:'escritura',fase:'escritura',titulo:'Escritura y entrega',detalle:'Firmamos, cobrás y entregás las llaves.',detalleC:'Pagás el saldo, firmás la escritura y recibís las llaves.'},
  {id:'entrega',fase:'escritura',titulo:'Entrega del departamento',detalle:'Entregás el departamento al comprador.',detalleC:'Recibís el departamento.'}
];
const PANEL_T={
  'Presentar la oferta al propietario':{g:'reserva',a:'Te acerqué la propuesta del comprador.',ac:'Le acerqué tu propuesta al propietario.',tc:'Presentar tu oferta al propietario'},
  'Presentar contraoferta':{g:'reserva',a:'Presentamos la contraoferta a las partes.'},
  'Firmar la reserva':{g:'reserva',a:'Firmaste la reserva.'},
  'Firmar el acuerdo':{g:'reserva',a:'Firmaron el acuerdo entre las partes.'},
  'Comunicar la aceptación al comprador':{g:'aceptacion',a:'Le confirmé al comprador que aceptaste.',ac:'Te avisé que el propietario aceptó tu oferta.',tc:'Confirmarte la aceptación'},
  'Agendar el refuerzo':{g:'refuerzo',a:'Coordinamos día y hora para firmarlo.'},
  'Tomar el refuerzo':{g:'refuerzo',a:'Firmamos el refuerzo.',tc:'Firmar el refuerzo'},
  'Entregar copia del refuerzo':{g:'refuerzo',a:'Te paso una copia firmada.'},
  'Vincular la propiedad al crédito en la plataforma del banco':{g:'credito',a:'El banco asocia el departamento al crédito del comprador.',ac:'El banco asocia el departamento a tu crédito.'},
  'Enviar la aceptación y el refuerzo al banco':{g:'credito',a:'El banco pide la reserva firmada.'},
  'Revisar y enviar la documentación al banco':{g:'credito',a:'Le paso al banco los papeles del departamento.'},
  'Agendar la visita del tasador':{g:'credito',a:'Coordinamos el día en que el banco tasa el departamento.'},
  'Recibir al tasador en el departamento':{g:'credito',a:'El tasador del banco visita el departamento.'},
  'Seguir el informe de tasación con el banco':{g:'credito',a:'El banco confirma el valor del departamento.'},
  'Obtener la aprobación del crédito':{g:'credito',a:'El banco aprueba el crédito.',ac:'El banco aprueba tu crédito.'},
  'Elegir la escribanía':{g:'escribania',v:'comprador',a:'Podés proponer una. Si no, te recomiendo una.'},
  'Hacer el primer contacto con la escribanía':{g:'escribania',a:'Me presento y coordinamos los próximos pasos.'},
  'Enviar la documentación a la escribanía':{g:'escribania',a:'Le paso todos los papeles del departamento.'},
  'Pedir la proforma de gastos estimada':{g:'escribania',a:'Un primer cálculo de los gastos de la escritura.'},
  'Entregar el título original a la escribanía':{g:'escribania',a:'Hay que llevar el título original.',ac:'Lo entrega el vendedor.'},
  'Completar la ficha de datos personales':{g:'fichas',a:'Los datos de los vendedores que van en la escritura.',ac:'Tus datos, tal como van en la escritura.'},
  'Completar la ficha UIF de la escribanía':{g:'fichas',a:'Declaración jurada que exige la normativa antilavado.'},
  'Completar la ficha UIF de la inmobiliaria':{g:'fichas',a:'La misma declaración, para mi registro como corredor.'},
  'Pedir los certificados de dominio e inhibición':{g:'papeles',a:'Confirman que el departamento está a tu nombre y sin embargos.',ac:'Confirman que el departamento está a nombre del vendedor y sin embargos.'},
  'Recibir los certificados de dominio e inhibición':{g:'papeles',a:''},
  'Pedir el libre deuda de expensas a la administración':{g:'papeles',a:'Constancia de que las expensas están al día.'},
  'Recibir el libre deuda de expensas':{g:'papeles',a:''},
  'Confirmar el estudio de títulos':{g:'papeles',a:'Revisan las escrituras anteriores del departamento.'},
  'Confirmar día, horario y asistentes':{g:'firma',a:'Quiénes firman y a qué hora.'},
  'Reunir el contrato de alquiler y los datos del inquilino':{g:'alquiler',a:'Copia del contrato vigente y datos de contacto del inquilino.',ac:'Te paso la copia del contrato vigente y los datos del inquilino.',tc:'Revisar el contrato de alquiler'},
  'Redactar la cesión del contrato de alquiler':{g:'alquiler',a:'La escribanía o el abogado la prepara para firmarla junto con la escritura.',ac:'Se firma junto con la escritura.',tc:'Firmar la cesión del contrato de alquiler'},
  'Notificar la cesión al inquilino':{g:'alquiler',a:'El inquilino recibe aviso formal de quién es su nuevo locador.'},
  'Juntar los últimos comprobantes de servicios':{g:'escritura',a:'Últimas facturas pagas de luz, gas, AySA y ABL.'},
  'Armar los proporcionales de servicios y expensas':{g:'escritura',a:'Calculo lo que le toca pagar a cada parte hasta el día de la firma.'},
  'Pedir la proforma de gastos final':{g:'escritura',a:'El monto exacto de los gastos, el día previo.'},
  'Dejar el departamento desocupado y limpio':{g:'escritura',v:'propietario',a:'Antes de la recorrida final.'},
  'Hacer la recorrida final con el comprador':{g:'escritura',a:'El comprador ve el departamento antes de firmar.',ac:'Ves el departamento antes de firmar.',tc:'Hacer la recorrida final'},
  'Firmar la escritura y entregar las llaves':{g:'escritura',a:'Cobrás y cerramos la operación.',ac:'Pagás el saldo y recibís las llaves.',tc:'Firmar la escritura y recibir las llaves'},
  'Coordinar con el inquilino la salida y la entrega':{g:'entrega',a:'Acordamos fecha y hora para recibir el departamento.'},
  'Entregar las llaves al comprador':{g:'entrega',a:'Cierre de la operación.',tc:'Recibir las llaves'}
};
/* Tareas que se suman con el botón "Cesión de alquiler" (propiedad alquilada). */
const PANEL_ALQ=['Reunir el contrato de alquiler y los datos del inquilino','Redactar la cesión del contrato de alquiler','Notificar la cesión al inquilino','Coordinar con el inquilino la salida y la entrega','Entregar las llaves al comprador'];

export { PANEL_G, PANEL_T, PANEL_ALQ };
