<script setup>
import { computed, ref } from 'vue';
import { useDashboardStore } from '../stores/dashboard.js';
import SectionHeading from '../components/ui/SectionHeading.vue';
import CatalogoManual from '../components/ui/CatalogoManual.vue';
import ReporteGaleria from '../components/ui/ReporteGaleria.vue';

const props = defineProps({ data: { type: Object, required: true }, reporte: { type: Boolean, default: false } });
const store = useDashboardStore();

const METRICAS = {
  PUBLICACION: [['views', 'Visualizaciones', 'visibility'], ['likes', 'Me gusta', 'favorite'], ['comments', 'Comentarios', 'chat_bubble'], ['shares', 'Compartidos', 'send'], ['reposts', 'Reposteos', 'repeat'], ['saves', 'Guardados', 'bookmark']],
  HISTORIA: [['reach', 'Alcance', 'groups'], ['impressions', 'Impresiones', 'visibility'], ['responses', 'Respuestas', 'chat_bubble']],
};

const tipo = ref('PUBLICACION');
const items = computed(() => props.data.editorial.contenidos.filter((c) => c.tipo === tipo.value));
/** En el reporte solo se incluye el contenido cuya fecha pertenece al período. */
const delPeriodo = (t) => props.data.editorial.contenidos.filter((c) => c.tipo === t && c.fecha.startsWith(props.data.periodo?.key ?? '-'));
const vacioReporte = computed(() => !delPeriodo('PUBLICACION').length && !delPeriodo('HISTORIA').length);
</script>

<template>
  <SectionHeading title="Contenido destacado" subtitle="Catálogo visual administrable con fecha, imagen e indicadores." source="Carga manual" />
  <template v-if="reporte">
    <ReporteGaleria titulo="Publicaciones" :items="delPeriodo('PUBLICACION')" :metricas="METRICAS.PUBLICACION" />
    <ReporteGaleria titulo="Historias" :items="delPeriodo('HISTORIA')" :metricas="METRICAS.HISTORIA" />
    <div v-if="vacioReporte" class="card empty-state"><p class="narrative">No hay publicaciones ni historias registradas para este período.</p></div>
  </template>
  <CatalogoManual
    v-else :items="items" :metricas="METRICAS[tipo]" :tipo="tipo"
    :singular="tipo === 'HISTORIA' ? 'historia' : 'publicación'" :plural="tipo === 'HISTORIA' ? 'historias' : 'publicaciones'"
    :guardar="store.guardarContenido" :eliminar="store.eliminarContenido"
  >
    <template #toolbar>
      <q-btn-toggle v-model="tipo" unelevated toggle-color="primary" :options="[{ label: 'Publicaciones', value: 'PUBLICACION' }, { label: 'Historias', value: 'HISTORIA' }]" />
    </template>
  </CatalogoManual>
</template>
