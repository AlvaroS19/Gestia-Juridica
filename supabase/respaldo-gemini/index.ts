import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  MAX_ACTUACIONES,
  MODELO_GEMINI_POR_DEFECTO,
  type ExpedienteContexto,
} from '../_shared/analisisExpediente.ts'
import {
  crearManejadorAnalisisExpediente,
  type ResultadoCargaContexto,
  type UsuarioAutenticado,
} from './handler.ts'
import { llamarGemini } from './gemini.ts'

const supabaseUrl = (Deno.env.get('SUPABASE_URL') ?? '').trim()
const supabaseAnonKey = (
  Deno.env.get('SUPABASE_ANON_KEY') ??
  Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ??
  ''
).trim()

function crearClienteAutenticado(token: string) {
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}

async function autenticar(token: string): Promise<UsuarioAutenticado | null> {
  if (!supabaseUrl || !supabaseAnonKey) return null
  const supabase = crearClienteAutenticado(token)
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data.user) return null
  return { id: data.user.id }
}

async function cargarContexto(
  expedienteId: string,
  usuarioId: string,
  token: string,
): Promise<ResultadoCargaContexto> {
  if (!supabaseUrl || !supabaseAnonKey) return { ok: false, motivo: 'error' }
  const supabase = crearClienteAutenticado(token)

  const { data: expediente, error: errorExpediente } = await supabase
    .from('expedientes')
    .select(
      'id, owner_id, referencia, titulo, materia, juzgado, estado, responsable, fecha_apertura, cliente_id, created_at',
    )
    .eq('id', expedienteId)
    .maybeSingle()

  if (errorExpediente) return { ok: false, motivo: 'error' }
  if (!expediente || expediente.owner_id !== usuarioId) {
    return { ok: false, motivo: 'no_encontrado' }
  }

  const { data: cliente, error: errorCliente } = await supabase
    .from('clientes')
    .select('id, nombre, tipo, nif, email, telefono, ciudad, estado, created_at')
    .eq('id', expediente.cliente_id)
    .maybeSingle()

  if (errorCliente) return { ok: false, motivo: 'error' }

  const { data: eventos, error: errorEventos } = await supabase
    .from('eventos')
    .select('id, titulo, tipo, inicio, todo_el_dia, lugar, descripcion')
    .eq('expediente_id', expedienteId)
    .order('inicio', { ascending: true })
    .limit(MAX_ACTUACIONES + 1)

  if (errorEventos) return { ok: false, motivo: 'error' }
  if ((eventos?.length ?? 0) > MAX_ACTUACIONES) {
    return { ok: false, motivo: 'demasiados_datos' }
  }

  const contexto: ExpedienteContexto = {
    id: String(expediente.id),
    referencia: String(expediente.referencia ?? ''),
    titulo: String(expediente.titulo ?? ''),
    materia: String(expediente.materia ?? ''),
    juzgado: String(expediente.juzgado ?? ''),
    estado: String(expediente.estado ?? ''),
    responsable: String(expediente.responsable ?? ''),
    fechaApertura: String(expediente.fecha_apertura ?? ''),
    fechaCreacion: String(expediente.created_at ?? ''),
    cliente: cliente
      ? {
          id: String(cliente.id),
          nombre: String(cliente.nombre ?? ''),
          tipo: String(cliente.tipo ?? ''),
          nif: String(cliente.nif ?? ''),
          email: String(cliente.email ?? ''),
          telefono: String(cliente.telefono ?? ''),
          ciudad: String(cliente.ciudad ?? ''),
          estado: String(cliente.estado ?? ''),
          fechaAlta: String(cliente.created_at ?? ''),
        }
      : null,
    actuaciones: (eventos ?? []).map((evento) => ({
      id: String(evento.id),
      titulo: String(evento.titulo ?? ''),
      tipo: String(evento.tipo ?? ''),
      inicio: String(evento.inicio ?? ''),
      todoElDia: Boolean(evento.todo_el_dia),
      lugar: String(evento.lugar ?? ''),
      descripcion: String(evento.descripcion ?? ''),
    })),
  }
  return { ok: true, contexto }
}

const modeloConfigurado = (Deno.env.get('GEMINI_MODEL') ?? '').trim().replace(/^models\//, '')
const modeloDesdeEntorno = /^[A-Za-z0-9._-]{1,100}$/.test(modeloConfigurado)
const modelo = modeloDesdeEntorno ? modeloConfigurado : MODELO_GEMINI_POR_DEFECTO
const origenModelo = modeloDesdeEntorno ? 'GEMINI_MODEL' : 'valor_por_defecto'

const manejador = crearManejadorAnalisisExpediente({
  autenticar,
  cargarContexto,
  llamarGemini: (solicitud) =>
    llamarGemini(solicitud, {
      apiKey: (Deno.env.get('GEMINI_API_KEY') ?? '').trim(),
      origenModelo,
    }),
  modelo,
})

Deno.serve(manejador)
