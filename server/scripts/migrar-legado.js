/**
 * Migra los datos del proyecto PHP "MONTALBAN-local NOV" (Papelón, Gella,
 * Dulfit) a PostgreSQL: libros mensuales (data_<marca>/<marca>_AAAA_MM.xlsx)
 * y, por período, ubicaciones, notas, conclusiones, recomendaciones,
 * publicaciones/historias destacadas y anuncios con sus imágenes.
 *
 * Solo lee los archivos del proyecto PHP (dashboard.json no se modifica).
 * Es idempotente: omite libros ya cargados (mismo hash) y contenidos repetidos.
 *
 * Uso: pnpm --filter server migrar-legado [rutaRaizLegado]
 */
import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../src/config.js';
import { prisma, ClaveTextoEditorial, TipoContenidoManual, TipoUbicacion } from '../src/lib/prisma.js';
import { procesarCarga } from '../src/modules/ingesta/ingesta.service.js';
import { guardarImagen, normalizarMetricas } from '../src/modules/dashboard/editorial.service.js';
const RAIZ = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '../../..'));
const PROYECTO = path.join(RAIZ, 'MONTALBAN-local NOV');
const PRIVADA = path.join(PROYECTO, 'montalban_private');
const FRONTEND = path.join(PROYECTO, 'frontend');
const MARCAS = ['papelon', 'gella', 'dulfit'];
const dashboardJson = path.join(PRIVADA, 'dashboard.json');
const estado = fs.existsSync(dashboardJson) ? JSON.parse(fs.readFileSync(dashboardJson, 'utf8')) : {};
const mismasMetricas = (a, b) => JSON.stringify(Object.entries(a ?? {}).sort()) === JSON.stringify(Object.entries(b ?? {}).sort());
/** Ruta local de una imagen referenciada en dashboard.json (assets públicos o uploads privados). */
function rutaImagen(relativa) {
  if (/^assets\/img\/(papelon|gella|dulfit)\/[a-z]+\/[\w.-]+$/.test(relativa ?? '')) return path.join(FRONTEND, relativa);
  if (/^uploads\/(papelon|gella|dulfit)\/\d{4}-\d{2}\/[\w-]+\.jpg$/.test(relativa ?? '')) return path.join(PRIVADA, relativa);
  return null;
}
async function cargarLibros(marca, adminId) {
  const dir = path.join(PRIVADA, `data_${marca.clave}`);
  if (!fs.existsSync(dir)) return console.warn(`  Carpeta no encontrada: ${dir}`);
  const patron = new RegExp(`^${marca.clave}_(20\\d{2})_(0[1-9]|1[0-2])\\.xlsx$`, 'i');
  const libros = fs
    .readdirSync(dir)
    .filter((f) => patron.test(f))
    .sort();
  for (const archivo of libros) {
    const [, anio, mes] = patron.exec(archivo);
    const buffer = fs.readFileSync(path.join(dir, archivo));
    const hash = crypto.createHash('sha256').update(buffer).digest('hex');
    if (await prisma.cargaArchivo.findFirst({ where: { marcaId: marca.id, hashSha256: hash, estado: 'COMPLETADA' } })) {
      console.log(`  ${archivo}: ya cargado, omitido`);
      continue;
    }
    const r = await procesarCarga({
      marcaId: marca.id,
      anio: Number(anio),
      usuarioId: adminId,
      files: [{ originalname: archivo, buffer, size: buffer.length }],
    });
    const aviso = r.periodo.slice(0, 7) === `${anio}-${mes}` ? '' : ` (atención: el libro corresponde a ${r.mesActual})`;
    console.log(`  ${archivo}: ${r.mesActual} ${anio}, ${r.filasInsertadas} filas en ${r.duracionMs} ms${aviso}`);
  }
}
async function migrarManual(marca, clave, scope) {
  const periodo = new Date(`${clave}-01T00:00:00.000Z`);
  const marcaId = marca.id;
  const locations = scope.locations ?? {};
  for (const [tipo, filas] of [
    [TipoUbicacion.PAIS, locations.countries ?? []],
    [TipoUbicacion.CIUDAD, locations.cities ?? []],
  ]) {
    await prisma.ubicacion.deleteMany({ where: { marcaId, periodo, tipo } });
    if (filas.length)
      await prisma.ubicacion.createMany({ data: filas.map((f, orden) => ({ marcaId, periodo, tipo, nombre: f.location, porcentaje: f.percentage, orden })) });
  }
  let notas = 0;
  for (const [claveNota, texto] of Object.entries(scope.notes ?? {})) {
    if (!texto?.trim()) continue;
    await prisma.nota.upsert({
      where: { marcaId_periodo_clave: { marcaId, periodo, clave: claveNota } },
      update: { texto },
      create: { marcaId, periodo, clave: claveNota, texto },
    });
    notas += 1;
  }
  for (const [k, claveTexto] of [
    ['conclusions', ClaveTextoEditorial.CONCLUSIONES],
    ['recommendations', ClaveTextoEditorial.RECOMENDACIONES],
  ]) {
    const texto = scope.copy?.[k];
    if (!texto?.trim()) continue;
    await prisma.textoEditorial.upsert({
      where: { marcaId_periodo_clave: { marcaId, periodo, clave: claveTexto } },
      update: { texto },
      create: { marcaId, periodo, clave: claveTexto, texto },
    });
  }
  let contenidos = 0;
  for (const c of scope.content ?? []) {
    const tipo = c.type === 'story' ? TipoContenidoManual.HISTORIA : TipoContenidoManual.PUBLICACION;
    const fecha = new Date(`${c.date}T00:00:00.000Z`);
    const metricas = normalizarMetricas(tipo, c.metrics ?? {});
    const existentes = await prisma.contenidoManual.findMany({ where: { marcaId, tipo, fecha, deletedAt: null } });
    if (existentes.some((e) => mismasMetricas(e.metricas, metricas))) continue;
    const ruta = rutaImagen(c.image);
    const imagenUrl = ruta && fs.existsSync(ruta) ? await guardarImagen(marca.clave, tipo, fs.readFileSync(ruta)) : null;
    await prisma.contenidoManual.create({ data: { marcaId, tipo, fecha, imagenUrl, metricas } });
    contenidos += 1;
  }
  let anuncios = 0;
  for (const a of scope.ads ?? []) {
    const fecha = new Date(`${a.date}T00:00:00.000Z`);
    const metricas = normalizarMetricas('ANUNCIO', a.metrics ?? {});
    const existentes = await prisma.anuncio.findMany({ where: { marcaId, fecha, deletedAt: null } });
    if (existentes.some((e) => mismasMetricas(e.metricas, metricas))) continue;
    const ruta = rutaImagen(a.image);
    const imagenUrl = ruta && fs.existsSync(ruta) ? await guardarImagen(marca.clave, 'ANUNCIO', fs.readFileSync(ruta)) : null;
    await prisma.anuncio.create({ data: { marcaId, fecha, imagenUrl, metricas } });
    anuncios += 1;
  }
  console.log(
    `  ${clave}: ${locations.countries?.length ?? 0} países, ${locations.cities?.length ?? 0} ciudades, ${notas} notas, ` +
      `${Object.values(scope.copy ?? {}).filter((t) => t?.trim()).length} textos, ${contenidos} contenidos nuevos, ${anuncios} anuncios nuevos`,
  );
}
async function main() {
  fs.mkdirSync(config.uploadsDir, { recursive: true });
  fs.mkdirSync(config.reportsDir, { recursive: true });
  const admin = await prisma.usuario.findFirst({ where: { rol: 'ADMINISTRADOR' } });
  if (!admin) throw new Error('Ejecuta primero el seed: no existe un administrador.');
  if (!fs.existsSync(PRIVADA)) throw new Error(`No se encontró ${PRIVADA}`);
  console.log(`Origen: ${PROYECTO}`);
  for (const clave of MARCAS) {
    const marca = await prisma.marca.findUnique({ where: { clave } });
    if (!marca) {
      console.warn(`[${clave}] marca no encontrada en BD, omitida.`);
      continue;
    }
    console.log(`\n== ${marca.nombre}`);
    await cargarLibros(marca, admin.id);
    for (const [periodo, scope] of Object.entries(estado.brands?.[clave]?.periods ?? {})) await migrarManual(marca, periodo, scope);
  }
}
main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
