import type {
  ClienteEstado,
  ClienteTipo,
  DocumentoCategoria,
  DocumentoFormato,
  EstadoExpediente,
  Materia,
  TipoEvento,
} from '../../types'

export const BUCKET_DOCUMENTOS = 'documentos'

export interface ClienteFila {
  id: string
  owner_id: string
  legacy_id: string | null
  nombre: string
  tipo: ClienteTipo
  nif: string
  email: string
  telefono: string
  ciudad: string
  estado: ClienteEstado
  created_at: string
  updated_at: string
}

export interface ExpedienteFila {
  id: string
  owner_id: string
  legacy_id: string | null
  referencia: string
  titulo: string
  cliente_id: string
  materia: Materia
  juzgado: string
  estado: EstadoExpediente
  responsable: string
  fecha_apertura: string
  created_at: string
  updated_at: string
}

export interface DocumentoFila {
  id: string
  owner_id: string
  legacy_id: string | null
  nombre: string
  formato: DocumentoFormato
  categoria: DocumentoCategoria
  tamano_bytes: number
  expediente_id: string
  subido_por: string
  fecha_subida: string
  storage_path: string | null
  archivo_disponible: boolean
  mime_type: string | null
  created_at: string
  updated_at: string
}

export interface EventoFila {
  id: string
  owner_id: string
  legacy_id: string | null
  titulo: string
  tipo: TipoEvento
  inicio: string
  todo_el_dia: boolean
  lugar: string
  expediente_id: string | null
  descripcion: string
  created_at: string
  updated_at: string
}

export interface FilasNube {
  clientes: ClienteFila[]
  expedientes: ExpedienteFila[]
  documentos: DocumentoFila[]
  eventos: EventoFila[]
}

export interface EntradaCliente {
  nombre: string
  tipo: ClienteTipo
  nif: string
  email: string
  telefono: string
  ciudad: string
  estado: ClienteEstado
}

export interface EntradaExpediente {
  titulo: string
  clienteId: string
  materia: Materia
  juzgado: string
  estado: EstadoExpediente
  responsable: string
  fechaApertura: string
}

export interface EntradaDocumento {
  nombre: string
  formato: DocumentoFormato
  categoria: DocumentoCategoria
  expedienteId: string
  subidoPor: string
  mimeType?: string
  tamanoBytes?: number
  archivo?: Blob | null
}

export interface EntradaDocumentoEdicion {
  nombre: string
  formato: DocumentoFormato
  categoria: DocumentoCategoria
  expedienteId: string
  subidoPor?: string
  mimeType?: string
  tamanoBytes?: number
  archivo?: Blob | null
}

export interface EntradaEvento {
  titulo: string
  tipo: TipoEvento
  inicio: string
  todoElDia: boolean
  lugar: string
  expedienteId: string | null
  descripcion: string
}

export interface OpcionesLegacy {
  legacyId?: string
  fechaAlta?: string
  referencia?: string
  fechaSubida?: string
}
