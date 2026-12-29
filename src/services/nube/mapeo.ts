import type { Cliente, Documento, EventoAgenda, Expediente } from '../../types'
import type {
  ClienteFila,
  DocumentoFila,
  EventoFila,
  ExpedienteFila,
  FilasNube,
} from './tipos'

export interface DatosMapeados {
  clientes: Cliente[]
  expedientes: Expediente[]
  documentos: Documento[]
  eventos: EventoAgenda[]
}

export function mapearClienteFila(
  fila: ClienteFila,
  expedientes: ReadonlyArray<Pick<Expediente, 'clienteId' | 'estado'>>,
): Cliente {
  return {
    id: fila.id,
    nombre: fila.nombre,
    tipo: fila.tipo,
    nif: fila.nif,
    email: fila.email,
    telefono: fila.telefono,
    ciudad: fila.ciudad,
    estado: fila.estado,
    expedientesActivos: expedientes.filter(
      (expediente) =>
        expediente.clienteId === fila.id &&
        (expediente.estado === 'abierto' || expediente.estado === 'en_tramite'),
    ).length,
    fechaAlta: fila.created_at,
  }
}

export function mapearExpedienteFila(
  fila: ExpedienteFila,
  cliente: Pick<Cliente, 'nombre'> | undefined,
): Expediente {
  return {
    id: fila.id,
    referencia: fila.referencia,
    titulo: fila.titulo,
    clienteId: fila.cliente_id,
    clienteNombre: cliente?.nombre ?? 'Cliente no disponible',
    materia: fila.materia,
    juzgado: fila.juzgado,
    estado: fila.estado,
    responsable: fila.responsable,
    fechaApertura: fila.fecha_apertura,
  }
}

export function mapearDocumentoFila(
  fila: DocumentoFila,
  expediente: Pick<Expediente, 'referencia' | 'clienteNombre'> | undefined,
): Documento {
  return {
    id: fila.id,
    legacyId: fila.legacy_id ?? undefined,
    nombre: fila.nombre,
    formato: fila.formato,
    categoria: fila.categoria,
    tamanoBytes: Number(fila.tamano_bytes),
    expedienteRef: expediente?.referencia ?? '',
    clienteNombre: expediente?.clienteNombre ?? 'Cliente no disponible',
    subidoPor: fila.subido_por,
    fechaSubida: fila.fecha_subida,
    archivoDisponible: fila.archivo_disponible,
    mimeType: fila.mime_type ?? undefined,
    storagePath: fila.storage_path ?? undefined,
  }
}

export function mapearEventoFila(
  fila: EventoFila,
  expediente: Pick<Expediente, 'referencia' | 'clienteNombre'> | undefined,
): EventoAgenda {
  return {
    id: fila.id,
    titulo: fila.titulo,
    tipo: fila.tipo,
    inicio: fila.inicio,
    todoElDia: fila.todo_el_dia,
    lugar: fila.lugar,
    expedienteRef: expediente?.referencia ?? null,
    clienteNombre: expediente?.clienteNombre ?? null,
    descripcion: fila.descripcion,
  }
}

export function mapearDatosRemotos(filas: FilasNube): DatosMapeados {
  const expedientesParaConteo = filas.expedientes.map((fila) => ({
    clienteId: fila.cliente_id,
    estado: fila.estado,
  }))
  const clientes = filas.clientes.map((fila) => mapearClienteFila(fila, expedientesParaConteo))
  const clientesPorId = new Map(clientes.map((cliente) => [cliente.id, cliente]))

  const expedientes = filas.expedientes.map((fila) =>
    mapearExpedienteFila(fila, clientesPorId.get(fila.cliente_id)),
  )
  const expedientesPorId = new Map(expedientes.map((expediente) => [expediente.id, expediente]))

  return {
    clientes,
    expedientes,
    documentos: filas.documentos.map((fila) =>
      mapearDocumentoFila(fila, expedientesPorId.get(fila.expediente_id)),
    ),
    eventos: filas.eventos.map((fila) =>
      mapearEventoFila(
        fila,
        fila.expediente_id ? expedientesPorId.get(fila.expediente_id) : undefined,
      ),
    ),
  }
}
