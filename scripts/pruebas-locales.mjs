import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createPinia, setActivePinia } from 'pinia'

class AlmacenLocalFalso {
  constructor() {
    this.mapa = new Map()
  }
  get length() {
    return this.mapa.size
  }
  clear() {
    this.mapa.clear()
  }
  getItem(clave) {
    return this.mapa.has(clave) ? this.mapa.get(clave) : null
  }
  key(indice) {
    return Array.from(this.mapa.keys())[indice] ?? null
  }
  removeItem(clave) {
    this.mapa.delete(clave)
  }
  setItem(clave, valor) {
    this.mapa.set(clave, String(valor))
  }
}

globalThis.localStorage = new AlmacenLocalFalso()

const servidor = await createServer({
  root: process.cwd(),
  appType: 'custom',
  logLevel: 'error',
  envFile: false,
  server: { middlewareMode: true },
})

let superadas = 0
async function prueba(nombre, fn) {
  try {
    await fn()
    superadas += 1
    console.log(`OK  ${nombre}`)
  } catch (error) {
    console.error(`FALLO  ${nombre}`)
    throw error
  }
}

try {
  const config = await servidor.ssrLoadModule('/src/services/nube/configuracion.ts')
  const archivos = await servidor.ssrLoadModule('/src/utils/archivos.ts')
  const mapeo = await servidor.ssrLoadModule('/src/services/nube/mapeo.ts')
  const autenticacion = await servidor.ssrLoadModule('/src/services/nube/autenticacion.ts')
  const datosLocales = await servidor.ssrLoadModule('/src/services/datosLocales.ts')
  const migracion = await servidor.ssrLoadModule('/src/services/nube/migracionLocal.ts')
  const supabaseCliente = await servidor.ssrLoadModule('/src/services/supabase.ts')
  const generadoresDemo = await servidor.ssrLoadModule('/src/services/demo/generadores.ts')
  const completarDemo = await servidor.ssrLoadModule(
    '/src/services/demo/completarDocumentosDemo.ts',
  )
  const repositorioModulo = await servidor.ssrLoadModule(
    '/src/services/nube/repositorioSupabase.ts',
  )
  const documentosMockModulo = await servidor.ssrLoadModule(
    '/src/services/mock/documentos.data.ts',
  )
  const analisisEdge = await servidor.ssrLoadModule(
    '/supabase/functions/_shared/analisisExpediente.ts',
  )
  const analisisHandlerModulo = await servidor.ssrLoadModule(
    '/supabase/functions/analizar-expediente/handler.ts',
  )
  const groqModulo = await servidor.ssrLoadModule(
    '/supabase/functions/analizar-expediente/groq.ts',
  )
  const analisisGroq = await servidor.ssrLoadModule('/supabase/functions/_shared/analisisGroq.ts')
  const { useDatosStore } = await servidor.ssrLoadModule('/src/stores/datos.ts')

  const EXPEDIENTE_IA_ID = '11111111-1111-4111-8111-111111111111'

  function contextoExpedientePrueba(cambios = {}) {
    return {
      id: EXPEDIENTE_IA_ID,
      referencia: 'EXP-2026-0148',
      titulo: 'Despido improcedente',
      materia: 'laboral',
      juzgado: 'Juzgado de lo Social nº 3 de Madrid',
      estado: 'en_tramite',
      responsable: 'Elena Vargas',
      fechaApertura: '2026-01-15T10:00:00.000Z',
      fechaCreacion: '2026-01-10T10:00:00.000Z',
      cliente: {
        id: '22222222-2222-4222-8222-222222222222',
        nombre: 'María Teresa Ruiz',
        tipo: 'particular',
        nif: '48291736K',
        email: 'maria@example.com',
        telefono: '612345678',
        ciudad: 'Madrid',
        estado: 'activo',
        fechaAlta: '2025-12-01T10:00:00.000Z',
      },
      actuaciones: [
        {
          id: 'ev-1',
          titulo: 'Reunión inicial con la clienta',
          tipo: 'reunion',
          inicio: '2026-01-16T10:00:00.000Z',
          todoElDia: false,
          lugar: 'Despacho',
          descripcion: 'Revisión de documentación laboral.',
        },
        {
          id: 'ev-2',
          titulo: 'Vista oral',
          tipo: 'vista',
          inicio: '2026-04-20T09:00:00.000Z',
          todoElDia: false,
          lugar: 'Juzgado de lo Social nº 3',
          descripcion: '',
        },
      ],
      ...cambios,
    }
  }

  const salidaModelo = (cambios = {}) =>
    JSON.stringify({
      resumen: 'Consta registrado un procedimiento por despido.',
      datosUtiles: ['parte contraria'],
      ...cambios,
    })

  // Caso con una reunión anterior a la apertura, una vista contradictoria y un plazo.
  function contextoAnomalo() {
    const acto = (id, titulo, tipo, inicio, descripcion = '') => ({
      id, titulo, tipo, inicio, todoElDia: false, lugar: '', descripcion,
    })
    return contextoExpedientePrueba({
      actuaciones: [
        acto('a1', 'Reunión de seguimiento', 'reunion', '2025-12-10T09:00:00.000Z'),
        acto('a2', 'Vista señalada', 'vista', '2026-11-12T09:00:00.000Z', 'La vista es el 20/11/2026.'),
        acto('a3', 'Plazo pendiente', 'plazo', '2026-05-04T09:00:00.000Z'),
      ],
    })
  }

  function peticionAnalisis(opciones = {}) {
    const token = opciones.token === undefined ? 'token-valido' : opciones.token
    const cuerpo =
      opciones.cuerpo === undefined
        ? JSON.stringify({ expedienteId: opciones.expedienteId ?? EXPEDIENTE_IA_ID })
        : opciones.cuerpo
    const cabeceras = { 'Content-Type': 'application/json' }
    if (token) cabeceras.Authorization = `Bearer ${token}`
    return new Request('http://localhost/functions/v1/analizar-expediente', {
      method: opciones.metodo ?? 'POST',
      headers: cabeceras,
      body: opciones.metodo === 'OPTIONS' ? undefined : cuerpo,
    })
  }

  function crearManejadorIA(opciones = {}) {
    const llamadas = {
      autenticar: 0,
      cargarContexto: 0,
      llamarModelo: 0,
      solicitud: null,
    }
    const contexto = opciones.contexto ?? contextoExpedientePrueba()
    const deps = {
      autenticar: async (token) => {
        llamadas.autenticar += 1
        if (opciones.autenticar) return opciones.autenticar(token)
        return token === 'token-valido' ? { id: 'usuario-1' } : null
      },
      cargarContexto: async (expedienteId, usuarioId, token) => {
        llamadas.cargarContexto += 1
        if (opciones.cargarContexto) {
          return opciones.cargarContexto(expedienteId, usuarioId, token)
        }
        return { ok: true, contexto }
      },
      llamarModelo: async (solicitud) => {
        llamadas.llamarModelo += 1
        llamadas.solicitud = solicitud
        if (opciones.llamarModelo) return opciones.llamarModelo(solicitud)
        return { ok: true, texto: salidaModelo() }
      },
      ahora: () => new Date('2026-12-29T10:00:00.000Z'),
    }
    return {
      manejador: analisisHandlerModulo.crearManejadorAnalisisExpediente(deps),
      llamadas,
      contexto,
      deps,
    }
  }

  await prueba('configuración: sin variables mantiene el modo local', () => {
    assert.deepEqual(config.evaluarConfiguracionSupabase(undefined, undefined), {
      configurada: false,
      error: null,
    })
    assert.deepEqual(config.evaluarConfiguracionSupabase('  ', ''), {
      configurada: false,
      error: null,
    })
  })

  await prueba('configuración: detecta variables incompletas, claves secretas y URLs inválidas', () => {
    const incompleta = config.evaluarConfiguracionSupabase('https://abc.supabase.co', '')
    assert.equal(incompleta.configurada, false)
    assert.match(incompleta.error, /incompleta/i)
    const secreta = config.evaluarConfiguracionSupabase(
      'https://abc.supabase.co',
      'sb_secret_escondida',
    )
    assert.equal(secreta.configurada, false)
    assert.match(secreta.error, /secreta|Publishable/i)
    const malaUrl = config.evaluarConfiguracionSupabase('no-es-url', 'sb_publishable_abc')
    assert.equal(malaUrl.configurada, false)
    const valida = config.evaluarConfiguracionSupabase(
      'https://abc.supabase.co',
      'sb_publishable_abc',
    )
    assert.deepEqual(valida, { configurada: true, error: null })
  })

  await prueba('servicio Supabase: no se conecta ni crea cliente si no está configurado', () => {
    assert.equal(supabaseCliente.isSupabaseConfigured, false)
    assert.equal(supabaseCliente.errorConfiguracionSupabase, null)
    assert.throws(() => supabaseCliente.getSupabaseClient(), /no está configurado/i)
  })

  await prueba('archivos: formatos, saneado y ruta de Storage', () => {
    assert.equal(archivos.formatoDesdeNombre('Demanda.PDF'), 'pdf')
    assert.equal(archivos.formatoDesdeNombre('foto.jpeg'), 'jpg')
    assert.equal(archivos.formatoDesdeNombre('notas.txt'), null)
    assert.equal(archivos.sanitizarNombreArchivo('  Niño / contrato?.pdf '), 'Nino_contrato_.pdf')
    const ruta = archivos.construirRutaArchivo('user-1', 'doc-1', 'Mi archivo.pdf', 'abc')
    assert.equal(ruta, 'user-1/doc-1/abc-Mi_archivo.pdf')
  })

  await prueba('mapeo: filas remotas a modelos de la aplicación', () => {
    const filas = {
      clientes: [
        {
          id: 'c1',
          owner_id: 'u1',
          legacy_id: 'cli-001',
          nombre: 'Cliente Uno',
          tipo: 'particular',
          nif: '12345678A',
          email: 'uno@example.com',
          telefono: '600000000',
          ciudad: 'Madrid',
          estado: 'activo',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        },
      ],
      expedientes: [
        {
          id: 'e1',
          owner_id: 'u1',
          legacy_id: 'exp-001',
          referencia: 'EXP-2026-0001',
          titulo: 'Asunto de prueba',
          cliente_id: 'c1',
          materia: 'civil',
          juzgado: 'Juzgado 1',
          estado: 'abierto',
          responsable: 'Elena',
          fecha_apertura: '2026-01-02T00:00:00.000Z',
          created_at: '2026-01-02T00:00:00.000Z',
          updated_at: '2026-01-02T00:00:00.000Z',
        },
      ],
      documentos: [
        {
          id: 'd1',
          owner_id: 'u1',
          legacy_id: 'doc-001',
          nombre: 'Contrato.pdf',
          formato: 'pdf',
          categoria: 'contrato',
          tamano_bytes: 123,
          expediente_id: 'e1',
          subido_por: 'Elena',
          fecha_subida: '2026-01-03T00:00:00.000Z',
          storage_path: 'u1/d1/Contrato.pdf',
          archivo_disponible: true,
          mime_type: 'application/pdf',
          created_at: '2026-01-03T00:00:00.000Z',
          updated_at: '2026-01-03T00:00:00.000Z',
        },
      ],
      eventos: [
        {
          id: 'ev1',
          owner_id: 'u1',
          legacy_id: 'evt-001',
          titulo: 'Vista oral',
          tipo: 'vista',
          inicio: '2026-02-01T09:00:00.000Z',
          todo_el_dia: false,
          lugar: 'Juzgado',
          expediente_id: 'e1',
          descripcion: 'Descripción',
          created_at: '2026-01-04T00:00:00.000Z',
          updated_at: '2026-01-04T00:00:00.000Z',
        },
      ],
    }
    const datos = mapeo.mapearDatosRemotos(filas)
    assert.equal(datos.clientes[0].expedientesActivos, 1)
    assert.equal(datos.expedientes[0].clienteNombre, 'Cliente Uno')
    assert.equal(datos.documentos[0].expedienteRef, 'EXP-2026-0001')
    assert.equal(datos.documentos[0].clienteNombre, 'Cliente Uno')
    assert.equal(datos.documentos[0].storagePath, 'u1/d1/Contrato.pdf')
    assert.equal(datos.documentos[0].legacyId, 'doc-001')
    assert.equal(datos.eventos[0].expedienteRef, 'EXP-2026-0001')
    assert.equal(datos.eventos[0].clienteNombre, 'Cliente Uno')
  })

  await prueba('autenticación: usuario, iniciales y errores legibles', () => {
    const usuario = autenticacion.mapearUsuarioAuth({
      id: 'u1',
      email: 'ana.lopez@example.com',
      user_metadata: { full_name: 'Ana López', rol: 'Socia' },
    })
    assert.deepEqual(usuario, {
      nombre: 'Ana López',
      rol: 'Socia',
      email: 'ana.lopez@example.com',
      iniciales: 'AL',
    })
    const sinMeta = autenticacion.mapearUsuarioAuth({
      id: 'u2',
      email: 'carlos.mendoza@example.com',
      user_metadata: {},
    })
    assert.equal(sinMeta.nombre, 'Carlos Mendoza')
    assert.equal(sinMeta.iniciales, 'CM')
    assert.match(
      autenticacion.mensajeErrorAutenticacion({ message: 'Invalid login credentials' }),
      /Correo o contraseña/i,
    )
    assert.match(
      autenticacion.mensajeErrorAutenticacion(new TypeError('Failed to fetch')),
      /No se pudo conectar/i,
    )
  })

  await prueba('store local: CRUD, cascada y persistencia sin variables de entorno', async () => {
    localStorage.clear()
    setActivePinia(createPinia())
    const datos = useDatosStore()
    assert.equal(datos.esNube, false)
    assert.equal(datos.clientes.length, 12)
    assert.equal(datos.errorPersistencia, null)

    const cliente = await datos.crearCliente({
      nombre: 'Cliente Prueba',
      tipo: 'empresa',
      nif: 'B99999999',
      email: 'prueba@example.com',
      telefono: '600111222',
      ciudad: 'Sevilla',
      estado: 'activo',
    })
    const expediente = await datos.crearExpediente({
      titulo: 'Asunto de prueba local',
      clienteId: cliente.id,
      materia: 'mercantil',
      juzgado: 'Juzgado de lo Mercantil nº 1',
      estado: 'abierto',
      responsable: 'Elena Vargas',
      fechaApertura: new Date().toISOString(),
    })
    assert.match(expediente.referencia, /^EXP-\d{4}-\d{4}$/)
    assert.equal(datos.clientePorId(cliente.id)?.expedientesActivos, 1)

    const documento = await datos.crearDocumento({
      nombre: 'Prueba.pdf',
      formato: 'pdf',
      categoria: 'prueba',
      tamanoBytes: 100,
      expedienteId: expediente.id,
      subidoPor: 'Elena Vargas',
      archivoDisponible: false,
    })
    const evento = await datos.crearEvento({
      titulo: 'Actuación de prueba',
      tipo: 'vista',
      inicio: new Date(Date.now() + 86_400_000).toISOString(),
      todoElDia: false,
      lugar: 'Juzgado',
      expedienteId: expediente.id,
      descripcion: '',
    })
    assert.equal(datos.documentos.some((item) => item.id === documento.id), true)
    assert.equal(datos.eventos.some((item) => item.id === evento.id), true)

    const resultado = await datos.eliminarExpediente(expediente.id)
    assert.deepEqual(resultado, {
      ok: true,
      documentosEliminados: 1,
      eventosEliminados: 1,
    })
    assert.equal(datos.expedientePorId(expediente.id), undefined)
    assert.equal(datos.documentoPorId(documento.id), undefined)

    datos.guardarInmediatamente()
    const guardado = JSON.parse(localStorage.getItem(datosLocales.CLAVE_ALMACEN_LOCAL))
    assert.equal(guardado.version, 1)
    assert.equal(guardado.clientes.some((item) => item.nombre === 'Cliente Prueba'), true)
  })

  class RepositorioFalso {
    constructor() {
      this.filas = { clientes: [], expedientes: [], documentos: [], eventos: [] }
      this.secuencia = 0
      this.adjuntos = new Map()
    }
    async cargarFilas() {
      return this.filas
    }
    async crearCliente(datos, opciones) {
      const fila = {
        id: `c-${++this.secuencia}`,
        legacy_id: opciones?.legacyId ?? null,
        nombre: datos.nombre,
        estado: datos.estado,
      }
      this.filas.clientes.push(fila)
      return fila
    }
    async crearExpediente(datos, opciones) {
      const fila = {
        id: `e-${++this.secuencia}`,
        legacy_id: opciones?.legacyId ?? null,
        referencia: opciones?.referencia ?? `EXP-2026-${this.secuencia}`,
        cliente_id: datos.clienteId,
      }
      this.filas.expedientes.push(fila)
      return fila
    }
    async crearDocumento(datos, opciones) {
      const fila = {
        id: `d-${++this.secuencia}`,
        legacy_id: opciones?.legacyId ?? null,
        nombre: datos.nombre,
        expediente_id: datos.expedienteId,
        archivo_disponible: false,
      }
      this.filas.documentos.push(fila)
      return fila
    }
    async adjuntarArchivoMigracion(id, nombre, archivo, mimeType) {
      const fila = this.filas.documentos.find((item) => item.id === id)
      if (!fila) throw new Error('Documento no encontrado')
      fila.archivo_disponible = true
      this.adjuntos.set(id, { nombre, size: archivo.size, mimeType })
      return fila
    }
    async crearEvento(datos, opciones) {
      const fila = {
        id: `ev-${++this.secuencia}`,
        legacy_id: opciones?.legacyId ?? null,
        titulo: datos.titulo,
        expediente_id: datos.expedienteId,
      }
      this.filas.eventos.push(fila)
      return fila
    }
  }

  await prueba('migración local: idempotente, sin borrar datos y reporta archivos', async () => {
    const repositorio = new RepositorioFalso()
    const locales = {
      version: 1,
      clientes: [
        {
          id: 'cli-001',
          nombre: 'María Teresa Ruiz',
          tipo: 'particular',
          nif: '48291736K',
          email: 'maria@example.com',
          telefono: '612345678',
          ciudad: 'Madrid',
          estado: 'activo',
          fechaAlta: '2025-01-01T00:00:00.000Z',
        },
      ],
      expedientes: [
        {
          id: 'exp-001',
          referencia: 'EXP-2026-0148',
          titulo: 'Despido improcedente',
          clienteId: 'cli-001',
          materia: 'laboral',
          juzgado: 'Juzgado de lo Social',
          estado: 'en_tramite',
          responsable: 'Elena Vargas',
          fechaApertura: '2025-02-01T00:00:00.000Z',
        },
      ],
      documentos: [
        {
          id: 'doc-001',
          nombre: 'Demanda.pdf',
          formato: 'pdf',
          categoria: 'demanda',
          tamanoBytes: 1000,
          expedienteRef: 'EXP-2026-0148',
          clienteNombre: 'María Teresa Ruiz',
          subidoPor: 'Elena Vargas',
          fechaSubida: '2025-03-01T00:00:00.000Z',
          archivoDisponible: true,
        },
        {
          id: 'doc-002',
          nombre: 'Anexo.pdf',
          formato: 'pdf',
          categoria: 'prueba',
          tamanoBytes: 500,
          expedienteRef: 'EXP-2026-0148',
          clienteNombre: 'María Teresa Ruiz',
          subidoPor: 'Elena Vargas',
          fechaSubida: '2025-03-02T00:00:00.000Z',
          archivoDisponible: false,
        },
      ],
      eventos: [
        {
          id: 'evt-001',
          titulo: 'Vista oral',
          tipo: 'vista',
          inicio: '2026-04-01T09:00:00.000Z',
          todoElDia: false,
          lugar: 'Juzgado',
          expedienteRef: 'EXP-2026-0148',
          clienteNombre: 'María Teresa Ruiz',
          descripcion: '',
        },
        {
          id: 'evt-002',
          titulo: 'Reunión interna',
          tipo: 'reunion',
          inicio: '2026-04-02T10:00:00.000Z',
          todoElDia: false,
          lugar: 'Despacho',
          expedienteRef: null,
          clienteNombre: null,
          descripcion: '',
        },
      ],
    }
    const opciones = {
      obtenerBlob: async (id) =>
        id === 'doc-001' ? new Blob(['contenido'], { type: 'application/pdf' }) : null,
    }

    const primera = await migracion.migrarDatosLocales(repositorio, locales, opciones)
    assert.equal(primera.completa, true)
    assert.deepEqual(primera.clientes, { creados: 1, existentes: 0 })
    assert.deepEqual(primera.expedientes, { creados: 1, existentes: 0 })
    assert.deepEqual(primera.documentos, { creados: 2, existentes: 0 })
    assert.deepEqual(primera.eventos, { creados: 2, existentes: 0 })
    assert.equal(primera.archivosSubidos, 1)
    assert.equal(primera.archivosNoDisponibles, 1)
    assert.equal(primera.incidencias.length, 0)
    assert.equal(repositorio.filas.clientes.length, 1)
    assert.equal(repositorio.filas.expedientes[0].referencia, 'EXP-2026-0148')
    assert.equal(repositorio.filas.eventos[0].expediente_id, repositorio.filas.expedientes[0].id)
    assert.equal(repositorio.filas.eventos[1].expediente_id, null)
    assert.equal(repositorio.adjuntos.size, 1)
    assert.equal(locales.documentos.length, 2)

    const segunda = await migracion.migrarDatosLocales(repositorio, locales, opciones)
    assert.equal(segunda.completa, true)
    assert.deepEqual(segunda.clientes, { creados: 0, existentes: 1 })
    assert.deepEqual(segunda.expedientes, { creados: 0, existentes: 1 })
    assert.deepEqual(segunda.documentos, { creados: 0, existentes: 2 })
    assert.deepEqual(segunda.eventos, { creados: 0, existentes: 2 })
    assert.equal(segunda.archivosSubidos, 0)
    assert.equal(repositorio.filas.clientes.length, 1)
    assert.equal(repositorio.filas.documentos.length, 2)
    assert.equal(repositorio.filas.eventos.length, 2)
  })

  await prueba('migración local: continúa y reporta si falta un expediente', async () => {
    const repositorio = new RepositorioFalso()
    const locales = {
      version: 1,
      clientes: [],
      expedientes: [],
      documentos: [
        {
          id: 'doc-huerfano',
          nombre: 'Huerfano.pdf',
          formato: 'pdf',
          categoria: 'prueba',
          tamanoBytes: 10,
          expedienteRef: 'EXP-2026-9999',
          clienteNombre: 'Nadie',
          subidoPor: 'Elena',
          fechaSubida: '2025-01-01T00:00:00.000Z',
          archivoDisponible: false,
        },
      ],
      eventos: [],
    }
    const resultado = await migracion.migrarDatosLocales(repositorio, locales)
    assert.equal(resultado.completa, false)
    assert.equal(resultado.documentos.creados, 0)
    assert.equal(resultado.incidencias.length, 1)
    assert.match(resultado.incidencias[0], /EXP-2026-9999/)
  })

  function lienzoFalso(textos) {
    const contexto = {
      fillStyle: '',
      font: '',
      textAlign: '',
      fillRect() {},
      fillText(texto) {
        textos.push(texto)
      },
      save() {},
      restore() {},
      translate() {},
      rotate() {},
    }
    return {
      width: 0,
      height: 0,
      getContext() {
        return contexto
      },
      toBlob(callback, tipo) {
        callback(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: tipo ?? 'image/jpeg' }))
      },
    }
  }

  await prueba('archivos demo: PDF, XLSX, DOCX y JPG ficticios con aviso y formato original', async () => {
    const base = {
      expedienteRef: 'EXP-2026-0148',
      clienteNombre: 'Cliente Ficticio',
      subidoPor: 'Usuario Demo',
      fechaSubida: '2026-01-01T00:00:00.000Z',
      archivoDisponible: false,
    }
    const documentos = [
      {
        ...base,
        id: 'p',
        legacyId: 'doc-005',
        nombre: 'Informe pericial de daños.pdf',
        formato: 'pdf',
        categoria: 'prueba',
        tamanoBytes: 1,
      },
      {
        ...base,
        id: 'x',
        legacyId: 'doc-003',
        nombre: 'Facturas proveedor 2026.xlsx',
        formato: 'xlsx',
        categoria: 'prueba',
        tamanoBytes: 1,
      },
      {
        ...base,
        id: 'd',
        legacyId: 'doc-004',
        nombre: 'Convenio regulador borrador.docx',
        formato: 'docx',
        categoria: 'escrito',
        tamanoBytes: 1,
      },
      {
        ...base,
        id: 'j',
        legacyId: 'doc-007',
        nombre: 'Fotografías estado de la obra.jpg',
        formato: 'jpg',
        categoria: 'prueba',
        tamanoBytes: 1,
      },
    ]
    const textosJpg = []
    const crearCanvas = () => lienzoFalso(textosJpg)

    for (const documento of documentos) {
      const archivo = await generadoresDemo.generarArchivoDemo(documento, { crearCanvas })
      assert.equal(archivo.nombre, documento.nombre)
      assert.equal(archivo.mimeType, archivos.MIME_POR_FORMATO[documento.formato])
      const bytes = new Uint8Array(await archivo.blob.arrayBuffer())

      if (documento.formato === 'pdf') {
        const texto = Buffer.from(bytes).toString('latin1')
        assert.equal(texto.startsWith('%PDF-1.4'), true)
        assert.match(texto, /DOCUMENTO FICTICIO DE DEMOSTRACI/)
        assert.match(texto, /SIN VALIDEZ LEGAL/)
        const paginas = (texto.match(/\/Type\s*\/Page\b/g) ?? []).length
        assert.ok(paginas >= 2)
        const avisos = (texto.match(/DOCUMENTO FICTICIO DE DEMOSTRACI/g) ?? []).length
        assert.ok(avisos >= paginas * 2)
      } else if (documento.formato === 'jpg') {
        assert.equal(bytes[0], 0xff)
        assert.equal(bytes[1], 0xd8)
        assert.ok(textosJpg.includes(generadoresDemo.AVISO_DOCUMENTO_FICTICIO))
        assert.ok(textosJpg.some((texto) => texto.includes(documento.nombre)))
      } else {
        assert.equal(bytes[0], 0x50)
        assert.equal(bytes[1], 0x4b)
        const texto = Buffer.from(bytes).toString('utf8')
        assert.match(texto, /DOCUMENTO FICTICIO DE DEMOSTRACIÓN — SIN VALIDEZ LEGAL/)
        if (documento.formato === 'docx') {
          assert.match(texto, /word\/document\.xml/)
          assert.match(texto, /word\/header1\.xml/)
          assert.match(texto, /word\/footer1\.xml/)
        } else {
          assert.match(texto, /xl\/worksheets\/sheet1\.xml/)
        }
      }
    }
  })

  await prueba('archivos demo: 13 adjuntos, sin duplicados, sin tocar otros y segunda pasada omitida', async () => {
    const documentosCloud = documentosMockModulo.documentosMock.map((documento) => ({
      ...documento,
      id: `remote-${documento.id}`,
      legacyId: documento.id,
      archivoDisponible: false,
      storagePath: undefined,
    }))
    const documentoreal = {
      ...documentosCloud[0],
      id: 'remote-real',
      legacyId: 'doc-real',
      nombre: 'Documento real.pdf',
    }
    const adjuntos = []
    const repositorio = {
      async adjuntarArchivoDocumento(id, nombre, archivo, mimeType) {
        adjuntos.push({ id, nombre, size: archivo.size, mimeType })
        return {}
      },
    }
    const textosJpg = []
    const opciones = { crearCanvas: () => lienzoFalso(textosJpg) }

    const primera = await completarDemo.completarDocumentosDemo(
      [...documentosCloud, documentoreal],
      repositorio,
      opciones,
    )
    assert.deepEqual(primera, { adjuntados: 13, omitidos: 0, errores: [] })
    assert.equal(adjuntos.length, 13)
    assert.deepEqual(
      adjuntos.map((item) => item.id),
      documentosCloud.map((documento) => documento.id),
    )
    assert.equal(adjuntos.some((item) => item.id === 'remote-real'), false)
    for (const documento of documentosCloud) {
      const adjunto = adjuntos.find((item) => item.id === documento.id)
      assert.equal(adjunto.nombre, documento.nombre)
      assert.equal(adjunto.mimeType, archivos.MIME_POR_FORMATO[documento.formato])
      assert.ok(adjunto.size > 0)
    }
    assert.equal(
      documentosCloud.every(
        (documento) => documento.archivoDisponible === false && !documento.storagePath,
      ),
      true,
    )

    const documentosDespues = documentosCloud.map((documento) => ({
      ...documento,
      archivoDisponible: true,
      storagePath: `user-1/${documento.id}/${documento.nombre}`,
    }))
    const segunda = await completarDemo.completarDocumentosDemo(
      [...documentosDespues, documentoreal],
      repositorio,
      opciones,
    )
    assert.deepEqual(segunda, { adjuntados: 0, omitidos: 13, errores: [] })
    assert.equal(adjuntos.length, 13)
  })

  await prueba('archivos demo: registra errores y continúa con el resto', async () => {
    const documentos = documentosMockModulo.documentosMock.slice(0, 3).map((documento) => ({
      ...documento,
      id: `remote-${documento.id}`,
      legacyId: documento.id,
      archivoDisponible: false,
      storagePath: undefined,
    }))
    const repositorio = {
      async adjuntarArchivoDocumento(id) {
        if (id === 'remote-doc-002') throw new Error('Fallo simulado de red')
        return {}
      },
    }
    const resultado = await completarDemo.completarDocumentosDemo(documentos, repositorio, {
      crearCanvas: () => lienzoFalso([]),
    })
    assert.equal(resultado.adjuntados, 2)
    assert.equal(resultado.omitidos, 0)
    assert.equal(resultado.errores.length, 1)
    assert.equal(resultado.errores[0].documentoId, 'remote-doc-002')
    assert.match(resultado.errores[0].mensaje, /Fallo simulado de red/)
  })

  function clienteSupabaseFalso(opciones) {
    const llamadas = { uploads: [], updates: [], removes: [], eq: [], is: [], tabla: null, bucket: null }
    const constructor = {
      update(payload) {
        llamadas.updates.push(payload)
        return constructor
      },
      eq(columna, valor) {
        llamadas.eq.push([columna, valor])
        return constructor
      },
      is(columna, valor) {
        llamadas.is.push([columna, valor])
        return constructor
      },
      select() {
        return constructor
      },
      single() {
        return Promise.resolve({ data: opciones.row ?? null, error: opciones.error ?? null })
      },
    }
    return {
      llamadas,
      client: {
        storage: {
          from(bucket) {
            llamadas.bucket = bucket
            return {
              upload(ruta, archivo, opcionesUpload) {
                llamadas.uploads.push({ ruta, size: archivo.size, opciones: opcionesUpload })
                return Promise.resolve({ data: { path: ruta }, error: null })
              },
              remove(rutas) {
                llamadas.removes.push(rutas)
                return Promise.resolve({ data: [], error: null })
              },
            }
          },
        },
        from(tabla) {
          llamadas.tabla = tabla
          return constructor
        },
      },
    }
  }

  await prueba('repositorio: adjunta solo campos técnicos y no sobrescribe', async () => {
    const falso = clienteSupabaseFalso({
      row: { id: 'doc-id', archivo_disponible: true },
    })
    const repositorio = new repositorioModulo.RepositorioSupabase(falso.client, 'user-1')
    const archivo = new Blob(['%PDF-1.4'], { type: 'application/pdf' })
    await repositorio.adjuntarArchivoDocumento(
      'doc-id',
      'Demanda por despido improcedente.pdf',
      archivo,
      'application/pdf',
    )
    assert.equal(falso.llamadas.bucket, 'documentos')
    assert.equal(falso.llamadas.tabla, 'documentos')
    assert.equal(falso.llamadas.uploads.length, 1)
    const subida = falso.llamadas.uploads[0]
    assert.match(subida.ruta, /^user-1\/doc-id\/.+Demanda_por_despido_improcedente\.pdf$/)
    assert.equal(subida.opciones.upsert, false)
    assert.equal(subida.opciones.contentType, 'application/pdf')
    const payload = falso.llamadas.updates[0]
    assert.deepEqual(Object.keys(payload).sort(), [
      'archivo_disponible',
      'mime_type',
      'storage_path',
      'tamano_bytes',
    ])
    assert.equal(payload.archivo_disponible, true)
    assert.equal(payload.storage_path, subida.ruta)
    assert.equal(payload.tamano_bytes, archivo.size)
    assert.equal(payload.mime_type, 'application/pdf')
    assert.deepEqual(falso.llamadas.eq, [
      ['id', 'doc-id'],
      ['archivo_disponible', false],
    ])
    assert.deepEqual(falso.llamadas.is, [['storage_path', null]])
    assert.equal(falso.llamadas.removes.length, 0)
  })

  await prueba('repositorio: limpia el objeto subido si falla la actualización', async () => {
    const falso = clienteSupabaseFalso({
      error: { message: 'No se pudo asociar el archivo al documento.' },
      row: null,
    })
    const repositorio = new repositorioModulo.RepositorioSupabase(falso.client, 'user-1')
    const archivo = new Blob(['%PDF-1.4'], { type: 'application/pdf' })
    await assert.rejects(
      () =>
        repositorio.adjuntarArchivoDocumento(
          'doc-id',
          'Demanda.pdf',
          archivo,
          'application/pdf',
        ),
      /No se pudo asociar/,
    )
    assert.equal(falso.llamadas.uploads.length, 1)
    assert.equal(falso.llamadas.removes.length, 1)
    assert.deepEqual(falso.llamadas.removes[0], [falso.llamadas.uploads[0].ruta])
  })

  async function analizarCon(opciones) {
    const { manejador, llamadas } = crearManejadorIA(opciones)
    const respuesta = await manejador(peticionAnalisis())
    return { status: respuesta.status, cuerpo: await respuesta.json(), llamadas }
  }

  const validacion = await servidor.ssrLoadModule('/src/utils/perfil.ts')
  const perfilNube = await servidor.ssrLoadModule('/src/services/nube/perfil.ts')
  const { useSessionStore } = await servidor.ssrLoadModule('/src/stores/session.ts')

  const DESPACHO_PRUEBA = {
    nombre: 'Despacho Ficticio',
    nif: '',
    direccion: '',
    ciudad: '',
    telefono: '',
    email: '',
    web: '',
  }

  await prueba('perfil: valida nombre visible y datos del despacho', () => {
    assert.deepEqual(validacion.validarNombreVisible('  Ana   Prueba '), { valor: 'Ana Prueba', error: '' })
    for (const malo of ['', ' ', 'A', 'x'.repeat(81)]) {
      assert.ok(validacion.validarNombreVisible(malo).error, malo)
    }
    assert.deepEqual(validacion.validarDespacho(DESPACHO_PRUEBA).errores, {})
    const completo = validacion.validarDespacho({
      ...DESPACHO_PRUEBA,
      nif: ' b-00000000 ',
      telefono: '+34 910 000 000',
      email: 'contacto@example.com',
      web: 'www.example.com',
    })
    assert.deepEqual(completo.errores, {})
    assert.equal(completo.valores.nif, 'B-00000000')
    const malo = validacion.validarDespacho({
      nombre: ' ',
      nif: '12',
      direccion: 'x'.repeat(201),
      ciudad: 'x'.repeat(121),
      telefono: '------',
      email: 'sin-arroba',
      web: 'javascript:alert(1)',
    })
    assert.deepEqual(Object.keys(malo.errores).sort(), Object.keys(DESPACHO_PRUEBA).sort())
  })

  await prueba('perfil: consultas filtradas por propietario y nombre sin tocar el correo', async () => {
    const registro = []
    const cliente = {
      from(tabla) {
        const cadena = {
          select: () => cadena,
          eq: (...args) => (registro.push([tabla, 'eq', ...args]), cadena),
          upsert: (fila, opciones) => (registro.push([tabla, 'upsert', fila, opciones]), cadena),
          maybeSingle: async () => ({ data: null, error: null }),
          single: async () => ({ data: DESPACHO_PRUEBA, error: null }),
        }
        return cadena
      },
      auth: {
        updateUser: async (cambios) => (registro.push(['auth', cambios]), { data: { user: {} }, error: null }),
      },
    }
    assert.equal(await perfilNube.cargarDespacho(cliente, 'u1'), null)
    await perfilNube.guardarDespacho(cliente, 'u1', DESPACHO_PRUEBA)
    await perfilNube.guardarNombreVisible(cliente, 'Ana Prueba')
    assert.deepEqual(registro, [
      ['despachos', 'eq', 'owner_id', 'u1'],
      ['despachos', 'upsert', { owner_id: 'u1', ...DESPACHO_PRUEBA }, { onConflict: 'owner_id' }],
      ['auth', { data: { full_name: 'Ana Prueba' } }],
    ])
    assert.match(perfilNube.mensajeErrorPerfil({ code: 'PGRST205' }, 'cargar'), /migración/)
    assert.match(perfilNube.mensajeErrorPerfil(new TypeError('Failed to fetch'), 'guardar'), /conectar/)
    assert.doesNotMatch(perfilNube.mensajeErrorPerfil({ message: 'DETALLE-INTERNO' }, 'guardar'), /DETALLE/)
  })

  await prueba('perfil: en modo local persiste tras recargar y se puede restablecer', async () => {
    localStorage.clear()
    setActivePinia(createPinia())
    let session = useSessionStore()
    const correo = session.usuario.email
    assert.equal((await session.guardarNombreVisible('Ana Prueba')).ok, true)
    assert.equal((await session.guardarDespacho(DESPACHO_PRUEBA)).ok, true)
    setActivePinia(createPinia())
    session = useSessionStore()
    assert.equal(session.usuario.nombre, 'Ana Prueba')
    assert.equal(session.usuario.iniciales, 'AP')
    assert.equal(session.usuario.email, correo)
    assert.equal(session.equipo[0].nombre, 'Ana Prueba')
    assert.equal(session.despacho.nombre, 'Despacho Ficticio')
    session.restablecerPerfilLocal()
    assert.equal(session.usuario.nombre, 'Elena Vargas')
    assert.equal(session.despacho.nombre, 'Vargas & Asociados')
    localStorage.setItem('gestia-juridica:perfil:v1', 'no es json')
    setActivePinia(createPinia())
    assert.equal(useSessionStore().usuario.nombre, 'Elena Vargas')
    localStorage.clear()
  })

  await prueba('SSR: configuración muestra campos editables', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    for (const [archivo, textos] of [
      ['FormularioDespacho', ['despacho-nombre', 'despacho-web', 'Guardar datos del despacho']],
      ['FormularioPerfil', ['perfil-nombre', 'Guardar nombre', 'No cambia tu correo']],
    ]) {
      const componente = (
        await servidor.ssrLoadModule(`/src/components/configuracion/${archivo}.vue`)
      ).default
      const app = createSSRApp(componente)
      app.use(pinia)
      const html = await renderToString(app, {})
      for (const texto of textos) assert.match(html, new RegExp(texto))
      assert.doesNotMatch(html, /<input[^>]*\sdisabled/)
    }
  })

  await prueba('IA: rechaza usuario no autenticado', async () => {
    const { manejador, llamadas } = crearManejadorIA()
    for (const token of ['', 'token-no-valido']) {
      const respuesta = await manejador(peticionAnalisis({ token }))
      assert.equal(respuesta.status, 401)
      assert.equal((await respuesta.json()).error.codigo, 'NO_AUTENTICADO')
    }
    assert.equal(llamadas.cargarContexto, 0)
    assert.equal(llamadas.llamarModelo, 0)
  })

  await prueba('IA: expediente inaccesible o insuficiente no llega al proveedor', async () => {
    const inaccesible = await analizarCon({
      cargarContexto: async () => ({ ok: false, motivo: 'no_encontrado' }),
    })
    assert.equal(inaccesible.status, 404)
    const pobre = await analizarCon({
      contexto: contextoExpedientePrueba({ cliente: null, juzgado: '' }),
    })
    assert.equal(pobre.status, 422)
    assert.match(pobre.cuerpo.error.mensaje, /juzgado/i)
    assert.equal(inaccesible.llamadas.llamarModelo + pobre.llamadas.llamarModelo, 0)
  })

  await prueba('IA: valida la solicitud del navegador', async () => {
    const { manejador, llamadas } = crearManejadorIA()
    for (const [cuerpo, estado] of [
      [{ expedienteId: EXPEDIENTE_IA_ID, titulo: 'Inyectado' }, 400],
      [{ expedienteId: 'no-es-un-uuid' }, 400],
      [{ expedienteId: EXPEDIENTE_IA_ID, relleno: 'x'.repeat(5000) }, 413],
    ]) {
      const respuesta = await manejador(peticionAnalisis({ cuerpo: JSON.stringify(cuerpo) }))
      assert.equal(respuesta.status, estado)
    }
    assert.equal(llamadas.llamarModelo, 0)
  })

  await prueba('IA: mantiene el contrato de la interfaz y no envía datos sensibles', async () => {
    const contexto = contextoExpedientePrueba()
    const antes = JSON.stringify(contexto)
    const { status, cuerpo, llamadas } = await analizarCon({ contexto })
    assert.equal(status, 200)
    assert.deepEqual(Object.keys(cuerpo).sort(), [
      'actuacionesRealizadas', 'advertencias', 'aviso', 'fechasImportantes', 'generadoEn',
      'informacionFaltante', 'modelo', 'partes', 'proximasActuacionesSugeridas', 'resumen',
    ])
    assert.equal(cuerpo.modelo, 'openai/gpt-oss-20b')
    assert.equal(cuerpo.partes[0].nombre, 'María Teresa Ruiz')
    assert.deepEqual(cuerpo.fechasImportantes.map((f) => f.fecha), ['2026-01-15', '2026-01-16', '2026-04-20'])
    assert.equal(cuerpo.proximasActuacionesSugeridas.length, 1)
    assert.equal(cuerpo.proximasActuacionesSugeridas[0].prioridad, 'media')
    assert.deepEqual(cuerpo.advertencias, [])
    assert.match(cuerpo.aviso, /revisión profesional/i)
    assert.doesNotMatch(llamadas.solicitud.datos, /48291736K|maria@example\.com|612345678/)
    assert.equal(JSON.stringify(contexto), antes)
  })

  await prueba('IA: una comprobación ya generada como anomalía no se repite en sugerencias', async () => {
    const { cuerpo } = await analizarCon({ contexto: contextoAnomalo() })
    assert.equal(cuerpo.proximasActuacionesSugeridas.length, 1)
    assert.match(cuerpo.proximasActuacionesSugeridas[0].sugerencia, /Plazo pendiente/)
    assert.doesNotMatch(JSON.stringify(cuerpo.proximasActuacionesSugeridas), /Reunión de seguimiento|Vista señalada/)
  })

  await prueba('IA: cada anomalía aparece solo en las advertencias', async () => {
    const { status, cuerpo } = await analizarCon({
      contexto: contextoAnomalo(),
      llamarModelo: async () => ({
        ok: true,
        texto: salidaModelo({
          datosUtiles: [
            'Anomalía a verificar: reunión anterior a la apertura.',
            'Las fechas 2026-11-12 y 2026-11-20 de la vista.',
            'No consta la parte contraria.',
          ],
        }),
      }),
    })
    assert.equal(status, 200)
    assert.equal(cuerpo.advertencias.length, 2)
    assert.match(cuerpo.advertencias[0], /2025-12-10.*anterior a la apertura/)
    assert.match(cuerpo.advertencias[1], /2026-11-12.*2026-11-20/)
    assert.deepEqual(cuerpo.informacionFaltante, ['Podría ser útil: la parte contraria.'])
  })

  await prueba('IA: rechaza respuestas inválidas y fechas inventadas', async () => {
    const malas = [
      'esto no es json',
      '[]',
      JSON.stringify({ resumen: 'Falta un campo.' }),
      salidaModelo({ extra: 1 }),
      salidaModelo({ resumen: '' }),
      salidaModelo({ resumen: 'x'.repeat(1600) }),
      salidaModelo({ datosUtiles: [3] }),
      salidaModelo({ datosUtiles: Array(9).fill('dato') }),
      salidaModelo({ resumen: 'La vista será el 2026-12-31.' }),
      salidaModelo({ resumen: 'La vista será el 2026\u201112\u201131.' }),
    ]
    for (const texto of malas) {
      const { status, cuerpo } = await analizarCon({ llamarModelo: async () => ({ ok: true, texto }) })
      assert.equal(status, 502, texto.slice(0, 80))
      assert.equal(cuerpo.error.codigo, 'RESPUESTA_INVALIDA')
    }
    const guiones = await analizarCon({
      llamarModelo: async () => ({
        ok: true,
        texto: salidaModelo({ resumen: 'Apertura el 2026\u201101\u201115.' }),
      }),
    })
    assert.equal(guiones.cuerpo.resumen, 'Apertura el 2026-01-15.')
  })

  await prueba('IA: limita el tamaño de los datos enviados', async () => {
    const grande = contextoExpedientePrueba()
    grande.actuaciones[0].descripcion = 'x'.repeat(analisisGroq.MAX_BYTES_DATOS_IA)
    const { status, cuerpo, llamadas } = await analizarCon({ contexto: grande })
    assert.equal(status, 413)
    assert.equal(cuerpo.error.codigo, 'CONTEXTO_DEMASIADO_GRANDE')
    assert.equal(llamadas.llamarModelo, 0)
  })

  await prueba('IA: errores del proveedor con respuesta controlada', async () => {
    for (const [motivo, estado, codigo] of [
      ['cuota', 429, 'CUOTA_AGOTADA'],
      ['no_configurada', 503, 'IA_NO_CONFIGURADA'],
      ['autenticacion', 503, 'PROVEEDOR_NO_DISPONIBLE'],
      ['modelo', 503, 'MODELO_NO_DISPONIBLE'],
      ['demasiado_grande', 413, 'CONTEXTO_DEMASIADO_GRANDE'],
      ['tiempo_agotado', 504, 'TIEMPO_AGOTADO'],
      ['proveedor', 502, 'PROVEEDOR_NO_DISPONIBLE'],
      ['respuesta_invalida', 502, 'RESPUESTA_INVALIDA'],
    ]) {
      const r = await analizarCon({ llamarModelo: async () => ({ ok: false, motivo }) })
      assert.equal(r.status, estado)
      assert.equal(r.cuerpo.error.codigo, codigo)
    }
  })

  async function conGroq(fetchFalso, opciones = {}) {
    const registros = []
    const original = console.info
    console.info = (linea) => registros.push(linea)
    try {
      const { solicitud } = analisisGroq.construirSolicitudIA(contextoExpedientePrueba(), new Date())
      const resultado = await groqModulo.llamarGroq(solicitud, {
        apiKey: 'CLAVE-SECRETA',
        fetch: fetchFalso,
        ...opciones,
      })
      return { resultado, registro: registros.join('\n'), lineas: registros.length }
    } finally {
      console.info = original
    }
  }
  const completa = (cambios = {}) =>
    new Response(
      JSON.stringify({
        id: 'chatcmpl-ficticio',
        choices: [{ finish_reason: 'stop', message: { content: salidaModelo() }, ...cambios }],
        usage: { prompt_tokens: 900, completion_tokens: 120 },
      }),
    )

  await prueba('Groq: petición con la configuración validada y esquema estricto', async () => {
    let peticion
    const { resultado, registro } = await conGroq(async (url, opciones) => {
      peticion = { url, opciones }
      return completa()
    })
    assert.equal(resultado.ok, true)
    assert.equal(peticion.url, 'https://api.groq.com/openai/v1/chat/completions')
    assert.equal(peticion.opciones.headers.Authorization, 'Bearer CLAVE-SECRETA')
    assert.equal(peticion.opciones.redirect, 'error')
    const cuerpo = JSON.parse(peticion.opciones.body)
    assert.equal(cuerpo.model, 'openai/gpt-oss-20b')
    assert.equal(cuerpo.reasoning_effort, 'low')
    assert.equal(cuerpo.max_completion_tokens, 1024)
    assert.equal(cuerpo.response_format.json_schema.strict, true)
    assert.equal(cuerpo.tools, undefined)
    assert.doesNotMatch(registro, /CLAVE-SECRETA|María|despido/)
  })

  await prueba('Groq: errores HTTP, un solo intento y sin registrar contenido', async () => {
    for (const [estado, motivo, cuerpo] of [
      [400, 'proveedor'],
      [400, 'respuesta_invalida', 'json_validate_failed'],
      [401, 'autenticacion'],
      [403, 'autenticacion'],
      [404, 'modelo'],
      [408, 'tiempo_agotado'],
      [413, 'demasiado_grande'],
      [429, 'cuota'],
      [498, 'cuota'],
      [500, 'proveedor'],
      [503, 'proveedor'],
    ]) {
      let llamadas = 0
      const r = await conGroq(async () => {
        llamadas += 1
        return new Response(cuerpo ?? 'DATO-PRIVADO CLAVE-SECRETA', { status: estado })
      })
      assert.deepEqual(r.resultado, { ok: false, motivo }, String(estado))
      assert.equal(llamadas, 1)
      assert.equal(r.lineas, 1)
      assert.doesNotMatch(r.registro, /DATO-PRIVADO|CLAVE-SECRETA/)
    }
    const sinClave = await conGroq(async () => assert.fail('no debe llamar'), { apiKey: '' })
    assert.deepEqual(sinClave.resultado, { ok: false, motivo: 'no_configurada' })
    const red = await conGroq(async () => {
      throw new TypeError('fetch failed')
    })
    assert.deepEqual(red.resultado, { ok: false, motivo: 'red' })
  })

  await prueba('Groq: respuestas cortadas, vacías o ilegibles', async () => {
    for (const respuesta of [
      completa({ finish_reason: 'length' }),
      completa({ message: {} }),
      new Response('no es json'),
    ]) {
      const { resultado } = await conGroq(async () => respuesta)
      assert.deepEqual(resultado, { ok: false, motivo: 'respuesta_invalida' })
    }
  })

  await prueba('Groq: corta al vencer el plazo, antes y durante la lectura', async () => {
    const esperarAborto = (signal) =>
      new Promise((_, rechazar) => {
        const vivo = setTimeout(() => rechazar(new Error('sin aborto')), 2000)
        signal.addEventListener('abort', () => {
          clearTimeout(vivo)
          rechazar(signal.reason)
        })
      })
    for (const falso of [
      (_url, { signal }) => esperarAborto(signal),
      async (_url, { signal }) => ({ ok: true, status: 200, json: () => esperarAborto(signal) }),
    ]) {
      const { resultado } = await conGroq(falso, { plazoMs: 20 })
      assert.deepEqual(resultado, { ok: false, motivo: 'tiempo_agotado' })
    }
  })

  await prueba('IA: la función solo lee datos, sin escribir en Supabase', async () => {
    const { readFile } = await import('node:fs/promises')
    for (const archivo of ['index.ts', 'handler.ts', 'groq.ts']) {
      const codigo = await readFile(`supabase/functions/analizar-expediente/${archivo}`, 'utf8')
      assert.doesNotMatch(codigo, /\.(insert|update|upsert|delete|rpc)\s*\(|\.storage\b|service_role/i)
    }
  })

  await prueba('SSR: panel de análisis IA renderiza sin navegador', async () => {
    const AnalisisIA = (
      await servidor.ssrLoadModule('/src/components/ia/AnalisisExpedienteIA.vue')
    ).default
    for (const [disponible, texto] of [
      [true, 'Analizar expediente con IA'],
      [false, 'solo está disponible al iniciar sesión con Supabase'],
    ]) {
      const app = createSSRApp(AnalisisIA, {
        expedienteId: EXPEDIENTE_IA_ID,
        disponible,
      })
      const html = await renderToString(app, {})
      assert.match(html, new RegExp(texto))
    }
  })

  await prueba('SSR: formularios de cliente y documento renderizan sin navegador', async () => {
    const FormularioCliente = (
      await servidor.ssrLoadModule('/src/components/forms/FormularioCliente.vue')
    ).default
    const FormularioDocumento = (
      await servidor.ssrLoadModule('/src/components/forms/FormularioDocumento.vue')
    ).default
    for (const [componente, texto] of [
      [FormularioCliente, 'Nuevo cliente'],
      [FormularioDocumento, 'Subir documento'],
    ]) {
      const app = createSSRApp(componente)
      app.use(createPinia())
      const contexto = {}
      const html = await renderToString(app, contexto)
      const teleports = Object.values(contexto.teleports ?? {}).join(' ')
      assert.match(`${html} ${teleports}`, new RegExp(texto))
    }
  })

  console.log(`\n${superadas} pruebas locales superadas.`)
} finally {
  await servidor.close()
}
