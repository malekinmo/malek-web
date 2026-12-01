# Pipeline de notas del blog (fuente: deinmobiliarios.com/blog)

Esta carpeta no se publica en el sitio. Es el taller donde se preparan las notas.

- `notas-deinmobiliarios.xlsx` — tabla con las 416 notas relevadas, clasificadas por público y prioridad.
- `borradores/` — notas reescritas, listas para revisar. Jaco las revisa y las mueve a `src/content/blog/`.
- `portada.py` — genera la portada de marca: `python3 portada.py <slug> "<EYEBROW>" "<titular corto>"`.
- `rows.txt` — datos crudos del relevamiento (fuente de la tabla).

## Cómo elegir la próxima nota

1. Abrir la tabla, hoja "Notas". Tomar la primera fila con Estado = "Pendiente", en orden de prioridad (A, después B, después C).
2. Alternar público cuando se pueda: no hacer dos de vendedor seguidas si hay A de comprador pendientes.
3. Saltear las que en "Ángulo para Malek" dicen "Duplica…", "Ya cubierto…" o "Solo con datos actualizados" (salvo que haya datos nuevos verificados).
4. Revisar que no exista ya una nota parecida en `src/content/blog/` ni en `borradores/`.

## Cómo reescribir

- Leer el original completo (URL de la tabla). Usarlo como base de ideas, **no parafrasear**: reescribir de cero, con estructura y ejemplos propios, para que sea contenido original (también evita penalización de Google por contenido duplicado).
- **Hablarle al cliente** (dueño que vende, comprador, inversor), nunca al corredor. Si el original es para corredores, usar el "Ángulo para Malek" de la tabla.
- **Autor: Jaco Malek. Primera persona del singular siempre** ("yo", "me ocupo", "lo miro con cada dueño"). Nunca "nosotros". Voseo rioplatense, tono cercano.
- "Casa" y "hogar" para lo emocional; "propiedad" para lo técnico/transaccional.
- Solo CABA, solo venta residencial. Nada de alquileres.
- **No inventar cifras.** Datos confirmados que se pueden usar: venta promedio en 90 días de publicación a reserva; top 1% de publicaciones de CABA; vende 7 de cada 10 (el mercado 2 de cada 10); hasta 10 propiedades a la vez; comisión 3% solo si se vende; exclusividad 120 días. Cualquier otro dato de mercado: verificarlo con una fuente actual y confiable, o sacarlo. Si el original trae datos viejos (2022-2024), no copiarlos.
- Largo: 500–800 palabras. Subtítulos `##`, párrafos cortos, listas cuando ayuden.
- Números: no hace falta nada especial (la fuente ya está resuelta en el sitio).

## Formato del archivo

```
---
title: "..."
excerpt: "..."            (1-2 oraciones, ~155 caracteres, sirve de meta descripción)
coverImage: "/images/blog/<slug>.jpg"
publishDate: AAAA-MM-DD    (fecha prevista de publicación)
author: "Jaco Malek"
---
```

- Slug: corto, en minúsculas, con guiones, con la palabra clave principal.
- **Dos CTAs**, bien separados: uno a mitad de nota y otro al final, con al menos dos secciones entre medio. Formato:

```
> **Pregunta o propuesta corta.** Texto breve opcional.
>
> [📲 Hablar por WhatsApp](https://wa.me/5491122540182)
```

## Al terminar cada nota

1. Generar la portada con `portada.py` (eyebrow: "Vender tu casa", "Comprar", "Invertir" o "Barrios"; titular de 4-8 palabras).
2. En la tabla: Estado → "En borrador" y "Nota en malek.com.ar" → el slug.
3. Correr `npm run build` en una copia del sitio para confirmar que compila.

## Cuando Jaco aprueba

Jaco mueve el `.md` de `borradores/` a `src/content/blog/`, hace Commit + Push en GitHub Desktop y cambia el Estado a "Publicada".
