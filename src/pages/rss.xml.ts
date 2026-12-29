// Feed RSS del blog: lo usan lectores de noticias y algunos buscadores con IA.
import { getCollection } from 'astro:content';
import { ordenar, yaPublicada } from '../lib/blog';
import { SITE } from '../lib/seo';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function GET() {
  const posts = ordenar(await getCollection('blog', yaPublicada)).slice(0, 50);
  const items = posts.map((p) => `    <item>
      <title>${esc(p.data.title)}</title>
      <link>${SITE}/blog/${p.id}/</link>
      <guid isPermaLink="true">${SITE}/blog/${p.id}/</guid>
      <pubDate>${p.data.publishDate.toUTCString()}</pubDate>
      <description>${esc(p.data.excerpt)}</description>
      <dc:creator>Jacobo Malek</dc:creator>
    </item>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Blog de Malek Inmobiliaria</title>
    <link>${SITE}/blog/</link>
    <description>Notas para vender, comprar e invertir en propiedades en CABA, escritas por Jaco Malek, corredor inmobiliario matriculado.</description>
    <language>es-AR</language>
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
