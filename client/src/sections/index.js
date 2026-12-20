import SeccionResumen from './SeccionResumen.vue';
import SeccionGlosario from './SeccionGlosario.vue';
import SeccionEstado from './SeccionEstado.vue';
import SeccionDestacadas from './SeccionDestacadas.vue';
import SeccionDemografia from './SeccionDemografia.vue';
import SeccionUbicacion from './SeccionUbicacion.vue';
import SeccionMetricas from './SeccionMetricas.vue';
import SeccionAds from './SeccionAds.vue';
import SeccionCompetencia from './SeccionCompetencia.vue';
import SeccionConclusiones from './SeccionConclusiones.vue';
import SeccionExportar from './SeccionExportar.vue';

/** Componente de cada sección y las props opcionales que acepta. */
const MAPA = {
  resumen: [SeccionResumen],
  glosario: [SeccionGlosario],
  estado: [SeccionEstado],
  destacadas: [SeccionDestacadas, 'reporte'],
  demografia: [SeccionDemografia],
  ubicacion: [SeccionUbicacion],
  ads: [SeccionAds, 'reporte'],
  competencia: [SeccionCompetencia],
  conclusiones: [SeccionConclusiones, 'seccion', 'reporte'],
  recomendaciones: [SeccionConclusiones, 'seccion', 'reporte'],
  exportar: [SeccionExportar],
};

/** Devuelve el componente y sus props para la sección `id` (las de métricas comparten componente). */
export function vistaDeSeccion(id, data, reporte = false) {
  const [component, ...opcionales] = MAPA[id] ?? [SeccionMetricas, 'seccion'];
  const props = { data };
  if (opcionales.includes('seccion')) props.seccion = id;
  if (opcionales.includes('reporte')) props.reporte = reporte;
  return { component, props };
}
