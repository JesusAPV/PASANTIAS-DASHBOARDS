import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { sheetsFromXlsx } from './loaders.js';
import { parseReport } from './parser.js';
const PRIVADA = path.resolve(import.meta.dirname, '../../../../../MONTALBAN-local NOV/montalban_private');
const LIBROS = ['papelon', 'gella', 'dulfit'].flatMap((marca) =>
  ['07', '08', '09', '10', '11'].map((mm) => [marca, Number(mm), path.join(PRIVADA, `data_${marca}`, `${marca}_2026_${mm}.xlsx`)]),
);
describe('parseReport con los libros mensuales reales', () => {
  for (const [marca, mes, file] of LIBROS) {
    it.skipIf(!fs.existsSync(file))(`procesa ${path.basename(file)}`, () => {
      const started = performance.now();
      const report = parseReport(sheetsFromXlsx(fs.readFileSync(file)));
      const ms = performance.now() - started;
      const actual = report.meses.find((m) => m.mes === report.mesActual);
      expect(report.mesActual).toBe(mes);
      expect(actual.seguidores).toBeGreaterThan(0);
      expect(actual.visualizacionesTotales).toBeGreaterThan(0);
      expect(actual.visualizacionesPosts).toBeGreaterThanOrEqual(0);
      expect(report.meses.filter((m) => m.visualizacionesTotales !== undefined)).toHaveLength(1);
      expect(report.demografia.length).toBe(10);
      expect(report.competidores.length).toBeGreaterThan(0);
      expect(ms).toBeLessThan(30_000);
    });
  }
  it.skipIf(!fs.existsSync(path.join(PRIVADA, 'data_papelon/papelon_2026_11.xlsx')))('lee las visualizaciones de noviembre (Papelón)', () => {
    const report = parseReport(sheetsFromXlsx(fs.readFileSync(path.join(PRIVADA, 'data_papelon/papelon_2026_11.xlsx'))));
    const nov = report.meses.find((m) => m.mes === 11);
    expect(nov).toMatchObject({ seguidores: 35073, variacionSeguidores: 632, visualizacionesPosts: 1020, visualizacionesTotales: 20394 });
  });
});
