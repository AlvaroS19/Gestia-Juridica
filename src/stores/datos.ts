import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import type {
  Cliente,
  ClienteEstado,
  ClienteTipo,
  Documento,
  DocumentoCategoria,
  DocumentoFormato,
  EstadoExpediente,
  EventoAgenda,
  Expediente,
  ExpedienteResumen,
  Materia,
  TipoEvento,
} from '../types'
import { eliminarArchivo, guardarArchivo, limpiarArchivos, obtenerArchivo } from '../services/archivos'
import {
  datosLocalesMock,
  guardarDatosLocales,
  leerInstantaneaLocal,
  type DatosPersistidosLocales,
} from '../services/datosLocales'
import { getSupabaseClient, isSupabaseConfigured } from '../services/supabase'
import { RepositorioSupabase } from '../services/nube/repositorioSupabase'
import { mapearClienteFila, mapearDocumentoFila, mapearEventoFila, mapearExpedienteFila } from '../services/nube/mapeo'
import { mensajeErrorNube } from '../services/nube/errores'
import { MAX_BYTES_ARCHIVO, MIME_POR_FORMATO } from '../utils/archivos'
import { nextId, startOfToday } from '../utils/date'

export interface DatosCliente {
  nombre: string
  tipo: ClienteTipo
  nif: string
  email: string
  telefono: string
  ciudad: string
  estado: ClienteEstado
}

export interface DatosExpediente {
  titulo: string
  clienteId: string
  materia: Materia
  juzgado: string
  estado: EstadoExpediente
  responsable: string
  fechaApertura: string
}

export interface DatosDocumento {
  id?: string
  nombre: string
  formato: DocumentoFormato
  categoria: DocumentoCategoria
  tamanoBytes: number
  expedienteId: string
  subidoPor: string
  mimeType?: string
  archivoDisponible?: boolean
  archivo?: Blob | null
}

export interface DatosDocumentoEdicion {
  nombre: string
  formato?: DocumentoFormato
  categoria: DocumentoCategoria
  expedienteId: string
  archivoDisponible?: boolean
  tamanoBytes?: number
  mimeType?: string
  archivoReemplazado?: boolean
  subidoPor?: string
  archivo?: Blob | null
}

export interface DatosEvento {
  titulo: string
  tipo: TipoEvento
  inicio: string
  todoElDia: boolean
  lugar: string
  expedienteId: string | null
  descripcion: string
}

export interface ResultadoEliminarExpediente {
  ok: boolean
  error?: string
  documentosEliminados: number
  eventosEliminados: number
}

function nuevaReferencia(expedientes: Expediente[]): string {
  const anio = new Date().getFullYear()
  const prefijo = `EXP-${anio}-`
  const numeros = expedientes
    .filter((expediente) => expediente.referencia.startsWith(prefijo))
    .map((expediente) => Number.parseInt(expediente.referencia.slice(prefijo.length), 10))
    .filter((numero) => Number.isFinite(numero))
  const siguiente = numeros.length > 0 ? Math.max(...numeros) + 1 : 1
  return `${prefijo}${String(siguiente).padStart(4, '0')}`
}

function normalizarErrorNube(error: unknown, fallback: string): Error {
  if (error instanceof Error) {
    if (/failed to fetch|networkerror|load failed|fetch failed/i.test(error.message)) {
      return new Error(mensajeErrorNube(error, fallback))
    }
    return error
  }
  return new Error(mensajeErrorNube(error, fallback))
}

export const useDatosStore = defineStore('datos', () => {
  const esNube = isSupabaseConfigured
  const clientes = ref<Cliente[]>([])
  const expedientes = ref<Expediente[]>([])
  const documentos = ref<Documento[]>([])
  const eventos = ref<EventoAgenda[]>([])
  const hidratado = ref(false)
  const errorPersistencia = ref<string | null>(null)
  const cargando = ref(false)
  const nubeLista = ref(false)
  const errorCarga = ref<string | null>(null)

  let temporizador: ReturnType<typeof setTimeout> | undefined
  let repositorioNube: RepositorioSupabase | null = null
  let usuarioNubeId: string | null = null

  if (!esNube) {
    const inicial = leerInstantaneaLocal()
    clientes.value = inicial.clientes
    expedientes.value = inicial.expedientes
    documentos.value = inicial.documentos
    eventos.value = inicial.eventos
    if (inicial.aviso) errorPersistencia.value = inicial.aviso
    hidratado.value = true
  }

  function guardarAhora(): void {
    if (esNube || !hidratado.value) return
    try {
      const paquete: DatosPersistidosLocales = {
        version: 1,
        clientes: clientes.value,
        expedientes: expedientes.value,
        documentos: documentos.value,
        eventos: eventos.value,
      }
      guardarDatosLocales(paquete)
      errorPersistencia.value = null
    } catch {
      errorPersistencia.value =
        'No se pudieron guardar los cambios en este navegador. Revisa el espacio disponible o la configuración de privacidad.'
    }
  }

  function programarGuardado(): void {
    if (esNube || !hidratado.value) return
    clearTimeout(temporizador)
    temporizador = setTimeout(guardarAhora, 120)
  }

  watch(
    [clientes, expedientes, documentos, eventos],
    () => {
      programarGuardado()
    },
    { deep: true },
  )

  function requerirRepositorio(): RepositorioSupabase {
    if (!repositorioNube || !usuarioNubeId) {
      throw new Error('Inicia sesión con tu cuenta para gestionar los datos.')
    }
    return repositorioNube
  }

  async function recargarNube(): Promise<void> {
    if (!repositorioNube) return
    cargando.value = true
    errorCarga.value = null
    try {
      const remotos = await repositorioNube.cargarTodo()
      clientes.value = remotos.clientes
      expedientes.value = remotos.expedientes
      documentos.value = remotos.documentos
      eventos.value = remotos.eventos
      nubeLista.value = true
    } catch (error) {
      errorCarga.value = normalizarErrorNube(error, 'No se pudieron cargar los datos de tu cuenta.').message
      nubeLista.value = false
    } finally {
      cargando.value = false
    }
  }

  async function inicializarNube(usuarioId: string): Promise<void> {
    if (!esNube) return
    repositorioNube = new RepositorioSupabase(getSupabaseClient(), usuarioId)
    usuarioNubeId = usuarioId
    nubeLista.value = false
    await recargarNube()
  }

  function limpiarNube(): void {
    repositorioNube = null
    usuarioNubeId = null
    clientes.value = []
    expedientes.value = []
    documentos.value = []
    eventos.value = []
    cargando.value = false
    nubeLista.value = false
    errorCarga.value = null
  }

  function recalcularExpedientesActivos(): void {
    for (const cliente of clientes.value) {
      cliente.expedientesActivos = expedientes.value.filter(
        (expediente) =>
          expediente.clienteId === cliente.id &&
          (expediente.estado === 'abierto' || expediente.estado === 'en_tramite'),
      ).length
    }
  }

  function clientePorId(id: string): Cliente | undefined {
    return clientes.value.find((cliente) => cliente.id === id)
  }

  function expedientePorId(id: string): Expediente | undefined {
    return expedientes.value.find((expediente) => expediente.id === id)
  }

  function documentoPorId(id: string): Documento | undefined {
    return documentos.value.find((documento) => documento.id === id)
  }

  function eventoPorId(id: string): EventoAgenda | undefined {
    return eventos.value.find((evento) => evento.id === id)
  }

  const expedientesResumen = computed<ExpedienteResumen[]>(() => {
    const ahora = startOfToday().getTime()
    return expedientes.value.map((expediente) => {
      const proxima = eventos.value
        .filter(
          (evento) =>
            evento.expedienteRef === expediente.referencia &&
            new Date(evento.inicio).getTime() >= ahora,
        )
        .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime())[0]
      return { ...expediente, proximaActuacion: proxima ?? null }
    })
  })

  const proximosEventos = computed<EventoAgenda[]>(() => {
    const ahora = startOfToday().getTime()
    return [...eventos.value]
      .filter((evento) => new Date(evento.inicio).getTime() >= ahora)
      .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime())
  })

  const resumen = computed(() => {
    const desde = startOfToday().getTime()
    const hasta = desde + 30 * 86_400_000
    const vencimientos = eventos.value.filter((evento) => {
      const inicio = new Date(evento.inicio).getTime()
      return evento.tipo === 'plazo' && inicio >= desde && inicio < hasta
    })
    return {
      clientesActivos: clientes.value.filter((cliente) => cliente.estado === 'activo').length,
      clientesTotal: clientes.value.length,
      expedientesAbiertos: expedientes.value.filter(
        (expediente) => expediente.estado === 'abierto' || expediente.estado === 'en_tramite',
      ).length,
      expedientesEnTramite: expedientes.value.filter(
        (expediente) => expediente.estado === 'en_tramite',
      ).length,
      documentosTotal: documentos.value.length,
      vencimientosProximos: vencimientos.length,
      vencimientosDias: 30,
    }
  })

  function propagarNombreCliente(id: string, nombre: string): void {
    const refs = new Set(
      expedientes.value
        .filter((expediente) => expediente.clienteId === id)
        .map((expediente) => expediente.referencia),
    )
    for (const expediente of expedientes.value) {
      if (expediente.clienteId === id) expediente.clienteNombre = nombre
    }
    for (const documento of documentos.value) {
      if (refs.has(documento.expedienteRef)) documento.clienteNombre = nombre
    }
    for (const evento of eventos.value) {
      if (evento.expedienteRef && refs.has(evento.expedienteRef)) {
        evento.clienteNombre = nombre
      }
    }
  }

  async function crearCliente(datos: DatosCliente): Promise<Cliente> {
    if (esNube) {
      const repo = requerirRepositorio()
      try {
        const fila = await repo.crearCliente(datos)
        const nuevo = mapearClienteFila(fila, expedientes.value)
        clientes.value.unshift(nuevo)
        return nuevo
      } catch (error) {
        throw normalizarErrorNube(error, 'No se pudo crear el cliente.')
      }
    }
    const nuevo: Cliente = {
      ...datos,
      id: nextId('cli'),
      expedientesActivos: 0,
      fechaAlta: new Date().toISOString(),
    }
    clientes.value.unshift(nuevo)
    return nuevo
  }

  async function editarCliente(id: string, datos: DatosCliente): Promise<Cliente> {
    const cliente = clientePorId(id)
    if (!cliente) throw new Error('El cliente ya no existe.')
    const nombreAnterior = cliente.nombre
    if (esNube) {
      const repo = requerirRepositorio()
      try {
        const fila = await repo.actualizarCliente(id, datos)
        const actualizado = mapearClienteFila(fila, expedientes.value)
        Object.assign(cliente, actualizado)
        if (nombreAnterior !== cliente.nombre) propagarNombreCliente(id, cliente.nombre)
        return cliente
      } catch (error) {
        throw normalizarErrorNube(error, 'No se pudo actualizar el cliente.')
      }
    }
    Object.assign(cliente, datos)
    if (nombreAnterior !== cliente.nombre) propagarNombreCliente(id, cliente.nombre)
    return cliente
  }

  async function eliminarCliente(id: string): Promise<{ ok: boolean; error?: string }> {
    const cliente = clientePorId(id)
    if (!cliente) return { ok: false, error: 'El cliente ya no existe.' }
    const relacionados = expedientes.value.filter((expediente) => expediente.clienteId === id)
    if (relacionados.length > 0) {
      return {
        ok: false,
        error: `No se puede eliminar el cliente porque tiene ${relacionados.length} expediente${relacionados.length === 1 ? '' : 's'} asociado${relacionados.length === 1 ? '' : 's'}. Elimina o reasigna primero los expedientes.`,
      }
    }
    if (esNube) {
      const repo = requerirRepositorio()
      try {
        await repo.eliminarCliente(id)
      } catch (error) {
        return { ok: false, error: normalizarErrorNube(error, 'No se pudo eliminar el cliente.').message }
      }
    }
    clientes.value = clientes.value.filter((item) => item.id !== id)
    return { ok: true }
  }

  async function crearExpediente(datos: DatosExpediente): Promise<Expediente> {
    const cliente = clientePorId(datos.clienteId)
    if (!cliente) throw new Error('Selecciona un cliente válido.')
    if (esNube) {
      const repo = requerirRepositorio()
      try {
        const fila = await repo.crearExpediente({
          titulo: datos.titulo,
          clienteId: datos.clienteId,
          materia: datos.materia,
          juzgado: datos.juzgado,
          estado: datos.estado,
          responsable: datos.responsable,
          fechaApertura: datos.fechaApertura,
        })
        const nuevo = mapearExpedienteFila(fila, cliente)
        expedientes.value.unshift(nuevo)
        recalcularExpedientesActivos()
        return nuevo
      } catch (error) {
        throw normalizarErrorNube(error, 'No se pudo crear el expediente.')
      }
    }
    const nuevo: Expediente = {
      id: nextId('exp'),
      referencia: nuevaReferencia(expedientes.value),
      titulo: datos.titulo,
      clienteId: cliente.id,
      clienteNombre: cliente.nombre,
      materia: datos.materia,
      juzgado: datos.juzgado,
      estado: datos.estado,
      responsable: datos.responsable,
      fechaApertura: datos.fechaApertura,
    }
    expedientes.value.unshift(nuevo)
    recalcularExpedientesActivos()
    return nuevo
  }

  async function editarExpediente(id: string, datos: DatosExpediente): Promise<Expediente> {
    const expediente = expedientePorId(id)
    if (!expediente) throw new Error('El expediente ya no existe.')
    const cliente = clientePorId(datos.clienteId)
    if (!cliente) throw new Error('Selecciona un cliente válido.')
    const clienteAnterior = expediente.clienteId
    if (esNube) {
      const repo = requerirRepositorio()
      try {
        const fila = await repo.actualizarExpediente(id, {
          titulo: datos.titulo,
          clienteId: datos.clienteId,
          materia: datos.materia,
          juzgado: datos.juzgado,
          estado: datos.estado,
          responsable: datos.responsable,
          fechaApertura: datos.fechaApertura,
        })
        const actualizado = mapearExpedienteFila(fila, cliente)
        Object.assign(expediente, actualizado)
      } catch (error) {
        throw normalizarErrorNube(error, 'No se pudo actualizar el expediente.')
      }
    } else {
      Object.assign(expediente, {
        titulo: datos.titulo,
        clienteId: cliente.id,
        clienteNombre: cliente.nombre,
        materia: datos.materia,
        juzgado: datos.juzgado,
        estado: datos.estado,
        responsable: datos.responsable,
        fechaApertura: datos.fechaApertura,
      })
    }
    if (clienteAnterior !== cliente.id) {
      for (const documento of documentos.value) {
        if (documento.expedienteRef === expediente.referencia) {
          documento.clienteNombre = cliente.nombre
        }
      }
      for (const evento of eventos.value) {
        if (evento.expedienteRef === expediente.referencia) {
          evento.clienteNombre = cliente.nombre
        }
      }
    }
    recalcularExpedientesActivos()
    return expediente
  }

  async function eliminarExpediente(id: string): Promise<ResultadoEliminarExpediente> {
    const expediente = expedientePorId(id)
    if (!expediente) {
      return {
        ok: false,
        error: 'El expediente ya no existe.',
        documentosEliminados: 0,
        eventosEliminados: 0,
      }
    }
    const docs = documentos.value.filter(
      (documento) => documento.expedienteRef === expediente.referencia,
    )
    const evts = eventos.value.filter((evento) => evento.expedienteRef === expediente.referencia)
    if (esNube) {
      const repo = requerirRepositorio()
      try {
        await repo.eliminarExpediente(
          id,
          docs.map((documento) => documento.storagePath),
        )
      } catch (error) {
        return {
          ok: false,
          error: normalizarErrorNube(error, 'No se pudo eliminar el expediente.').message,
          documentosEliminados: 0,
          eventosEliminados: 0,
        }
      }
    } else {
      await Promise.allSettled(docs.map((documento) => eliminarArchivo(documento.id)))
    }
    documentos.value = documentos.value.filter(
      (documento) => documento.expedienteRef !== expediente.referencia,
    )
    eventos.value = eventos.value.filter((evento) => evento.expedienteRef !== expediente.referencia)
    expedientes.value = expedientes.value.filter((item) => item.id !== id)
    recalcularExpedientesActivos()
    return {
      ok: true,
      documentosEliminados: docs.length,
      eventosEliminados: evts.length,
    }
  }

  async function crearDocumento(datos: DatosDocumento): Promise<Documento> {
    const expediente = expedientePorId(datos.expedienteId)
    if (!expediente) throw new Error('Selecciona un expediente válido.')
    const archivo = datos.archivo ?? null
    if (archivo && archivo.size > MAX_BYTES_ARCHIVO) {
      throw new Error('El archivo supera el límite de 15 MB.')
    }
    if (esNube) {
      const repo = requerirRepositorio()
      try {
        const fila = await repo.crearDocumento({
          nombre: datos.nombre,
          formato: datos.formato,
          categoria: datos.categoria,
          expedienteId: datos.expedienteId,
          subidoPor: datos.subidoPor,
          mimeType: datos.mimeType ?? (archivo ? MIME_POR_FORMATO[datos.formato] : undefined),
          tamanoBytes: archivo ? archivo.size : datos.tamanoBytes,
          archivo,
        })
        const nuevo = mapearDocumentoFila(fila, expediente)
        documentos.value.unshift(nuevo)
        return nuevo
      } catch (error) {
        throw normalizarErrorNube(error, 'No se pudo guardar el documento.')
      }
    }
    const id = datos.id ?? nextId('doc')
    if (archivo) {
      try {
        await guardarArchivo(id, archivo)
      } catch {
        throw new Error(
          'No se pudo guardar el archivo en este navegador. Revisa el espacio disponible o la configuración de privacidad.',
        )
      }
    }
    const nuevo: Documento = {
      id,
      nombre: datos.nombre,
      formato: datos.formato,
      categoria: datos.categoria,
      tamanoBytes: archivo ? archivo.size : datos.tamanoBytes,
      expedienteRef: expediente.referencia,
      clienteNombre: expediente.clienteNombre,
      subidoPor: datos.subidoPor,
      fechaSubida: new Date().toISOString(),
      archivoDisponible: archivo ? true : (datos.archivoDisponible ?? true),
      mimeType: datos.mimeType ?? (archivo ? MIME_POR_FORMATO[datos.formato] : undefined),
    }
    documentos.value.unshift(nuevo)
    return nuevo
  }

  async function editarDocumento(id: string, datos: DatosDocumentoEdicion): Promise<Documento> {
    const documento = documentoPorId(id)
    if (!documento) throw new Error('El documento ya no existe.')
    const expediente = expedientePorId(datos.expedienteId)
    if (!expediente) throw new Error('Selecciona un expediente válido.')
    const archivo = datos.archivo ?? null
    if (archivo && archivo.size > MAX_BYTES_ARCHIVO) {
      throw new Error('El archivo supera el límite de 15 MB.')
    }
    const formato = datos.formato ?? documento.formato

    if (esNube) {
      const repo = requerirRepositorio()
      try {
        const fila = await repo.actualizarDocumento(
          id,
          {
            nombre: datos.nombre,
            formato,
            categoria: datos.categoria,
            expedienteId: datos.expedienteId,
            subidoPor: datos.subidoPor,
            mimeType: datos.mimeType ?? (archivo ? MIME_POR_FORMATO[formato] : undefined),
            tamanoBytes: archivo ? archivo.size : datos.tamanoBytes,
            archivo,
          },
          documento.storagePath ?? null,
        )
        const actualizado = mapearDocumentoFila(fila, expediente)
        Object.assign(documento, actualizado)
        return documento
      } catch (error) {
        throw normalizarErrorNube(error, 'No se pudo actualizar el documento.')
      }
    }

    if (archivo) {
      try {
        await guardarArchivo(id, archivo)
      } catch {
        throw new Error(
          'No se pudo guardar el archivo en este navegador. Revisa el espacio disponible o la configuración de privacidad.',
        )
      }
    }
    documento.nombre = datos.nombre
    documento.formato = formato
    documento.categoria = datos.categoria
    documento.expedienteRef = expediente.referencia
    documento.clienteNombre = expediente.clienteNombre
    if (archivo) {
      documento.archivoDisponible = true
      documento.tamanoBytes = archivo.size
      documento.mimeType = datos.mimeType ?? MIME_POR_FORMATO[formato]
    }
    if (archivo || datos.archivoReemplazado) {
      documento.fechaSubida = new Date().toISOString()
      documento.subidoPor = datos.subidoPor ?? documento.subidoPor
    }
    if (datos.archivoDisponible !== undefined) {
      documento.archivoDisponible = datos.archivoDisponible
    }
    if (datos.tamanoBytes !== undefined) documento.tamanoBytes = datos.tamanoBytes
    if (datos.mimeType !== undefined) documento.mimeType = datos.mimeType
    return documento
  }

  async function descargarContenidoDocumento(documento: Documento): Promise<Blob | null> {
    if (!documento.archivoDisponible) return null
    if (esNube) {
      const repo = requerirRepositorio()
      if (!documento.storagePath) {
        throw new Error(
          'El documento no tiene una ruta de archivo asociada en tu cuenta. Vuelve a subirlo desde Editar.',
        )
      }
      try {
        return await repo.descargarArchivo(documento.storagePath)
      } catch (error) {
        throw normalizarErrorNube(error, 'No se pudo descargar el archivo de tu cuenta.')
      }
    }
    return obtenerArchivo(documento.id)
  }

  async function eliminarDocumento(id: string): Promise<void> {
    const documento = documentoPorId(id)
    if (!documento) return
    if (esNube) {
      const repo = requerirRepositorio()
      try {
        await repo.eliminarDocumento(id, documento.storagePath ?? null)
      } catch (error) {
        throw normalizarErrorNube(error, 'No se pudo eliminar el documento.')
      }
    } else {
      await eliminarArchivo(id).catch(() => undefined)
    }
    documentos.value = documentos.value.filter((item) => item.id !== id)
  }

  async function crearEvento(datos: DatosEvento): Promise<EventoAgenda> {
    let expedienteRef: string | null = null
    let clienteNombre: string | null = null
    let expediente: Expediente | undefined
    if (datos.expedienteId) {
      expediente = expedientePorId(datos.expedienteId)
      if (!expediente) throw new Error('El expediente seleccionado ya no existe.')
      expedienteRef = expediente.referencia
      clienteNombre = expediente.clienteNombre
    }
    if (esNube) {
      const repo = requerirRepositorio()
      try {
        const fila = await repo.crearEvento({
          titulo: datos.titulo,
          tipo: datos.tipo,
          inicio: datos.inicio,
          todoElDia: datos.todoElDia,
          lugar: datos.lugar,
          expedienteId: datos.expedienteId,
          descripcion: datos.descripcion,
        })
        const nuevo = mapearEventoFila(fila, expediente)
        eventos.value.push(nuevo)
        return nuevo
      } catch (error) {
        throw normalizarErrorNube(error, 'No se pudo crear la actuación.')
      }
    }
    const nuevo: EventoAgenda = {
      id: nextId('evt'),
      titulo: datos.titulo,
      tipo: datos.tipo,
      inicio: datos.inicio,
      todoElDia: datos.todoElDia,
      lugar: datos.lugar,
      expedienteRef,
      clienteNombre,
      descripcion: datos.descripcion,
    }
    eventos.value.push(nuevo)
    return nuevo
  }

  async function editarEvento(id: string, datos: DatosEvento): Promise<EventoAgenda> {
    const evento = eventoPorId(id)
    if (!evento) throw new Error('La actuación ya no existe.')
    let expedienteRef: string | null = null
    let clienteNombre: string | null = null
    let expediente: Expediente | undefined
    if (datos.expedienteId) {
      expediente = expedientePorId(datos.expedienteId)
      if (!expediente) throw new Error('El expediente seleccionado ya no existe.')
      expedienteRef = expediente.referencia
      clienteNombre = expediente.clienteNombre
    }
    if (esNube) {
      const repo = requerirRepositorio()
      try {
        const fila = await repo.actualizarEvento(id, {
          titulo: datos.titulo,
          tipo: datos.tipo,
          inicio: datos.inicio,
          todoElDia: datos.todoElDia,
          lugar: datos.lugar,
          expedienteId: datos.expedienteId,
          descripcion: datos.descripcion,
        })
        const actualizado = mapearEventoFila(fila, expediente)
        Object.assign(evento, actualizado)
        return evento
      } catch (error) {
        throw normalizarErrorNube(error, 'No se pudo actualizar la actuación.')
      }
    }
    Object.assign(evento, {
      titulo: datos.titulo,
      tipo: datos.tipo,
      inicio: datos.inicio,
      todoElDia: datos.todoElDia,
      lugar: datos.lugar,
      expedienteRef,
      clienteNombre,
      descripcion: datos.descripcion,
    })
    return evento
  }

  async function eliminarEvento(id: string): Promise<void> {
    if (esNube) {
      const repo = requerirRepositorio()
      try {
        await repo.eliminarEvento(id)
      } catch (error) {
        throw normalizarErrorNube(error, 'No se pudo eliminar la actuación.')
      }
    }
    eventos.value = eventos.value.filter((evento) => evento.id !== id)
  }

  async function restablecerDatos(): Promise<void> {
    if (esNube) {
      throw new Error('Los datos de una cuenta en Supabase no se restablecen desde este panel.')
    }
    const base = datosLocalesMock()
    clientes.value = base.clientes
    expedientes.value = base.expedientes
    documentos.value = base.documentos
    eventos.value = base.eventos
    errorPersistencia.value = null
    clearTimeout(temporizador)
    guardarAhora()
    await limpiarArchivos().catch(() => undefined)
  }

  function guardarInmediatamente(): void {
    if (esNube) return
    clearTimeout(temporizador)
    guardarAhora()
  }

  return {
    esNube,
    clientes,
    expedientes,
    documentos,
    eventos,
    errorPersistencia,
    cargando,
    nubeLista,
    errorCarga,
    expedientesResumen,
    proximosEventos,
    resumen,
    clientePorId,
    expedientePorId,
    documentoPorId,
    eventoPorId,
    recargarNube,
    inicializarNube,
    limpiarNube,
    crearCliente,
    editarCliente,
    eliminarCliente,
    crearExpediente,
    editarExpediente,
    eliminarExpediente,
    crearDocumento,
    editarDocumento,
    descargarContenidoDocumento,
    eliminarDocumento,
    crearEvento,
    editarEvento,
    eliminarEvento,
    restablecerDatos,
    guardarInmediatamente,
  }
})
