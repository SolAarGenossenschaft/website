import { readdirSync, readFileSync } from 'node:fs';

// What the pages must show is read from src/content, so that editors can change
// texts, projects and team without touching a test.
const read = (folder: string) =>
  readdirSync(`src/content/${folder}`)
    .filter((name) => name.endsWith('.md'))
    .map((name) => {
      const head = readFileSync(`src/content/${folder}/${name}`, 'utf8').split(/^---$/m)[1]!;
      const field = (key: string) =>
        head.match(new RegExp(`^${key}:\\s*(.+?)\\s*$`, 'm'))?.[1]?.replace(/^(["'])(.*)\1$/, '$2');
      return { title: field('title'), name: field('name'), photo: field('photo'), featured: field('featured'), order: Number(field('order')) };
    })
    .sort((a, b) => a.order - b.order);

export const projects = () => read('projects');
export const team = () => read('team');
const list = (file: string) => readFileSync(`src/content/${file}`, 'utf8').split('\n').filter((line) => line.startsWith('- ')).length;
export const documentCount = () => list('documents.yaml');
export const figureCount = () => list('figures.yaml');
