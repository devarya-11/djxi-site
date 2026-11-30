import { getCollection, type CollectionEntry } from 'astro:content';

export type Project = CollectionEntry<'projects'>;

export async function getProjects(): Promise<Project[]> {
  const projects = await getCollection('projects');
  return projects.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

/** Filter labels in the order organisations first appear. */
export function orgsOf(projects: Project[]): string[] {
  return [...new Set(projects.map((p) => p.data.org))];
}

export const statusLabel = { live: 'Live', building: 'Building', internal: 'Internal' } as const;
