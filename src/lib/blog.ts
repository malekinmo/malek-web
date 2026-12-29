// Utilidades del blog: categoría, tiempo de lectura y orden.
export type Categoria = 'vender' | 'comprar' | 'herencias' | 'invertir';

export const CATEGORIAS: Record<Categoria, { label: string; cls: string }> = {
  vender: { label: 'Vender', cls: 'cat-vender' },
  comprar: { label: 'Comprar', cls: 'cat-comprar' },
  herencias: { label: 'Herencias', cls: 'cat-herencias' },
  invertir: { label: 'Invertir', cls: 'cat-invertir' },
};

// Si la nota no tiene categoría cargada, la deduce del título.
export function categoriaDe(post: any): Categoria {
  const c = post.data.categoria as Categoria | null | undefined;
  if (c && CATEGORIAS[c]) return c;
  const t = (post.data.title || '').toLowerCase();
  if (/hered|sucesi|condominio/.test(t)) return 'herencias';
  if (/invert|inversi|rentab/.test(t)) return 'invertir';
  if (/compr|crédito|credito|hipotecario/.test(t)) return 'comprar';
  return 'vender';
}

export function minutosDeLectura(post: any): number {
  const words = (post.body || '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function fechaLarga(d: Date): string {
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function ordenar(posts: any[]) {
  return posts.sort((a, b) => b.data.publishDate.valueOf() - a.data.publishDate.valueOf());
}
