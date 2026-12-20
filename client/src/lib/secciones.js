export const SECCIONES = [
  { id: 'resumen', label: 'Resumen ejecutivo', icon: 'dashboard' },
  { id: 'glosario', label: 'Guía Analytics', icon: 'menu_book' },
  { id: 'estado', label: 'Estado de la cuenta', icon: 'account_circle' },
  { id: 'destacadas', label: 'Contenido destacado', icon: 'photo_library' },
  { id: 'demografia', label: 'Demografía', icon: 'groups' },
  { id: 'ubicacion', label: 'Ubicación', icon: 'place' },
  { id: 'interacciones', label: 'Interacciones', icon: 'favorite' },
  { id: 'publicaciones', label: 'Publicaciones', icon: 'article' },
  { id: 'atraccion-engagement', label: 'Atracción y Engagement', icon: 'trending_up' },
  { id: 'reels', label: 'Reels', icon: 'movie' },
  { id: 'ads', label: 'Ads', icon: 'campaign' },
  { id: 'historias', label: 'Historias', icon: 'history_toggle_off' },
  { id: 'competencia', label: 'Competencia', icon: 'leaderboard' },
  { id: 'conclusiones', label: 'Conclusiones', icon: 'fact_check' },
  { id: 'recomendaciones', label: 'Recomendaciones', icon: 'tips_and_updates' },
  { id: 'exportar', label: 'Exportar PDF', icon: 'picture_as_pdf' },
];

export function seccionesDeMarca(habilitadas) {
  if (!habilitadas?.length) return SECCIONES.filter((s) => s.id !== 'competencia');
  const set = new Set(habilitadas);
  return SECCIONES.filter((s) => set.has(s.id));
}

/** Etiqueta "Noviembre 2026" a partir de "2026-11". */
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export function etiquetaPeriodo(key) {
  const [anio, mes] = String(key ?? '').split('-').map(Number);
  return MESES[mes - 1] ? `${MESES[mes - 1]} ${anio}` : String(key ?? '');
}
