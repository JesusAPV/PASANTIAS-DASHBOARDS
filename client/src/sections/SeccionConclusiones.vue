<script setup>
import { computed, ref, watch, onBeforeUnmount } from 'vue';
import { useDashboardStore } from '../stores/dashboard.js';
import SectionHeading from '../components/ui/SectionHeading.vue';

const props = defineProps({ data: { type: Object, required: true }, seccion: { type: String, default: 'conclusiones' }, reporte: { type: Boolean, default: false } });
const store = useDashboardStore();

const BLOQUES = {
  conclusiones: { titulo: 'Conclusiones generales', subtitulo: 'Texto editorial del cierre mensual.' },
  recomendaciones: { titulo: 'Recomendaciones', subtitulo: 'Próximas acciones sugeridas al cliente.' },
};
const clave = computed(() => (BLOQUES[props.seccion] ? props.seccion : 'conclusiones'));
const bloque = computed(() => BLOQUES[clave.value]);

const texto = ref(store.textos[clave.value] ?? '');
const estado = ref('');
let pendiente = null;
let timer;

watch(() => store.textos[clave.value], (t) => { if (!pendiente) texto.value = t ?? ''; });

async function guardar() {
  const { value, ref: destino, clave: k } = pendiente;
  try {
    await store.guardarTexto(k, value, destino);
    if (pendiente?.value === value) pendiente = null;
    estado.value = 'Guardado';
  } catch (e) {
    estado.value = e.message;
  }
}
function onInput(value) {
  texto.value = value;
  pendiente = { value, clave: clave.value, ref: pendiente?.ref ?? store.ref() };
  estado.value = 'Guardando…';
  window.clearTimeout(timer);
  timer = window.setTimeout(guardar, 800);
}
onBeforeUnmount(() => {
  window.clearTimeout(timer);
  if (pendiente) guardar();
});
</script>

<template>
  <template v-if="store.editable">
    <SectionHeading :title="bloque.titulo" :subtitle="bloque.subtitulo" source="Autoguardado del Administrador" />
    <div class="card editorial-card">
      <textarea class="editorial-text" :value="texto" placeholder="Escribe el texto editorial…" @input="onInput($event.target.value)" />
      <span class="copy-state" aria-live="polite">{{ estado }}</span>
    </div>
  </template>
  <template v-else-if="texto.trim() || !reporte">
    <SectionHeading :title="bloque.titulo" :subtitle="bloque.subtitulo" source="Contenido publicado" />
    <div class="card editorial-card">
      <p v-if="texto.trim()" class="editorial-text-readonly">{{ texto }}</p>
      <p v-else class="narrative">Sin contenido publicado para este período.</p>
    </div>
  </template>
</template>
