export const presentationFields = {
  menu: ['Botón de navegación móvil', 'Menú'],
  brand: ['Marca', 'SM.'], headline: ['Frase debajo del nombre (opcional)', ''],
  navProjects: ['Navegación: proyectos', 'Proyectos'], navSkills: ['Navegación: habilidades', 'Habilidades'],
  navExperience: ['Navegación: recorrido', 'Recorrido'], navContact: ['Navegación: contacto', 'Contacto'],
  account: ['Enlace a la cuenta', 'Mi cuenta'], lightMode: ['Botón de modo día', 'Modo día'], darkMode: ['Botón de modo noche', 'Modo noche'],
  primaryButton: ['Botón principal', 'Explorar proyectos'], secondaryButton: ['Botón secundario', 'Mi recorrido'],
  summaryTitle: ['Título del resumen', 'Archivo de proyectos / PDeISC'], summaryText: ['Texto del resumen', 'proyectos para mostrar lo que voy aprendiendo.'],
  summaryTags: ['Etiquetas del resumen (separadas por comas)', 'Interfaces, Lógica, Datos'],
  projectsEyebrow: ['Antetítulo de proyectos', 'Del aprendizaje a la práctica'], projectsTitle: ['Título de proyectos', 'Mis proyectos'],
  projectsUnit: ['Unidad del contador', 'proyectos'], searchLabel: ['Etiqueta del buscador', 'Buscar proyecto'],
  searchPlaceholder: ['Ayuda del buscador', 'Nombre, tecnología o tema...'], categoryLabel: ['Etiqueta de categoría', 'Categoría'],
  allCategories: ['Opción de todas las categorías', 'Todas las categorías'], clearFilters: ['Botón para limpiar filtros', 'Limpiar'],
  resultsTemplate: ['Contador ({shown} y {total})', 'Mostrando {shown} de {total} resultados'],
  emptyTitle: ['Título sin resultados', 'No encontré coincidencias'], emptyText: ['Texto sin resultados', 'Probá otra búsqueda o elegí otra categoría.'],
  showAll: ['Botón para mostrar todos', 'Mostrar todos'], showMore: ['Botón para cargar proyectos', 'Mostrar más proyectos'],
  learning: ['Detalle de aprendizaje', 'Qué aprendí'], githubButton: ['Enlace al repositorio', 'Ver código en GitHub'],
  demoButton: ['Enlace a la demo', 'Ver demo'], unavailableLink: ['Enlace no disponible', 'Enlace no disponible'], technologies: ['Etiqueta de tecnologías', 'Tecnologías'],
  skillsEyebrow: ['Antetítulo de habilidades', 'Mi caja de herramientas'], skillsTitle: ['Título de habilidades', 'Habilidades'],
  experienceEyebrow: ['Antetítulo del recorrido', 'Experiencia y formación'], experienceTitle: ['Título del recorrido', 'Mi recorrido'],
  achievementsEyebrow: ['Antetítulo de logros', 'Lo que me llevo de cada desafío'], achievementsTitle: ['Título de logros', 'Logros y aprendizajes'],
  contactEyebrow: ['Antetítulo de contacto', 'Sigamos conectados'], contactTitle: ['Título de contacto', 'Siempre hay algo nuevo por construir'],
  contactText: ['Texto de contacto', 'Podés encontrar mi código y seguir mis proyectos en GitHub.'],
  contactButton: ['Botón de contacto', 'Visitar mi perfil de GitHub'], contactUrl: ['Dirección de contacto (HTTPS o mailto)', 'https://github.com/Molinari-Santiago'],
  updated: ['Etiqueta de actualización', 'Actualizado'], backToTop: ['Enlace para volver arriba', 'Volver arriba'],
  skip: ['Salto al contenido', 'Saltar al contenido'], loading: ['Mensaje de carga', 'Cargando portfolio…'],
  loadError: ['Título de error de carga', 'No pudimos cargar el contenido'], retry: ['Botón para reintentar', 'Reintentar'],
} as const;

export type PresentationKey = keyof typeof presentationFields;
export type Presentation = Record<PresentationKey, string> & Record<string, unknown>;
export function normalizePresentation(value: Record<string, unknown>): Presentation {
  return Object.fromEntries([...Object.entries(value), ...Object.entries(presentationFields).map(([key, [, fallback]]) =>
    [key, typeof value[key] === 'string' ? value[key] : fallback])]) as Presentation;
}
export const defaultPresentation = normalizePresentation({});
