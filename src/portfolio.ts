import { z } from 'zod';

// Describe cada proyecto almacenado en Supabase.
const projectSchema = z.object({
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
const contentSchema = z.object({
  name: z.string(),
  role: z.string(),
  about: z.string(),
  location: z.string(),
  skills: z.array(z.object({
    title: z.string(),
    items: z.array(z.string()),
  })),
  projects: z.array(projectSchema),
  experience: z.array(z.object({
    title: z.string(),
    subtitle: z.string(),
    description: z.string(),
  })),
  achievements: z.array(z.object({
    title: z.string(),
    description: z.string(),
  })),
});

const responseSchema = z.array(z.object({
  content: contentSchema,
  updated_at: z.string(),
})).length(1);

export type Project = z.infer<typeof projectSchema>;
export type Portfolio = z.infer<typeof contentSchema>;

// Esta clave es pública y está destinada al navegador.
// Los permisos de acceso los controla Supabase mediante RLS.
const baseUrl = 'https://elbrgstkxvmkntqocuwz.supabase.co';
const publishableKey = 'sb_publishable_ValHJRz6crw9Ph1gV7Iqzg_qZAKiCKp';

// Solo lee el registro main. No crea ni modifica datos.
export async function loadPortfolio(signal: AbortSignal) {
  const response = await fetch(
    `${baseUrl}/rest/v1/portfolio?id=eq.main&select=content,updated_at`,
    {
      headers: { apikey: publishableKey },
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
