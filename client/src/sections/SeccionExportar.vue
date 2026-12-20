<script setup>
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import SectionHeading from '../components/ui/SectionHeading.vue';

const props = defineProps({ data: { type: Object, required: true } });
const route = useRoute();
const router = useRouter();
const $q = useQuasar();

const periodo = ref(props.data.periodo?.key ?? null);
const opciones = computed(() => [...props.data.periodos].reverse().map((p) => ({ label: p.label, value: p.key })));
const preparando = ref(false);

/**
 * Prepara el reporte en un iframe oculto y abre el diálogo de impresión del
 * navegador ("Guardar como PDF") sin abrir otra pestaña.
 */
function descargar() {
  if (!periodo.value) return;
  preparando.value = true;
  document.querySelector('[data-report-frame]')?.remove();
  const frame = document.createElement('iframe');
  frame.className = 'report-print-frame';
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none;';
  frame.dataset.reportFrame = 'true';
  frame.title = 'Preparación del reporte PDF';
  frame.src = router.resolve({ name: 'reporte', params: { clave: route.params.clave, periodo: periodo.value }, query: { autoprint: '1' } }).href;

  const limpiar = () => {
    window.clearTimeout(timeout);
    window.removeEventListener('message', onMessage);
    preparando.value = false;
  };
  const timeout = window.setTimeout(() => {
    limpiar();
    frame.remove();
    $q.notify({ type: 'negative', message: 'El reporte tardó demasiado en prepararse. Inténtalo nuevamente.' });
  }, 60_000);
  function onMessage(event) {
    if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return;
    const tipo = event.data?.type;
    if (tipo === 'report-ready') {
      window.clearTimeout(timeout);
      preparando.value = false;
    } else if (tipo === 'report-finished' || tipo === 'report-error') {
      limpiar();
      frame.remove();
      if (tipo === 'report-error') $q.notify({ type: 'negative', message: event.data?.message || 'No se pudo preparar el reporte.' });
    }
  }
  window.addEventListener('message', onMessage);
  document.body.append(frame);
}
</script>

<template>
  <SectionHeading title="Exportar reporte PDF" subtitle="Genera una versión imprimible con todas las secciones, gráficos, comentarios e imágenes del período." source="Reporte mensual" />
  <div class="card report-export-card">
    <q-select v-model="periodo" :options="opciones" emit-value map-options dense outlined label="Período del reporte" />
    <q-btn unelevated color="primary" icon="picture_as_pdf" :label="preparando ? 'Preparando reporte…' : 'Descargar reporte'" :loading="preparando" @click="descargar" />
    <p>Se preparará el documento y se abrirá directamente el diálogo para guardarlo como PDF.</p>
  </div>
</template>
