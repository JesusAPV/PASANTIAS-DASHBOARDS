<script setup>
import { computed, ref } from 'vue';
import { useQuasar } from 'quasar';
import { useDashboardStore } from '../../stores/dashboard.js';
import { formatDate, formatNumber } from '../../lib/format.js';

/**
 * Catálogo visual administrable (imagen, fecha e indicadores) compartido por
 * Contenido destacado y Ads. La fecha debe pertenecer a un mes con archivo cargado.
 */
const props = defineProps({
  items: { type: Array, required: true },
  metricas: { type: Array, required: true },
  singular: { type: String, required: true },
  plural: { type: String, required: true },
  tipo: { type: String, default: null },
  imagenObligatoria: { type: Boolean, default: false },
  masculino: { type: Boolean, default: false },
  guardar: { type: Function, required: true },
  eliminar: { type: Function, required: true },
});
const store = useDashboardStore();
const $q = useQuasar();
const o = computed(() => (props.masculino ? 'o' : 'a'));

const dialogo = ref(false);
const visor = ref(null);
const guardando = ref(false);
const form = ref(null);

function abrir(c) {
  form.value = {
    id: c?.id ?? null, tipo: props.tipo, fecha: c?.fecha ?? `${store.periodoKey}-01`, imagen: null, preview: c?.imagenUrl ?? null,
    metricas: Object.fromEntries(props.metricas.map(([k]) => [k, c?.metricas[k] ?? 0])),
  };
  dialogo.value = true;
}
function onImagen(file) {
  form.value.imagen = file;
  form.value.preview = file ? URL.createObjectURL(file) : form.value.preview;
}
async function enviar() {
  if (!store.periodosKeys.includes(String(form.value.fecha).slice(0, 7))) {
    $q.notify({ type: 'negative', message: 'La fecha debe pertenecer a uno de los períodos disponibles en los archivos cargados.' });
    return;
  }
  if (props.imagenObligatoria && !form.value.imagen && !form.value.preview) {
    $q.notify({ type: 'negative', message: `Agrega la imagen ${props.masculino ? 'del' : 'de la'} ${props.singular}.` });
    return;
  }
  guardando.value = true;
  try {
    await props.guardar({ ...form.value, metricas: Object.fromEntries(Object.entries(form.value.metricas).map(([k, v]) => [k, Number(v) || 0])) });
    dialogo.value = false;
    $q.notify({ type: 'positive', message: `${props.singular[0].toUpperCase()}${props.singular.slice(1)} guardad${o.value}.` });
  } catch (e) {
    $q.notify({ type: 'negative', message: e.message });
  } finally {
    guardando.value = false;
  }
}
function confirmarEliminar(c) {
  $q.dialog({ title: `Eliminar ${props.singular}`, message: 'Se eliminará el registro y su imagen. Esta acción no se puede deshacer.', cancel: true, persistent: true, ok: { label: 'Eliminar', color: 'negative', unelevated: true } })
    .onOk(() => props.eliminar(c.id).catch((e) => $q.notify({ type: 'negative', message: e.message })));
}
</script>

<template>
  <div class="content-toolbar card">
    <slot name="toolbar" />
    <q-btn v-if="store.editable" unelevated color="primary" icon="add" :label="`Registrar ${singular}`" @click="abrir()" />
  </div>

  <div v-if="!items.length" class="card empty-state"><p class="narrative">No hay {{ plural }} registrad{{ o }}s.</p></div>
  <div v-else class="content-catalog">
    <article v-for="c in items" :key="c.id" class="card content-card">
      <div v-if="c.imagenUrl" class="catalog-image">
        <img :src="c.imagenUrl" :alt="`${singular} del ${c.fecha}`" loading="lazy" />
        <button type="button" class="expand-image-btn" aria-label="Ampliar imagen" title="Ampliar imagen" @click="visor = c.imagenUrl">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" /></svg>
        </button>
      </div>
      <div v-else class="media-empty">Sin imagen</div>
      <div class="content-meta">
        <time :datetime="c.fecha">{{ formatDate(c.fecha) }}</time>
        <div v-if="store.editable" class="content-actions">
          <q-btn flat dense size="sm" icon="edit" label="Editar" @click="abrir(c)" />
          <q-btn flat dense size="sm" icon="delete" color="negative" label="Eliminar" @click="confirmarEliminar(c)" />
        </div>
      </div>
      <div class="content-metrics">
        <div v-for="[k, label, icon] in metricas" :key="k" class="content-metric" :title="label">
          <div class="content-metric-icon"><q-icon :name="icon" /></div>
          <div class="content-metric-copy"><b>{{ formatNumber(c.metricas[k]) }}</b></div>
        </div>
      </div>
    </article>
  </div>

  <q-dialog v-model="dialogo">
    <q-card v-if="form" style="min-width: min(92vw, 560px)">
      <q-card-section class="text-h6">{{ form.id ? 'Editar' : 'Registrar' }} {{ singular }}</q-card-section>
      <q-card-section class="q-gutter-md">
        <q-input v-model="form.fecha" type="date" label="Fecha" outlined dense :min="store.rangoFechas.min" :max="store.rangoFechas.max" />
        <q-file :model-value="form.imagen" label="Imagen (JPG, PNG o WEBP)" outlined dense accept="image/jpeg,image/png,image/webp" clearable @update:model-value="onImagen">
          <template #prepend><q-icon name="image" /></template>
        </q-file>
        <img v-if="form.preview" :src="form.preview" alt="Vista previa" class="form-preview" />
        <div class="manual-metrics">
          <q-input v-for="[k, label, icon] in metricas" :key="k" v-model.number="form.metricas[k]" type="number" min="0" :label="label" outlined dense>
            <template #prepend><q-icon :name="icon" size="18px" /></template>
          </q-input>
        </div>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat label="Cancelar" v-close-popup />
        <q-btn unelevated color="primary" :label="form.id ? 'Guardar cambios' : 'Crear'" :loading="guardando" @click="enviar" />
      </q-card-actions>
    </q-card>
  </q-dialog>

  <q-dialog :model-value="Boolean(visor)" @update:model-value="visor = null">
    <q-card class="visor-card"><img :src="visor" alt="" /></q-card>
  </q-dialog>
</template>
