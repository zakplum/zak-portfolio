import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const visual = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('workflow'),
    title: z.string(),
    note: z.string(),
    steps: z.array(z.object({ label: z.string(), tool: z.string() })),
  }),
  z.object({
    kind: z.literal('scores'),
    title: z.string(),
    note: z.string(),
    values: z.array(z.object({ label: z.string(), score: z.number().min(0).max(1) })),
  }),
]);

const projects = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/projects' }),
  schema: ({ image }) => z.object({
    slug: z.string(),
    order: z.number(),
    title: z.string(),
    subtitle: z.string(),
    category: z.string(),
    areas: z.array(z.string()),
    summary: z.string(),
    highlights: z.array(z.object({ value: z.string(), label: z.string() })),
    highlightNote: z.string().optional(),
    visual: visual.optional(),
    gallery: z.array(z.object({
      image: image(),
      alt: z.string().trim().min(1),
      caption: z.string().trim().min(1).optional(),
    })).optional(),
    stack: z.array(z.string()),
    context: z.string(),
    role: z.string(),
    problem: z.string(),
    contribution: z.string(),
    reportSections: z.array(z.object({ title: z.string(), body: z.string() })).optional(),
    interactionTitle: z.string(),
    interactionIntro: z.string(),
    decisions: z.array(z.object({ title: z.string(), body: z.string() })),
    limitations: z.string(),
    evidence: z.string(),
    links: z.array(z.object({ label: z.string(), url: z.string() })),
  }),
});

export const collections = { projects };
