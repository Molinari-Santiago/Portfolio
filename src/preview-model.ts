import { contentSchema } from './portfolio.ts';
import type { Portfolio, Project, Mode } from './portfolio.ts';

export function previewContent(content: Portfolio, project: Project, tags: string, selection: string, dirty: boolean): Portfolio {
  if (!dirty || (!selection && !project.name.trim())) return content;
  const draft = { ...project, technologies: tags.split(',').map((tag) => tag.trim()).filter(Boolean) };
  return { ...content, projects: selection
    ? content.projects.map((item) => item.id === selection ? draft : item)
    : [draft, ...content.projects] };
}

export function parsePreviewMessage(value: unknown): { content: Portfolio; mode: Mode } | null {
  if (!value || typeof value !== 'object') return null;
  const message = value as Record<string, unknown>;
  if (message.type !== 'portfolio-preview-update' || (message.mode !== 'light' && message.mode !== 'dark')) return null;
  const content = contentSchema.safeParse(message.content);
  return content.success ? { content: content.data, mode: message.mode } : null;
}
