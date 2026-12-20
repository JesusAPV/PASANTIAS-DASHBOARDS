import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { config } from '../../config.js';
import { prisma } from '../../lib/prisma.js';
import { notFound, unprocessable } from '../../lib/errors.js';
import { marcaOrThrow, periodoDesdeKey, periodosDisponibles } from './dashboard.service.js';
/** Devuelve la fecha del período (día 1) si tiene un libro mensual cargado. */
async function periodoValido(marcaId, key) {
  if (!(await periodosDisponibles(marcaId)).includes(key)) throw unprocessable('La fecha debe pertenecer al histórico disponible en los archivos cargados.');
  return periodoDesdeKey(key);
}
export async function guardarUbicaciones(marcaId, periodoKey, tipo, filas) {
  await marcaOrThrow(marcaId);
  const periodo = await periodoValido(marcaId, periodoKey);
  await prisma.$transaction(async (tx) => {
    await tx.ubicacion.deleteMany({ where: { marcaId, periodo, tipo } });
    if (filas.length) {
      await tx.ubicacion.createMany({ data: filas.map((f, orden) => ({ marcaId, periodo, tipo, nombre: f.nombre, porcentaje: f.porcentaje, orden })) });
    }
  });
}
export async function guardarNota(marcaId, periodoKey, clave, texto) {
  await marcaOrThrow(marcaId);
  const periodo = await periodoValido(marcaId, periodoKey);
  if (!texto.trim()) {
    await prisma.nota.deleteMany({ where: { marcaId, periodo, clave } });
    return;
  }
  await prisma.nota.upsert({ where: { marcaId_periodo_clave: { marcaId, periodo, clave } }, update: { texto }, create: { marcaId, periodo, clave, texto } });
}
export async function guardarTexto(marcaId, periodoKey, clave, texto) {
  await marcaOrThrow(marcaId);
  const periodo = await periodoValido(marcaId, periodoKey);
  await prisma.textoEditorial.upsert({
    where: { marcaId_periodo_clave: { marcaId, periodo, clave } },
    update: { texto },
    create: { marcaId, periodo, clave, texto },
  });
}
// ---------------------------------------------------------------------------
// Contenidos manuales (publicaciones/historias destacadas con imagen)
// ---------------------------------------------------------------------------
const METRICAS_PERMITIDAS = {
  PUBLICACION: ['views', 'likes', 'comments', 'shares', 'reposts', 'saves'],
  HISTORIA: ['reach', 'impressions', 'responses'],
  ANUNCIO: ['views', 'reach', 'likes', 'saves', 'shares', 'comments', 'followers'],
};
const SUBCARPETAS = { PUBLICACION: 'publicaciones', HISTORIA: 'historias', ANUNCIO: 'anuncios' };
export function normalizarMetricas(tipo, metricas) {
  const permitidas = METRICAS_PERMITIDAS[tipo];
  const result = {};
  for (const key of permitidas) {
    const value = Number(metricas[key] ?? 0);
    if (!Number.isFinite(value) || value < 0) throw unprocessable(`La métrica "${key}" debe ser un número mayor o igual a cero.`);
    result[key] = Math.round(value);
  }
  return result;
}
/** Valida, redimensiona y guarda la imagen; devuelve la URL pública relativa. */
export async function guardarImagen(marcaClave, tipo, buffer) {
  if (buffer.length > config.maxImageBytes) throw unprocessable(`La imagen supera el tamaño máximo permitido.`);
  const image = sharp(buffer, { failOn: 'error' });
  const meta = await image.metadata().catch(() => {
    throw unprocessable('El archivo no es una imagen válida.');
  });
  if (!meta.format || !['jpeg', 'png', 'webp'].includes(meta.format)) throw unprocessable('Solo se permiten imágenes JPG, PNG o WEBP.');
  const subdir = SUBCARPETAS[tipo] ?? SUBCARPETAS.PUBLICACION;
  const dir = path.join(config.uploadsDir, marcaClave, subdir);
  await fs.mkdir(dir, { recursive: true });
  const filename = `${crypto.randomBytes(12).toString('hex')}.jpg`;
  await image.rotate().resize({ width: 1080, height: 1920, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toFile(path.join(dir, filename));
  return `/uploads/${marcaClave}/${subdir}/${filename}`;
}
async function borrarImagen(imagenUrl) {
  if (!imagenUrl?.startsWith('/uploads/')) return;
  const relative = imagenUrl.replace('/uploads/', '');
  const absolute = path.resolve(config.uploadsDir, relative);
  if (!absolute.startsWith(config.uploadsDir)) return;
  await fs.rm(absolute, { force: true });
}
export async function crearContenido(marcaId, data, imagen) {
  const marca = await marcaOrThrow(marcaId);
  await periodoValido(marcaId, data.fecha.slice(0, 7));
  const imagenUrl = imagen ? await guardarImagen(marca.clave, data.tipo, imagen) : null;
  return prisma.contenidoManual.create({
    data: { marcaId, tipo: data.tipo, fecha: new Date(data.fecha), imagenUrl, metricas: normalizarMetricas(data.tipo, data.metricas) },
  });
}
export async function actualizarContenido(marcaId, id, data, imagen) {
  const existing = await prisma.contenidoManual.findFirst({ where: { id, marcaId, deletedAt: null }, include: { marca: true } });
  if (!existing) throw notFound('El contenido no existe.');
  if (data.fecha) await periodoValido(marcaId, data.fecha.slice(0, 7));
  let imagenUrl = existing.imagenUrl;
  if (imagen) {
    imagenUrl = await guardarImagen(existing.marca.clave, existing.tipo, imagen);
    await borrarImagen(existing.imagenUrl);
  }
  return prisma.contenidoManual.update({
    where: { id },
    data: {
      fecha: data.fecha ? new Date(data.fecha) : undefined,
      imagenUrl,
      metricas: data.metricas ? normalizarMetricas(existing.tipo, data.metricas) : undefined,
    },
  });
}
export async function eliminarContenido(marcaId, id) {
  const existing = await prisma.contenidoManual.findFirst({ where: { id, marcaId, deletedAt: null } });
  if (!existing) throw notFound('El contenido no existe.');
  await prisma.contenidoManual.update({ where: { id }, data: { deletedAt: new Date() } });
  await borrarImagen(existing.imagenUrl);
}
// ---------------------------------------------------------------------------
// Anuncios (Ads)
// ---------------------------------------------------------------------------
export async function crearAnuncio(marcaId, data, imagen) {
  const marca = await marcaOrThrow(marcaId);
  await periodoValido(marcaId, data.fecha.slice(0, 7));
  if (!imagen) throw unprocessable('Agrega la imagen del anuncio.');
  const imagenUrl = await guardarImagen(marca.clave, 'ANUNCIO', imagen);
  return prisma.anuncio.create({ data: { marcaId, fecha: new Date(data.fecha), imagenUrl, metricas: normalizarMetricas('ANUNCIO', data.metricas) } });
}
export async function actualizarAnuncio(marcaId, id, data, imagen) {
  const existing = await prisma.anuncio.findFirst({ where: { id, marcaId, deletedAt: null }, include: { marca: true } });
  if (!existing) throw notFound('El anuncio no existe.');
  if (data.fecha) await periodoValido(marcaId, data.fecha.slice(0, 7));
  let imagenUrl = existing.imagenUrl;
  if (imagen) {
    imagenUrl = await guardarImagen(existing.marca.clave, 'ANUNCIO', imagen);
    await borrarImagen(existing.imagenUrl);
  }
  return prisma.anuncio.update({
    where: { id },
    data: {
      fecha: data.fecha ? new Date(data.fecha) : undefined,
      imagenUrl,
      metricas: data.metricas ? normalizarMetricas('ANUNCIO', data.metricas) : undefined,
    },
  });
}
export async function eliminarAnuncio(marcaId, id) {
  const existing = await prisma.anuncio.findFirst({ where: { id, marcaId, deletedAt: null } });
  if (!existing) throw notFound('El anuncio no existe.');
  await prisma.anuncio.update({ where: { id }, data: { deletedAt: new Date() } });
  await borrarImagen(existing.imagenUrl);
}
