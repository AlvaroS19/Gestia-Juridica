import type { SupabaseClient } from '@supabase/supabase-js'
import {
  BUCKET_DOCUMENTOS,
  type ClienteFila,
  type DocumentoFila,
  type EntradaCliente,
  type EntradaDocumento,
  type EntradaDocumentoEdicion,
  type EntradaEvento,
  type EntradaExpediente,
  type EventoFila,
  type ExpedienteFila,
  type FilasNube,
  type OpcionesLegacy,
} from './tipos'
import { mensajeErrorNube } from './errores'
import {
  MAX_BYTES_ARCHIVO,
  MIME_POR_FORMATO,
  construirRutaArchivo,
} from '../../utils/archivos'
import { mapearDatosRemotos, type DatosMapeados } from './mapeo'

interface ErrorPostgrest {
  code?: string
  message?: string
  details?: string
  hint?: string
}

function desenvolver<T>(
  resultado: { data: T | null; error: ErrorPostgrest | null },
  fallback: string,
): T {
  if (resultado.error) {
    const codigo = resultado.error.code
    if (codigo === 'PGRST116') {
      throw new Error('El registro ya no existe o no tienes acceso a él.')
    }
    throw new Error(mensajeErrorNube(resultado.error, fallback))
  }
  if (resultado.data === null) throw new Error(fallback)
  return resultado.data
}

function esConflictoDeReferencia(error: ErrorPostgrest): boolean {
  return error.code === '23505' && /referencia/i.test(error.message ?? '')
}

function opcionalesLegacy(opciones?: OpcionesLegacy): Record<string, string> {
  const resultado: Record<string, string> = {}
  if (opciones?.legacyId) resultado.legacy_id = opciones.legacyId
  if (opciones?.fechaAlta) resultado.created_at = opciones.fechaAlta
  if (opciones?.fechaSubida) resultado.fecha_subida = opciones.fechaSubida
  if (opciones?.referencia) resultado.referencia = opciones.referencia
  return resultado
}

export class RepositorioSupabase {
  private readonly client: SupabaseClient
  private readonly userId: string

  constructor(client: SupabaseClient, userId: string) {
    this.client = client
    this.userId = userId
  }

  async cargarTodo(): Promise<DatosMapeados> {
    return mapearDatosRemotos(await this.cargarFilas())
  }

  async cargarFilas(): Promise<FilasNube> {
    const [clientes, expedientes, documentos, eventos] = await Promise.all([
      this.client.from('clientes').select('*').order('nombre', { ascending: true }),
      this.client.from('expedientes').select('*').order('fecha_apertura', { ascending: false }),
      this.client.from('documentos').select('*').order('fecha_subida', { ascending: false }),
      this.client.from('eventos').select('*').order('inicio', { ascending: true }),
    ])
    return {
      clientes: desenvolver<ClienteFila[]>(clientes, 'No se pudieron cargar los clientes.'),
      expedientes: desenvolver<ExpedienteFila[]>(expedientes, 'No se pudieron cargar los expedientes.'),
      documentos: desenvolver<DocumentoFila[]>(documentos, 'No se pudieron cargar los documentos.'),
      eventos: desenvolver<EventoFila[]>(eventos, 'No se pudieron cargar las actuaciones.'),
    }
  }

  async crearCliente(
    datos: EntradaCliente,
    opciones?: OpcionesLegacy,
  ): Promise<ClienteFila> {
    const resultado = await this.client
      .from('clientes')
      .insert({ ...datos, ...opcionalesLegacy(opciones) })
      .select('*')
      .single()
    return desenvolver<ClienteFila>(resultado, 'No se pudo crear el cliente.')
  }

  async actualizarCliente(id: string, datos: EntradaCliente): Promise<ClienteFila> {
    const resultado = await this.client
      .from('clientes')
      .update(datos)
      .eq('id', id)
      .select('*')
      .single()
    return desenvolver<ClienteFila>(resultado, 'No se pudo actualizar el cliente.')
  }

  async eliminarCliente(id: string): Promise<void> {
    const resultado = await this.client.from('clientes').delete().eq('id', id)
    if (resultado.error) {
      if (resultado.error.code === '23503') {
        throw new Error(
          'No se puede eliminar el cliente porque tiene expedientes asociados. Elimina o reasigna primero los expedientes.',
        )
      }
      throw new Error(mensajeErrorNube(resultado.error, 'No se pudo eliminar el cliente.'))
    }
  }

  async crearExpediente(
    datos: EntradaExpediente,
    opciones?: OpcionesLegacy,
  ): Promise<ExpedienteFila> {
    const base = {
      titulo: datos.titulo,
      cliente_id: datos.clienteId,
      materia: datos.materia,
      juzgado: datos.juzgado,
      estado: datos.estado,
      responsable: datos.responsable,
      fecha_apertura: datos.fechaApertura,
      ...opcionalesLegacy(opciones),
    }
    const intentos = opciones?.referencia ? 1 : 4
    let ultimoError: ErrorPostgrest | null = null
    for (let intento = 0; intento < intentos; intento += 1) {
      const resultado = await this.client.from('expedientes').insert(base).select('*').single()
      if (!resultado.error) return desenvolver<ExpedienteFila>(resultado, 'No se pudo crear el expediente.')
      ultimoError = resultado.error
      if (intento < intentos - 1 && esConflictoDeReferencia(ultimoError)) continue
      break
    }
    throw new Error(mensajeErrorNube(ultimoError, 'No se pudo crear el expediente.'))
  }

  async actualizarExpediente(
    id: string,
    datos: EntradaExpediente,
  ): Promise<ExpedienteFila> {
    const resultado = await this.client
      .from('expedientes')
      .update({
        titulo: datos.titulo,
        cliente_id: datos.clienteId,
        materia: datos.materia,
        juzgado: datos.juzgado,
        estado: datos.estado,
        responsable: datos.responsable,
        fecha_apertura: datos.fechaApertura,
      })
      .eq('id', id)
      .select('*')
      .single()
    return desenvolver<ExpedienteFila>(resultado, 'No se pudo actualizar el expediente.')
  }

  async eliminarExpediente(id: string, rutasArchivo: Array<string | undefined>): Promise<void> {
    const resultado = await this.client.from('expedientes').delete().eq('id', id)
    if (resultado.error) {
      throw new Error(mensajeErrorNube(resultado.error, 'No se pudo eliminar el expediente.'))
    }
    await this.eliminarObjetos(rutasArchivo).catch(() => undefined)
  }

  async crearDocumento(
    datos: EntradaDocumento,
    opciones?: OpcionesLegacy,
  ): Promise<DocumentoFila> {
    const id = crypto.randomUUID()
    const archivo = datos.archivo ?? null
    let storagePath: string | null = null
    const mimeType = MIME_POR_FORMATO[datos.formato]

    if (archivo) {
      if (archivo.size > MAX_BYTES_ARCHIVO) {
        throw new Error('El archivo supera el límite de 15 MB.')
      }
      storagePath = construirRutaArchivo(this.userId, id, datos.nombre, crypto.randomUUID())
      await this.subirObjeto(storagePath, archivo, mimeType)
    }

    const payload = {
      id,
      nombre: datos.nombre,
      formato: datos.formato,
      categoria: datos.categoria,
      tamano_bytes: archivo ? archivo.size : (datos.tamanoBytes ?? 0),
      expediente_id: datos.expedienteId,
      subido_por: datos.subidoPor,
      storage_path: storagePath,
      archivo_disponible: storagePath !== null,
      mime_type: archivo ? mimeType : (datos.mimeType ?? null),
      ...opcionalesLegacy(opciones),
    }

    try {
      const resultado = await this.client.from('documentos').insert(payload).select('*').single()
      return desenvolver<DocumentoFila>(resultado, 'No se pudo crear el documento.')
    } catch (error) {
      if (storagePath) await this.eliminarObjetos([storagePath]).catch(() => undefined)
      throw error
    }
  }

  async actualizarDocumento(
    id: string,
    datos: EntradaDocumentoEdicion,
    rutaActual: string | null,
  ): Promise<DocumentoFila> {
    const archivo = datos.archivo ?? null
    const mimeType = MIME_POR_FORMATO[datos.formato]
    let nuevaRuta: string | null = null

    if (archivo) {
      if (archivo.size > MAX_BYTES_ARCHIVO) {
        throw new Error('El archivo supera el límite de 15 MB.')
      }
      nuevaRuta = construirRutaArchivo(this.userId, id, datos.nombre, crypto.randomUUID())
      await this.subirObjeto(nuevaRuta, archivo, mimeType)
    }

    const payload: Record<string, unknown> = {
      nombre: datos.nombre,
      formato: datos.formato,
      categoria: datos.categoria,
      expediente_id: datos.expedienteId,
    }
    if (archivo && nuevaRuta) {
      payload.tamano_bytes = archivo.size
      payload.mime_type = mimeType
      payload.storage_path = nuevaRuta
      payload.archivo_disponible = true
      payload.fecha_subida = new Date().toISOString()
      if (datos.subidoPor) payload.subido_por = datos.subidoPor
    }

    try {
      const resultado = await this.client
        .from('documentos')
        .update(payload)
        .eq('id', id)
        .select('*')
        .single()
      const fila = desenvolver<DocumentoFila>(resultado, 'No se pudo actualizar el documento.')
      if (nuevaRuta && rutaActual && rutaActual !== nuevaRuta) {
        await this.eliminarObjetos([rutaActual]).catch(() => undefined)
      }
      return fila
    } catch (error) {
      if (nuevaRuta) await this.eliminarObjetos([nuevaRuta]).catch(() => undefined)
      throw error
    }
  }

  async adjuntarArchivoDocumento(
    documentoId: string,
    nombre: string,
    archivo: Blob,
    mimeType: string,
  ): Promise<DocumentoFila> {
    if (archivo.size === 0) {
      throw new Error('El archivo está vacío.')
    }
    if (archivo.size > MAX_BYTES_ARCHIVO) {
      throw new Error('El archivo supera el límite de 15 MB.')
    }
    const ruta = construirRutaArchivo(this.userId, documentoId, nombre, crypto.randomUUID())
    await this.subirObjeto(ruta, archivo, mimeType)
    try {
      const resultado = await this.client
        .from('documentos')
        .update({
          storage_path: ruta,
          archivo_disponible: true,
          tamano_bytes: archivo.size,
          mime_type: mimeType,
        })
        .eq('id', documentoId)
        .eq('archivo_disponible', false)
        .is('storage_path', null)
        .select('*')
        .single()
      return desenvolver<DocumentoFila>(resultado, 'No se pudo asociar el archivo al documento.')
    } catch (error) {
      await this.eliminarObjetos([ruta]).catch(() => undefined)
      throw error
    }
  }

  async adjuntarArchivoMigracion(
    documentoId: string,
    nombre: string,
    archivo: Blob,
    mimeType: string,
  ): Promise<DocumentoFila> {
    return this.adjuntarArchivoDocumento(documentoId, nombre, archivo, mimeType)
  }

  async eliminarDocumento(id: string, rutaArchivo?: string | null): Promise<void> {
    const resultado = await this.client.from('documentos').delete().eq('id', id)
    if (resultado.error) {
      throw new Error(mensajeErrorNube(resultado.error, 'No se pudo eliminar el documento.'))
    }
    if (rutaArchivo) await this.eliminarObjetos([rutaArchivo]).catch(() => undefined)
  }

  async descargarArchivo(ruta: string): Promise<Blob> {
    const resultado = await this.client.storage.from(BUCKET_DOCUMENTOS).download(ruta)
    if (resultado.error || !resultado.data) {
      throw new Error(
        mensajeErrorNube(resultado.error, 'No se pudo descargar el archivo de la cuenta.'),
      )
    }
    return resultado.data
  }

  async crearEvento(datos: EntradaEvento, opciones?: OpcionesLegacy): Promise<EventoFila> {
    const resultado = await this.client
      .from('eventos')
      .insert({
        titulo: datos.titulo,
        tipo: datos.tipo,
        inicio: datos.inicio,
        todo_el_dia: datos.todoElDia,
        lugar: datos.lugar,
        expediente_id: datos.expedienteId,
        descripcion: datos.descripcion,
        ...opcionalesLegacy(opciones),
      })
      .select('*')
      .single()
    return desenvolver<EventoFila>(resultado, 'No se pudo crear la actuación.')
  }

  async actualizarEvento(id: string, datos: EntradaEvento): Promise<EventoFila> {
    const resultado = await this.client
      .from('eventos')
      .update({
        titulo: datos.titulo,
        tipo: datos.tipo,
        inicio: datos.inicio,
        todo_el_dia: datos.todoElDia,
        lugar: datos.lugar,
        expediente_id: datos.expedienteId,
        descripcion: datos.descripcion,
      })
      .eq('id', id)
      .select('*')
      .single()
    return desenvolver<EventoFila>(resultado, 'No se pudo actualizar la actuación.')
  }

  async eliminarEvento(id: string): Promise<void> {
    const resultado = await this.client.from('eventos').delete().eq('id', id)
    if (resultado.error) {
      throw new Error(mensajeErrorNube(resultado.error, 'No se pudo eliminar la actuación.'))
    }
  }

  private async subirObjeto(ruta: string, archivo: Blob, mimeType: string): Promise<void> {
    const resultado = await this.client.storage
      .from(BUCKET_DOCUMENTOS)
      .upload(ruta, archivo, { upsert: false, contentType: mimeType, cacheControl: '3600' })
    if (resultado.error) {
      throw new Error(mensajeErrorNube(resultado.error, 'No se pudo subir el archivo.'))
    }
  }

  private async eliminarObjetos(rutas: Array<string | undefined | null>): Promise<void> {
    const limpias = [...new Set(rutas.filter((ruta): ruta is string => Boolean(ruta)))]
    if (limpias.length === 0) return
    const resultado = await this.client.storage.from(BUCKET_DOCUMENTOS).remove(limpias)
    if (resultado.error) {
      throw new Error(mensajeErrorNube(resultado.error, 'No se pudo eliminar el archivo.'))
    }
  }
}
