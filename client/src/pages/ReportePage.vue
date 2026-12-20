<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth.js';
import { useDashboardStore } from '../stores/dashboard.js';
import { seccionesDeMarca } from '../lib/secciones.js';
import { aplicarTema } from '../lib/tema.js';
import { vistaDeSeccion } from '../sections/index.js';
import '../styles/report.css';

/**
 * Reporte mensual imprimible (Exportar PDF). Se abre dentro de un iframe
 * oculto desde la sección Exportar; también puede visitarse directamente.
 */
const auth = useAuthStore();
const store = useDashboardStore();
const route = useRoute();
const documento = ref(null);
const estado = ref('Preparando el reporte…');
const listo = ref(false);

const marca = computed(() => auth.marcas.find((m) => m.clave === route.params.clave));
const vistas = computed(() => (store.data?.cuenta
  ? seccionesDeMarca(marca.value?.secciones).filter((s) => s.id !== 'exportar').map((s) => ({ id: s.id, ...vistaDeSeccion(s.id, store.data, true) }))
  : []));
const imprimir = () => window.print();
const avisar = (type, extra = {}) => window.parent?.postMessage({ type, ...extra }, window.location.origin);

function esperarImagenes(root, ms) {
  const pendientes = [...(root?.querySelectorAll('img') ?? [])].filter((img) => !img.complete);
  const cargas = pendientes.map((img) => new Promise((resolve) => { img.addEventListener('load', resolve, { once: true }); img.addEventListener('error', resolve, { once: true }); }));
  return Promise.race([Promise.all(cargas), new Promise((resolve) => window.setTimeout(resolve, ms))]);
}
const slug = (texto) => String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase();
const onAfterPrint = () => avisar('report-finished');

onMounted(async () => {
  try {
    if (!marca.value) throw new Error('No tienes acceso a esta marca.');
    aplicarTema(marca.value);
    await store.abrir(marca.value.id, route.params.periodo, { reporte: true });
    if (store.error) throw new Error(store.error);
    if (!store.data?.cuenta || store.data.periodo?.key !== route.params.periodo) throw new Error('El período solicitado no tiene un archivo cargado.');
    const [anio, mes] = store.data.periodo.key.split('-');
    document.title = `reporte_${slug(marca.value.nombre)}_${mes}_${anio}`;
    await nextTick();
    await Promise.all([document.fonts?.ready ?? Promise.resolve(), esperarImagenes(documento.value, 12_000)]);
    listo.value = true;
    estado.value = 'Reporte listo.';
    avisar('report-ready');
    window.addEventListener('afterprint', onAfterPrint);
    if (route.query.autoprint === '1') window.setTimeout(() => window.print(), 120);
  } catch (error) {
    estado.value = error.message || 'No se pudo preparar el reporte.';
    avisar('report-error', { message: estado.value });
  }
});
onBeforeUnmount(() => {
  window.removeEventListener('afterprint', onAfterPrint);
  store.cerrar();
});
</script>

<template>
  <div class="report-body">
    <div class="report-actions">
      <q-btn unelevated color="primary" icon="picture_as_pdf" label="Guardar PDF" :disable="!listo" @click="imprimir" />
      <span>{{ estado }}</span>
    </div>
    <main ref="documento" class="report-document" :aria-busy="!listo">
      <header class="report-cover">
        <img v-if="marca?.logoUrl" class="report-cover-logo" :src="marca.logoUrl" alt="" />
        <p>Instagram Analytics</p>
        <h1>{{ marca?.nombre ?? 'Reporte' }} · Reporte mensual</h1>
        <p>{{ store.data?.periodo?.label ?? 'Cargando período…' }}</p>
      </header>
      <section v-for="v in vistas" :id="v.id" :key="v.id" class="section">
        <component :is="v.component" v-bind="v.props" />
      </section>
    </main>
  </div>
</template>
