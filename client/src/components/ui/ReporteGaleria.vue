<script setup>
import { computed } from 'vue';
import { formatNumber } from '../../lib/format.js';

/** Galería para el reporte PDF: páginas de hasta cuatro elementos, más recientes primero. */
const props = defineProps({
  titulo: { type: String, required: true },
  items: { type: Array, required: true },
  metricas: { type: Array, required: true },
  clase: { type: String, default: '' },
});
const paginas = computed(() => {
  const orden = [...props.items].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  return Array.from({ length: Math.ceil(orden.length / 4) }, (_, i) => orden.slice(i * 4, i * 4 + 4));
});
</script>

<template>
  <div v-if="paginas.length" class="report-content-group" :class="clase">
    <div v-for="(pagina, i) in paginas" :key="i" class="report-content-page">
      <h3>{{ titulo }}</h3>
      <div class="report-content-grid">
        <article v-for="c in pagina" :key="c.id" class="report-content-card">
          <div class="report-content-image"><img v-if="c.imagenUrl" :src="c.imagenUrl" :alt="`${titulo} del ${c.fecha}`" /></div>
          <time :datetime="c.fecha">{{ c.fecha }}</time>
          <div class="content-metrics">
            <div v-for="[k, label, icon] in metricas" :key="k" class="content-metric" :title="label">
              <div class="content-metric-icon"><q-icon :name="icon" /></div>
              <div class="content-metric-copy"><span>{{ label }}</span><b>{{ formatNumber(c.metricas[k]) }}</b></div>
            </div>
          </div>
        </article>
      </div>
    </div>
  </div>
</template>
