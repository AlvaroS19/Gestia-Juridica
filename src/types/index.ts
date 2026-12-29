export type BadgeTono = 'info' | 'success' | 'warning' | 'neutral' | 'danger'

export type ClienteTipo = 'particular' | 'empresa'
export type ClienteEstado = 'activo' | 'inactivo'

export interface Cliente {
  id: string
  nombre: string
  tipo: ClienteTipo
  nif: string
  email: string
  telefono: string
  ciudad: string
  estado: ClienteEstado
  expedientesActivos: number
  fechaAlta: string
}

export type Materia = 'laboral' | 'civil' | 'mercantil' | 'familia' | 'administrativo' | 'penal'
export type EstadoExpediente = 'abierto' | 'en_tramite' | 'suspendido' | 'cerrado'

export interface Expediente {
  id: string
  referencia: string
  titulo: string
  clienteId: string
  clienteNombre: string
  materia: Materia
  juzgado: string
  estado: EstadoExpediente
  responsable: string
  fechaApertura: string
}

export type TipoEvento = 'vista' | 'plazo' | 'reunion' | 'diligencia'

export interface EventoAgenda {
  id: string
  titulo: string
  tipo: TipoEvento
  inicio: string
  todoElDia: boolean
  lugar: string
  expedienteRef: string | null
  clienteNombre: string | null
  descripcion: string
}

export interface ExpedienteResumen extends Expediente {
  proximaActuacion: EventoAgenda | null
}

export type DocumentoFormato = 'pdf' | 'docx' | 'xlsx' | 'jpg'
export type DocumentoCategoria =
  | 'demanda'
  | 'contrato'
  | 'escrito'
  | 'prueba'
  | 'resolucion'
  | 'poder'

export interface Documento {
  id: string
  legacyId?: string
  nombre: string
  formato: DocumentoFormato
  categoria: DocumentoCategoria
  tamanoBytes: number
  expedienteRef: string
  clienteNombre: string
  subidoPor: string
  fechaSubida: string
  archivoDisponible?: boolean
  mimeType?: string
  storagePath?: string
}

export type PrioridadSugerenciaIA = 'alta' | 'media' | 'baja'

export interface DatoParteIA {
  etiqueta: string
  valor: string
}

export interface ParteIA {
  nombre: string
  rol: string
  datosRelevantes: DatoParteIA[]
}

export interface FechaImportanteIA {
  fecha: string
  descripcion: string
  origen: string
}

export interface ActuacionRealizadaIA {
  id: string
  titulo: string
  tipo: TipoEvento
  inicio: string
  todoElDia: boolean
  lugar: string
  descripcion: string
}

export interface SugerenciaIA {
  sugerencia: string
  motivo: string
  prioridad: PrioridadSugerenciaIA
}

export interface AnalisisExpedienteIA {
  resumen: string
  partes: ParteIA[]
  fechasImportantes: FechaImportanteIA[]
  actuacionesRealizadas: ActuacionRealizadaIA[]
  proximasActuacionesSugeridas: SugerenciaIA[]
  informacionFaltante: string[]
  advertencias: string[]
  aviso: string
  modelo: string
  generadoEn: string
}

export interface Usuario {
  nombre: string
  rol: string
  email: string
  iniciales: string
}

export interface Despacho {
  nombre: string
  nif: string
  direccion: string
  ciudad: string
  telefono: string
  email: string
  web: string
}

export type NotificacionTipo = 'documento' | 'vencimiento' | 'cliente'

export interface Notificacion {
  id: string
  tipo: NotificacionTipo
  titulo: string
  detalle: string
  tiempo: string
  leida: boolean
  destino: { path: string; query?: Record<string, string> }
}

export type SearchResultGrupo = 'Clientes' | 'Expedientes' | 'Documentos'

export interface SearchResult {
  id: string
  grupo: SearchResultGrupo
  titulo: string
  subtitulo: string
  destino: { path: string; query?: Record<string, string> }
}

