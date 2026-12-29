// Datos estructurados (schema.org) para Google y para los buscadores con IA.
// Todo sale de datos confirmados del negocio; no agregar cifras nuevas acá.
export const SITE = 'https://malek.com.ar';

export const PERSONA = {
  '@type': 'Person',
  '@id': `${SITE}/#jaco`,
  name: 'Jacobo Malek',
  alternateName: 'Jaco Malek',
  jobTitle: 'Corredor Público Inmobiliario (CPI N° 8865)',
  description: 'Corredor inmobiliario matriculado en la Ciudad de Buenos Aires. Se dedica a la venta de propiedades residenciales en CABA y trabaja con hasta 10 propiedades a la vez.',
  image: `${SITE}/images/jaco.webp`,
  url: `${SITE}/`,
  worksFor: { '@id': `${SITE}/#inmobiliaria` },
  knowsAbout: ['Venta de propiedades en CABA', 'Tasación de inmuebles', 'Compra de vivienda', 'Escrituración', 'Sucesiones y venta de propiedades heredadas', 'Crédito hipotecario'],
  sameAs: ['https://www.instagram.com/vendeconjaco/'],
};

export const INMOBILIARIA = {
  '@type': 'RealEstateAgent',
  '@id': `${SITE}/#inmobiliaria`,
  name: 'Malek Inmobiliaria',
  url: `${SITE}/`,
  logo: `${SITE}/images/logo-malek.png`,
  image: `${SITE}/images/og-default.jpg`,
  telephone: '+54 9 11 2254-0182',
  areaServed: { '@type': 'City', name: 'Ciudad Autónoma de Buenos Aires' },
  address: { '@type': 'PostalAddress', addressLocality: 'Ciudad Autónoma de Buenos Aires', addressCountry: 'AR' },
  founder: { '@id': `${SITE}/#jaco` },
  sameAs: ['https://www.instagram.com/vendeconjaco/'],
};

// Toma las preguntas frecuentes de la nota: párrafos que empiezan con **¿...?**
// después del título "## Preguntas frecuentes".
export function preguntasDe(body: string): { q: string; a: string }[] {
  const i = body.search(/^##\s+Preguntas frecuentes/m);
  if (i < 0) return [];
  const resto = body.slice(i).split(/\n(?=##\s)/)[0];
  const out: { q: string; a: string }[] = [];
  const re = /^\*\*(¿[^*]+\?)\*\*\s*\n([\s\S]*?)(?=\n\s*\n|$)/gm;
  let m;
  while ((m = re.exec(resto))) {
    const a = m[2].replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`>]/g, '').trim();
    if (a) out.push({ q: m[1].trim(), a });
  }
  return out;
}

export function textoPlano(md: string): string {
  return md
    .replace(/^---[\s\S]*?---/, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*_`|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
