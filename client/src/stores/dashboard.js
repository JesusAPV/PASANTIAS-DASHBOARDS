import { defineStore } from 'pinia';
import { api } from '../api/client.js';
import { useAuthStore } from './auth.js';

const POLL_MS = 3000;

/** Estado del tablero de la marca activa, con sondeo pasivo de revisión. */
export const useDashboardStore = defineStore('dashboard', {
  state: () => ({
    marcaId: null,
    periodo: null,
    data: null,
    cargando: false,
    error: '',
    /** Vista de reporte imprimible: solo lectura y sin sondeo. */
    modoReporte: false,
    _timer: null,
    _fallos: 0,
  }),
  getters: {
    editable: (s) => !s.modoReporte && useAuthStore().puedeEditar,
    notas: (s) => s.data?.editorial?.notas ?? {},
    textos: (s) => s.data?.editorial?.textos ?? {},
    series: (s) => s.data?.series ?? { labels: [] },
    periodoKey: (s) => s.data?.periodo?.key ?? null,
    periodosKeys: (s) => (s.data?.periodos ?? []).map((p) => p.key),
    /** Rango de fechas válido para contenido manual: del primer al último mes con archivo. */
    rangoFechas() {
      const keys = [...this.periodosKeys].sort();
      if (!keys.length) return { min: undefined, max: undefined };
      const [anio, mes] = keys.at(-1).split('-').map(Number);
      return { min: `${keys[0]}-01`, max: `${keys.at(-1)}-${String(new Date(Date.UTC(anio, mes, 0)).getUTCDate()).padStart(2, '0')}` };
    },
  },
  actions: {
    async abrir(marcaId, periodo, { reporte = false } = {}) {
      const cambio = marcaId !== this.marcaId || periodo !== this.periodo;
      this.marcaId = marcaId;
      this.periodo = periodo ?? null;
      this.modoReporte = reporte;
      if (cambio) this.data = null;
      await this.cargar();
      if (!reporte) this._programar();
    },
    async cargar() {
      if (!this.marcaId) return;
      this.cargando = !this.data;
      this.error = '';
      try {
        const q = this.periodo ? `?periodo=${encodeURIComponent(this.periodo)}` : '';
        this.data = await api(`/dashboard/${this.marcaId}${q}`, { passive: Boolean(this.data) });
      } catch (e) {
        this.error = e.message;
      } finally {
        this.cargando = false;
      }
    },
    cerrar() {
      window.clearTimeout(this._timer);
      this._timer = null;
      this.marcaId = null;
      this.data = null;
    },
    _programar() {
      window.clearTimeout(this._timer);
      const delay = Math.min(30_000, POLL_MS * 2 ** Math.min(this._fallos, 3));
      this._timer = window.setTimeout(() => this._sondear(), delay);
    },
    async _sondear() {
      if (!this.marcaId) return;
      if (document.visibilityState === 'visible') {
        try {
          const r = await api(`/dashboard/${this.marcaId}/revision`, { passive: true });
          this._fallos = 0;
          if (this.data && r.revision !== this.data.revision) await this.cargar();
        } catch {
          this._fallos += 1;
        }
      }
      this._programar();
    },

    // ---- edición editorial (solo Administrador), siempre sobre un período ----
    // `ref` captura marca y período al escribir, para que un guardado diferido
    // no termine en otro mes si el usuario cambió de período entretanto.
    ref() {
      return { marcaId: this.marcaId, periodo: this.periodoKey };
    },
    async guardarNota(clave, texto, ref = this.ref()) {
      await api(`/dashboard/${ref.marcaId}/notas/${clave}`, { method: 'PUT', body: { periodo: ref.periodo, texto } });
      if (this.data && this.marcaId === ref.marcaId && this.periodoKey === ref.periodo) this.data.editorial.notas[clave] = texto;
    },
    async guardarTexto(clave, texto, ref = this.ref()) {
      await api(`/dashboard/${ref.marcaId}/textos/${clave}`, { method: 'PUT', body: { periodo: ref.periodo, texto } });
      if (this.data && this.marcaId === ref.marcaId && this.periodoKey === ref.periodo) this.data.editorial.textos[clave] = texto;
    },
    async guardarUbicaciones(tipo, filas) {
      await api(`/dashboard/${this.marcaId}/ubicaciones`, { method: 'PUT', body: { periodo: this.periodoKey, tipo, filas } });
      await this.cargar();
    },
    async _guardarManual(recurso, form) {
      const fd = new FormData();
      if (form.tipo) fd.append('tipo', form.tipo);
      fd.append('fecha', form.fecha);
      fd.append('metricas', JSON.stringify(form.metricas));
      if (form.imagen) fd.append('imagen', form.imagen);
      const base = `/dashboard/${this.marcaId}/${recurso}`;
      await api(form.id ? `${base}/${form.id}` : base, { method: form.id ? 'PUT' : 'POST', body: fd });
      await this.cargar();
    },
    async _eliminarManual(recurso, id) {
      await api(`/dashboard/${this.marcaId}/${recurso}/${id}`, { method: 'DELETE' });
      await this.cargar();
    },
    guardarContenido(form) {
      return this._guardarManual('contenidos', form);
    },
    eliminarContenido(id) {
      return this._eliminarManual('contenidos', id);
    },
    guardarAnuncio(form) {
      return this._guardarManual('anuncios', form);
    },
    eliminarAnuncio(id) {
      return this._eliminarManual('anuncios', id);
    },
  },
});
