import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { defineCollection } from 'astro:content';

const markdown = (folder: string) => glob({ pattern: '*.md', base: `./src/content/${folder}` });

/** One file per section of the home page; the body is the introduction. */
const home = defineCollection({
  loader: markdown('home'),
  schema: z.object({
    eyebrow: z.string(),
    /** One entry per line */
    title: z.array(z.string()).min(1),
    /** Last part of the title, in yellow */
    accent: z.string().optional(),
    items: z
      .array(z.object({ title: z.string(), text: z.string(), note: z.string().optional() }))
      .default([]),
    listTitle: z.string().optional(),
    list: z.array(z.string()).default([]),
  }),
});

const projects = defineCollection({
  loader: markdown('projects'),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      canton: z.enum(['Aargau', 'Bern', 'Solothurn']),
      year: z.number().int().optional(),
      kwp: z.number(),
      kwh: z.number().optional(),
      images: z.array(image()).min(1),
      featured: z.boolean().default(false),
      order: z.number(),
    }),
});

const team = defineCollection({
  loader: markdown('team'),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      role: z.string(),
      photo: image().optional(),
      /** Which part of the photo stays visible, e.g. "50% 30%" */
      photoPosition: z.string().optional(),
      order: z.number(),
    }),
});

const figures = defineCollection({
  loader: file('src/content/figures.yaml'),
  schema: z.object({ value: z.string(), label: z.string(), order: z.number() }),
});

const contact = defineCollection({
  loader: file('src/content/contact.yaml'),
  schema: z.object({
    email: z.email(),
    locations: z.array(z.object({ label: z.string(), lines: z.array(z.string()) })),
  }),
});

const documents = defineCollection({
  loader: file('src/content/documents.yaml'),
  schema: z.object({
    title: z.string(),
    file: z.string(),
    order: z.number(),
  }),
});

/** Impressum and Datenschutz. */
const legal = defineCollection({
  loader: glob({ pattern: '{impressum,datenschutz}.md', base: './src/content' }),
  schema: z.object({ title: z.string(), description: z.string() }),
});

export const collections = { home, projects, team, figures, contact, documents, legal };
