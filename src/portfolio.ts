import { z } from 'zod';

import { normalizePresentation } from './presentation.ts';

// Describe cada proyecto almacenado en Supabase, conservando sus metadatos.
export const projectSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  description: z.string(),
  learning: z.string(),
  technologies: z.array(z.string()),
  githubUrl: z.string(),
  demoUrl: z.string().nullable().optional(),
});

// Valida el contenido antes de mostrarlo.
const color = (fallback: string) => z.string().regex(/^#[0-9a-f]{6}$/i).catch(fallback);
const paletteSchema = (dark: boolean) => z.looseObject({
  accent: color(dark ? '#C4F34D' : '#216C47'), text: color(dark ? '#F1F5EE' : '#18211D'),
  background: color(dark ? '#121A16' : '#F5F6F2'), surface: color(dark ? '#19221C' : '#FFFFFF'),
});
const themeSchema = z.preprocess((value) => {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return { ...raw, light: raw.light ?? {}, dark: raw.dark ?? raw };
}, z.looseObject({
  defaultMode: z.enum(['light', 'dark', 'system']).catch('system'), allowToggle: z.boolean().catch(true),
  light: paletteSchema(false), dark: paletteSchema(true),
}));

export const contentSchema = z.looseObject({
  name: z.string(),
  role: z.string(),
  about: z.string(),
  location: z.string(),
  skills: z.array(z.looseObject({
    title: z.string(),
    items: z.array(z.string()),
  })),
  projects: z.array(projectSchema),
  experience: z.array(z.looseObject({
    title: z.string(),
    subtitle: z.string(),
    description: z.string(),
  })),
  achievements: z.array(z.looseObject({
    title: z.string(),
    description: z.string(),
  })),
  presentation: z.record(z.string(), z.unknown()).default({}).transform(normalizePresentation),
  theme: themeSchema,
});

const responseSchema = z.array(z.object({
  content: contentSchema,
  updated_at: z.string(),
})).length(1);

export type Project = z.infer<typeof projectSchema>;
export type Portfolio = z.infer<typeof contentSchema>;
export type Theme = Portfolio['theme'];
export type Mode = 'light' | 'dark';
export const defaultTheme = themeSchema.parse(undefined);

// Esta clave es pública y está destinada al navegador.
// Los permisos de acceso los controla Supabase mediante RLS.
const baseUrl = 'https://elbrgstkxvmkntqocuwz.supabase.co';
const publishableKey = 'sb_publishable_ValHJRz6crw9Ph1gV7Iqzg_qZAKiCKp';

// Lee perfil + filas de projects en una única instantánea, respetando RLS.
export async function loadPortfolio(signal: AbortSignal) {
  const response = await fetch(
    `${baseUrl}/rest/v1/portfolio_public?id=eq.main&select=content,updated_at`,
    {
      headers: { apikey: publishableKey },
      cache: 'no-store',
      signal,
    },
  );

  if (!response.ok) {
    throw new Error('No se pudo cargar el portfolio. Intentá nuevamente.');
  }

  const result = responseSchema.safeParse(await response.json());

  if (!result.success) {
    throw new Error('Los datos recibidos no tienen el formato esperado.');
  }

  return result.data[0];
}

// Permite únicamente enlaces HTTPS de GitHub.
export function safeGithubUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      url.hostname === 'github.com' &&
      !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function safeDemoUrl(value: string) {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password ? url.href : null; } catch { return null; }
}

export function safeContactUrl(value: string) {
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(value)) return value;
  return safeDemoUrl(value);
}

export function editorPatch(content: Portfolio) {
  const { name, role, location, about, skills, experience, achievements, presentation, theme } = content;
  return { name, role, location, about, skills, experience, achievements, presentation, theme };
}

// La respuesta JSONB puede tener las propiedades en otro orden.
export function sameJson(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length
      && left.every((value, index) => sameJson(value, right[index]));
  }
  const a = left as Record<string, unknown>, b = right as Record<string, unknown>;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length
    && keys.every((key) => Object.hasOwn(b, key) && sameJson(a[key], b[key]));
}
