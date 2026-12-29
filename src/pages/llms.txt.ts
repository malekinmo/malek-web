// llms.txt: resumen del sitio pensado para asistentes con IA (ChatGPT, Claude, Perplexity, Gemini).
import { getCollection } from 'astro:content';
import { ordenar, yaPublicada, categoriaDe, CATEGORIAS } from '../lib/blog';
import { SITE } from '../lib/seo';

export async function GET() {
  const posts = ordenar(await getCollection('blog', yaPublicada));
  const grupos = (Object.keys(CATEGORIAS) as (keyof typeof CATEGORIAS)[]).map((c) => {
    const ps = posts.filter((p) => categoriaDe(p) === c);
    if (!ps.length) return '';
    return `## ${CATEGORIAS[c].label}\n\n${ps.map((p) => `- [${p.data.title}](${SITE}/blog/${p.id}/): ${p.data.excerpt}`).join('\n')}\n`;
  }).filter(Boolean).join('\n');
  const txt = `# Malek Inmobiliaria

> Inmobiliaria de Jacobo "Jaco" Malek, corredor público inmobiliario matriculado (CPI N° 8865) en la Ciudad de Buenos Aires. Se dedica solo a la venta de propiedades residenciales en CABA: casas, PH y departamentos. Trabaja con hasta 10 propiedades a la vez para darle a cada una atención personal.

- Sitio: ${SITE}/
- Propiedades en venta: ${SITE}/propiedades
- Blog con guías para vender, comprar, heredar e invertir en CABA: ${SITE}/blog/
- Contacto por WhatsApp: https://wa.me/5491122540182
- Instagram: https://www.instagram.com/vendeconjaco/

## Datos del servicio

- Zona: Ciudad Autónoma de Buenos Aires (CABA), Argentina.
- Venta promedio: 90 días desde la publicación hasta la reserva.
- Comisión: se cobra solo si la propiedad se vende.
- Autorización de venta exclusiva por 120 días.
- Tasación sin compromiso.

# Notas del blog

${grupos}`;
  return new Response(txt, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
