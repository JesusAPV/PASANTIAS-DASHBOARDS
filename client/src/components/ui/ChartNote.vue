<script setup>
import { ref, watch, onBeforeUnmount } from 'vue';
import { useDashboardStore } from '../../stores/dashboard.js';

const props = defineProps({ noteKey: { type: String, required: true } });
const store = useDashboardStore();

const texto = ref(store.notas[props.noteKey] ?? '');
const estado = ref('idle');
let timer;
let pendiente = null;

watch(() => store.notas[props.noteKey], (v) => { if (!pendiente) texto.value = v ?? ''; });

const labels = { idle: '', saving: 'Guardando…', saved: 'Guardado', error: 'No se pudo guardar' };

async function guardar() {
  const { value, ref: destino } = pendiente;
  try {
    await store.guardarNota(props.noteKey, value, destino);
    if (pendiente?.value === value) pendiente = null;
    estado.value = 'saved';
    window.setTimeout(() => { if (estado.value === 'saved') estado.value = 'idle'; }, 1800);
  } catch {
    estado.value = 'error';
  }
}
function onInput(value) {
  texto.value = value;
  pendiente = { value, ref: pendiente?.ref ?? store.ref() };
  estado.value = 'saving';
  window.clearTimeout(timer);
  timer = window.setTimeout(guardar, 700);
}
onBeforeUnmount(() => {
  window.clearTimeout(timer);
  if (pendiente) guardar();
});
</script>

<template>
  <div v-if="store.editable" class="chart-note" :data-note-board="noteKey">
    <label class="sr-only" :for="`note-${noteKey}`">Nota del gráfico</label>
    <textarea :id="`note-${noteKey}`" :value="texto" placeholder="Escribe una nota; se guarda automáticamente." @input="onInput($event.target.value)" />
    <span class="note-state" :class="estado" aria-live="polite">{{ labels[estado] }}</span>
  </div>
  <div v-else-if="texto.trim()" class="chart-note chart-note-readonly" :data-note-board="noteKey">
    <p class="preserve-lines">{{ texto }}</p>
  </div>
</template>
