import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const point = z.object({ lat: z.number(), lng: z.number() });

const sites = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/sites' }),
  schema: z.object({
    name: z.string(),
    aka: z.array(z.string()).default([]),
    type: z.enum(['cenote', 'system', 'underground']),
    // For a cenote: the system it belongs to (slug of a system page, or a plain name)
    system: z.string().optional(),
    systemName: z.string().optional(),
    // For a system: cenotes of the system, dived or not
    members: z
      .array(z.object({ name: z.string(), slug: z.string().optional() }))
      .default([]),
    position: point.optional(),
    access: z
      .array(z.object({ label: z.string(), lat: z.number().optional(), lng: z.number().optional(), note: z.string().optional() }))
      .default([]),
    facts: z.array(z.object({ label: z.string(), value: z.string(), source: z.string().optional() })).default([]),
    maps: z
      .array(z.object({ file: z.string(), title: z.string(), credit: z.string(), source: z.string().optional(), caption: z.string().optional() }))
      .default([]),
    sources: z.array(z.object({ title: z.string(), url: z.string() })).default([]),
    restricted: z.string().optional(),
    draft: z.boolean().default(true),
    updated: z.coerce.date(),
  }),
});

export const collections = { sites };
