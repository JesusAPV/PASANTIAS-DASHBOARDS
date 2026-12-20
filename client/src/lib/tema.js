/** Aplica la paleta de la marca activa con data-brand + variables CSS (o la limpia si no hay marca). */
export function aplicarTema(marca) {
  const root = document.documentElement;
  const vars = ['--navy', '--navy2', '--orange', '--orange2', '--brand-soft', '--brand-border', '--gender-male'];
  vars.forEach((v) => root.style.removeProperty(v));
  for (let i = 1; i <= 12; i += 1) root.style.removeProperty(`--brand-color-${i}`);
  if (!marca) {
    delete root.dataset.brand;
    return;
  }
  root.dataset.brand = marca.clave;
  const t = marca.tema ?? {};
  const map = { '--navy': t.primary, '--navy2': t.secondary, '--orange': t.accent, '--orange2': t.accent2, '--brand-soft': t.soft, '--brand-border': t.border, '--gender-male': t.genderMale };
  for (const [k, v] of Object.entries(map)) if (v) root.style.setProperty(k, v);
  (t.palette ?? []).forEach((c, i) => root.style.setProperty(`--brand-color-${i + 1}`, c));
}
