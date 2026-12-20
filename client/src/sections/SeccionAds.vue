<script setup>
import { computed } from 'vue';
import { useDashboardStore } from '../stores/dashboard.js';
import SectionHeading from '../components/ui/SectionHeading.vue';
import CatalogoManual from '../components/ui/CatalogoManual.vue';
import ReporteGaleria from '../components/ui/ReporteGaleria.vue';

const props = defineProps({ data: { type: Object, required: true }, reporte: { type: Boolean, default: false } });
const store = useDashboardStore();

const METRICAS = [
  ['views', 'Visualizaciones', 'visibility'], ['reach', 'Alcance', 'groups'], ['likes', 'Me gusta', 'favorite'], ['saves', 'Guardados', 'bookmark'],
  ['shares', 'Compartidos', 'send'], ['comments', 'Comentarios', 'chat_bubble'], ['followers', 'Nuevos seguidores', 'person_add'],
];
const anuncios = computed(() => props.data.editorial.anuncios ?? []);
const delPeriodo = computed(() => anuncios.value.filter((a) => a.fecha.startsWith(props.data.periodo?.key ?? '-')));
</script>

<template>
  <SectionHeading title="Ads" subtitle="Anuncios administrables con imagen, fecha e indicadores de rendimiento." source="Carga manual" />
  <template v-if="reporte">
    <ReporteGaleria titulo="Anuncios" :items="delPeriodo" :metricas="METRICAS" clase="report-ads" />
    <div v-if="!delPeriodo.length" class="card empty-state"><p class="narrative">No hay anuncios registrados para este período.</p></div>
  </template>
  <CatalogoManual
    v-else :items="anuncios" :metricas="METRICAS" singular="anuncio" plural="anuncios" imagen-obligatoria masculino
    :guardar="store.guardarAnuncio" :eliminar="store.eliminarAnuncio"
  />
</template>
