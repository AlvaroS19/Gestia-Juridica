import type {
  BadgeTono,
  ClienteEstado,
  ClienteTipo,
  DocumentoCategoria,
  DocumentoFormato,
  EstadoExpediente,
  Materia,
  TipoEvento,
} from '../types'

export const ESTADO_EXPEDIENTE_META: Record<EstadoExpediente, { label: string; tono: BadgeTono }> = {
  abierto: { label: 'Abierto', tono: 'info' },
  en_tramite: { label: 'En trámite', tono: 'warning' },
  suspendido: { label: 'Suspendido', tono: 'neutral' },
  cerrado: { label: 'Cerrado', tono: 'success' },
}

export const ESTADOS_EXPEDIENTE: EstadoExpediente[] = [
  'abierto',
  'en_tramite',
  'suspendido',
  'cerrado',
]

export const MATERIA_LABELS: Record<Materia, string> = {
  laboral: 'Laboral',
  civil: 'Civil',
  mercantil: 'Mercantil',
  familia: 'Familia',
  administrativo: 'Administrativo',
  penal: 'Penal',
}

export const MATERIAS: Materia[] = [
  'laboral',
  'civil',
  'mercantil',
  'familia',
  'administrativo',
  'penal',
]

export const CLIENTE_ESTADO_META: Record<ClienteEstado, { label: string; tono: BadgeTono }> = {
  activo: { label: 'Activo', tono: 'success' },
  inactivo: { label: 'Inactivo', tono: 'neutral' },
}

export const CLIENTE_TIPO_LABELS: Record<ClienteTipo, string> = {
  particular: 'Particular',
  empresa: 'Empresa',
}

export const CLIENTE_TIPO_PLURAL: Record<ClienteTipo, string> = {
  particular: 'Particulares',
  empresa: 'Empresas',
}

export const CLIENTE_TIPOS: ClienteTipo[] = ['empresa', 'particular']

export const TIPO_EVENTO_META: Record<TipoEvento, { label: string; tono: BadgeTono }> = {
  vista: { label: 'Vista', tono: 'info' },
  plazo: { label: 'Plazo', tono: 'warning' },
  reunion: { label: 'Reunión', tono: 'success' },
  diligencia: { label: 'Diligencia', tono: 'neutral' },
}

export const TIPOS_EVENTO: TipoEvento[] = ['vista', 'plazo', 'reunion', 'diligencia']

export const DOCUMENTO_CATEGORIA_LABELS: Record<DocumentoCategoria, string> = {
  demanda: 'Demanda',
  contrato: 'Contrato',
  escrito: 'Escrito',
  prueba: 'Prueba',
  resolucion: 'Resolución',
  poder: 'Poder',
}

export const DOCUMENTO_FORMATO_LABELS: Record<DocumentoFormato, string> = {
  pdf: 'PDF',
  docx: 'DOCX',
  xlsx: 'XLSX',
  jpg: 'JPG',
}

export const FORMATOS_DOCUMENTO: DocumentoFormato[] = ['pdf', 'docx', 'xlsx', 'jpg']
