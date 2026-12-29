// Mapa del sitio para Google y Bing. Incluye solo páginas públicas.
import { getCollection } from 'astro:content';
import { yaPublicada } from '../lib/blog';
import { SITE } from '../lib/seo';

export async function GET() {
  const hoy = new Date().toISOString().slice(0, 10);
  const posts = await getCollection('blog', yaPublicada);
  const props = await getCollection('properties');
  const urls: { loc: string; lastmod?: string; prio: string }[] = [
    { loc: `${SITE}/`, lastmod: hoy, prio: '1.0' },
    { loc: `${SITE}/blog/`, lastmod: hoy, prio: '0.9' },
    { loc: `${SITE}/propiedades/`, lastmod: hoy, prio: '0.8' },
    ...props.map((p) => ({ loc: `${SITE}/propiedades/${p.id}/`, prio: '0.7' })),
    ...posts.map((p) => ({ loc: `${SITE}/blog/${p.id}/`, lastmod: p.data.publishDate.toISOString().slice(0, 10), prio: '0.8' })),
    { loc: `${SITE}/privacidad/`, prio: '0.2' },
    { loc: `${SITE}/terminos/`, prio: '0.2' },
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.prio}</priority></url>`).join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
