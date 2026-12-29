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
  const geminiModulo = await servidor.ssrLoadModule(
    '/supabase/functions/analizar-expediente/gemini.ts',
  )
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

  function respuestaGeminiValida(cambios = {}) {
    const salida = {
      resumen:
        'La clienta mantiene un procedimiento por despido. Consta una reunión inicial y una vista oral señalada.',
      fechasImportantes: [
        {
          fecha: '2026-01-15',
          descripcion: 'Apertura del expediente',
          origen: 'Fecha de apertura del expediente',
        },
        {
          fecha: '2026-04-20',
          descripcion: 'Vista oral',
          origen: 'Actuación: Vista oral',
        },
      ],
      proximasActuacionesSugeridas: [
        {
          sugerencia: 'Preparar la prueba documental para la vista',
          motivo: 'La vista oral consta señalada y hay documentación pendiente de revisar.',
          prioridad: 'alta',
        },
      ],
      informacionFaltante: ['No consta la parte contraria ni sus datos de contacto.'],
      ...cambios,
    }
    return {
      candidates: [
        {
          finishReason: 'STOP',
          content: { parts: [{ text: JSON.stringify(salida) }] },
        },
      ],
    }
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
      llamarGemini: 0,
      solicitudGemini: null,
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
      llamarGemini: async (solicitud) => {
        llamadas.llamarGemini += 1
        llamadas.solicitudGemini = solicitud
        if (opciones.llamarGemini) return opciones.llamarGemini(solicitud)
        return { ok: true, cuerpo: respuestaGeminiValida() }
      },
      modelo: 'gemini-3.8-flash',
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

  await prueba('IA: rechaza usuario no autenticado', async () => {
    const { manejador, llamadas } = crearManejadorIA()
    for (const token of ['', 'token-no-valido']) {
      const respuesta = await manejador(peticionAnalisis({ token }))
      assert.equal(respuesta.status, 401)
      const cuerpo = await respuesta.json()
      assert.equal(cuerpo.error.codigo, 'NO_AUTENTICADO')
    }
    assert.equal(llamadas.cargarContexto, 0)
    assert.equal(llamadas.llamarGemini, 0)
  })

  await prueba('IA: expediente inexistente o no accesible', async () => {
    const { manejador, llamadas } = crearManejadorIA({
      cargarContexto: async () => ({ ok: false, motivo: 'no_encontrado' }),
    })
    const respuesta = await manejador(peticionAnalisis())
    assert.equal(respuesta.status, 404)
    const cuerpo = await respuesta.json()
    assert.equal(cuerpo.error.codigo, 'EXPEDIENTE_NO_ENCONTRADO')
    assert.match(cuerpo.error.mensaje, /no existe o no tienes acceso/i)
    assert.equal(llamadas.llamarGemini, 0)
  })

  await prueba('IA: expediente sin información suficiente', async () => {
    const { manejador, llamadas } = crearManejadorIA({
      contexto: contextoExpedientePrueba({ cliente: null, juzgado: '' }),
    })
    const respuesta = await manejador(peticionAnalisis())
    assert.equal(respuesta.status, 422)
    const cuerpo = await respuesta.json()
    assert.equal(cuerpo.error.codigo, 'INFORMACION_INSUFICIENTE')
    assert.match(cuerpo.error.mensaje, /juzgado/i)
    assert.match(cuerpo.error.mensaje, /cliente/i)
    assert.equal(llamadas.llamarGemini, 0)
  })

  await prueba('IA: valida la solicitud y no confía en datos enviados por el navegador', async () => {
    const { manejador, llamadas } = crearManejadorIA()
    const conCampoExtra = await manejador(
      peticionAnalisis({
        cuerpo: JSON.stringify({ expedienteId: EXPEDIENTE_IA_ID, titulo: 'Título inyectado' }),
      }),
    )
    assert.equal(conCampoExtra.status, 400)
    assert.equal((await conCampoExtra.json()).error.codigo, 'SOLICITUD_INVALIDA')

    const idInvalido = await manejador(
      peticionAnalisis({ cuerpo: JSON.stringify({ expedienteId: 'no-es-un-uuid' }) }),
    )
    assert.equal(idInvalido.status, 400)

    const demasiadoGrande = await manejador(
      peticionAnalisis({
        cuerpo: JSON.stringify({ expedienteId: EXPEDIENTE_IA_ID, relleno: 'x'.repeat(5000) }),
      }),
    )
    assert.equal(demasiadoGrande.status, 413)
    assert.equal((await demasiadoGrande.json()).error.codigo, 'SOLICITUD_DEMASIADO_GRANDE')
    assert.equal(llamadas.cargarContexto, 0)
    assert.equal(llamadas.llamarGemini, 0)
  })

  await prueba('IA: respuesta válida, secciones completas y sin modificar datos', async () => {
    const { manejador, llamadas, contexto } = crearManejadorIA()
    const antes = JSON.stringify(contexto)
    const respuesta = await manejador(peticionAnalisis())
    assert.equal(respuesta.status, 200)
    const cuerpo = await respuesta.json()

    assert.equal(cuerpo.modelo, 'gemini-3.8-flash')
    assert.equal(cuerpo.generadoEn, '2026-12-29T10:00:00.000Z')
    assert.match(cuerpo.resumen, /procedimiento por despido/i)
    assert.equal(cuerpo.partes.length, 1)
    assert.equal(cuerpo.partes[0].nombre, 'María Teresa Ruiz')
    assert.equal(cuerpo.partes[0].rol, 'Cliente')
    assert.equal(
      cuerpo.partes[0].datosRelevantes.some(
        (dato) => dato.etiqueta === 'NIF / CIF' && dato.valor === '48291736K',
      ),
      true,
    )
    assert.deepEqual(
      cuerpo.fechasImportantes.map((item) => item.fecha),
      ['2026-01-15', '2026-04-20'],
    )
    assert.deepEqual(
      cuerpo.actuacionesRealizadas.map((item) => item.titulo),
      ['Reunión inicial con la clienta', 'Vista oral'],
    )
    assert.equal(cuerpo.proximasActuacionesSugeridas.length, 1)
    assert.equal(cuerpo.proximasActuacionesSugeridas[0].prioridad, 'alta')
    assert.deepEqual(cuerpo.informacionFaltante, [
      'No consta la parte contraria ni sus datos de contacto.',
    ])
    assert.deepEqual(cuerpo.advertencias, [])
    assert.match(cuerpo.aviso, /revisión profesional/i)
    assert.match(cuerpo.aviso, /No se leen archivos adjuntos/i)

    assert.equal(llamadas.llamarGemini, 1)
    const solicitud = llamadas.solicitudGemini
    assert.equal(solicitud.modelo, 'gemini-3.8-flash')
    assert.equal(solicitud.cuerpo.generationConfig.responseMimeType, 'application/json')
    const textoEnviado = solicitud.cuerpo.contents[0].parts[0].text
    const contextoEnviado = JSON.parse(textoEnviado)
    assert.equal(contextoEnviado.expediente.referencia, 'EXP-2026-0148')
    assert.equal(contextoEnviado.cliente.nombre, 'María Teresa Ruiz')
    assert.equal(contextoEnviado.actuaciones.length, 2)
    assert.deepEqual(Object.keys(contextoEnviado.cliente).sort(), [
      'ciudad',
      'estado',
      'fechaAlta',
      'nombre',
      'tipo',
    ])
    assert.equal(textoEnviado.includes('48291736K'), false)
    assert.equal(textoEnviado.includes('maria@example.com'), false)
    assert.equal(textoEnviado.includes('storage_path'), false)
    assert.equal(JSON.stringify(contexto), antes)
  })

  await prueba('IA: controla errores del proveedor y cuota agotada', async () => {
    const casos = [
      ['cuota', 429, 'CUOTA_AGOTADA'],
      ['no_configurada', 503, 'IA_NO_CONFIGURADA'],
      ['autenticacion', 503, 'PROVEEDOR_NO_DISPONIBLE'],
      ['modelo', 503, 'MODELO_NO_DISPONIBLE'],
      ['tiempo_agotado', 504, 'TIEMPO_AGOTADO'],
      ['proveedor', 502, 'PROVEEDOR_NO_DISPONIBLE'],
    ]
    for (const [motivo, estado, codigo] of casos) {
      const { manejador } = crearManejadorIA({
        llamarGemini: async () => ({ ok: false, motivo }),
      })
      const respuesta = await manejador(peticionAnalisis())
      assert.equal(respuesta.status, estado)
      const cuerpo = await respuesta.json()
      assert.equal(cuerpo.error.codigo, codigo)
      assert.equal(typeof cuerpo.error.mensaje, 'string')
      assert.ok(cuerpo.error.mensaje.length > 10)
      assert.equal(/sk-|AIza|GEMINI_API_KEY=/i.test(cuerpo.error.mensaje), false)
    }
  })

  await prueba('IA: respuesta malformada o con fechas inventadas', async () => {
    const casos = [
      {
        candidates: [{ content: { parts: [{ text: 'esto no es json' }] } }],
      },
      {
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    resumen: 'Resumen',
                    fechasImportantes: 'no-es-una-lista',
                    proximasActuacionesSugeridas: [],
                    informacionFaltante: [],
                  }),
                },
              ],
            },
          },
        ],
      },
      respuestaGeminiValida({ resumen: 'La vista será el 2026-12-31.' }),
    ]
    for (const cuerpoGemini of casos) {
      const { manejador } = crearManejadorIA({
        llamarGemini: async () => ({ ok: true, cuerpo: cuerpoGemini }),
      })
      const respuesta = await manejador(peticionAnalisis())
      assert.equal(respuesta.status, 502)
      const cuerpo = await respuesta.json()
      assert.equal(cuerpo.error.codigo, 'RESPUESTA_INVALIDA')
    }
  })

  await prueba('IA: descarta fechas inventadas y lo advierte', async () => {
    const { manejador } = crearManejadorIA({
      llamarGemini: async () => ({
        ok: true,
        cuerpo: respuestaGeminiValida({
          fechasImportantes: [
            {
              fecha: '2026-01-15',
              descripcion: 'Apertura del expediente',
              origen: 'Fecha de apertura del expediente',
            },
            {
              fecha: '2026-12-31',
              descripcion: 'Fecha inventada',
              origen: 'Inventada',
            },
          ],
        }),
      }),
    })
    const respuesta = await manejador(peticionAnalisis())
    assert.equal(respuesta.status, 200)
    const cuerpo = await respuesta.json()
    assert.deepEqual(
      cuerpo.fechasImportantes.map((item) => item.fecha),
      ['2026-01-15'],
    )
    assert.equal(cuerpo.advertencias.length, 1)
    assert.match(cuerpo.advertencias[0], /descartado/i)
  })

  await prueba('IA: sin actuaciones devuelve análisis e indica la carencia', async () => {
    const { manejador } = crearManejadorIA({
      contexto: contextoExpedientePrueba({ actuaciones: [] }),
      llamarGemini: async () => ({
        ok: true,
        cuerpo: respuestaGeminiValida({
          fechasImportantes: [
            {
              fecha: '2026-01-15',
              descripcion: 'Apertura del expediente',
              origen: 'Fecha de apertura del expediente',
            },
          ],
          informacionFaltante: [],
        }),
      }),
    })
    const respuesta = await manejador(peticionAnalisis())
    assert.equal(respuesta.status, 200)
    const cuerpo = await respuesta.json()
    assert.equal(cuerpo.actuacionesRealizadas.length, 0)
    assert.ok(
      cuerpo.informacionFaltante.includes(
        'No constan actuaciones registradas en el expediente.',
      ),
    )
  })

  await prueba('IA: expone su modelo y la lógica de fechas permitidas', () => {
    const fechas = analisisEdge.recolectarFechasPermitidas(contextoExpedientePrueba())
    assert.equal(fechas.has('2026-01-15'), true)
    assert.equal(fechas.has('2026-12-31'), false)
    const solicitud = analisisEdge.construirSolicitudGemini(
      contextoExpedientePrueba(),
      'gemini-3.8-flash',
    )
    assert.equal(solicitud.ok, true)
    assert.equal(solicitud.solicitud.modelo, 'gemini-3.8-flash')
  })

  // Ejecuta llamarGemini con fetch y reloj simulados. Cada paso describe un intento.
  async function simularGemini(pasos, opciones = {}) {
    let reloj = 0
    const tareas = new Set()
    const avanzar = (ms) => {
      reloj += ms
      for (const tarea of tareas) {
        if (tarea.en <= reloj) {
          tareas.delete(tarea)
          tarea.ejecutar()
        }
      }
    }
    const esperas = []
    const registros = []
    let llamadas = 0
    const infoOriginal = console.info
    console.info = (linea) => registros.push(JSON.parse(linea))
    try {
      const resultado = await geminiModulo.llamarGemini(
        { modelo: 'gemini-3.8-flash', cuerpo: { privado: 'DATO-PRIVADO-EXPEDIENTE' } },
        {
          apiKey: opciones.apiKey ?? 'CLAVE-SECRETA',
          origenModelo: 'valor_por_defecto',
          ahora: () => reloj,
          fechaActual: () => Date.parse('2026-12-29T10:00:00.000Z') + reloj,
          programar: (ejecutar, ms) => {
            const tarea = { en: reloj + ms, ejecutar }
            tareas.add(tarea)
            return () => tareas.delete(tarea)
          },
          esperar: async (ms) => {
            esperas.push(ms)
            avanzar(ms + (opciones.retrasoEspera ?? 0))
          },
          aleatorio: () => opciones.aleatorio ?? 0,
          fetch: async (_url, { signal }) => {
            const paso = pasos[llamadas]
            llamadas += 1
            assert.ok(paso, 'intento no esperado')
            avanzar(paso.ms ?? 100)
            if (signal.aborted) throw new DOMException('abortado', 'AbortError')
            if (paso.red) throw new TypeError('fetch failed DATO-PRIVADO-EXPEDIENTE')
            const estado = paso.estado ?? 200
            const cuerpo =
              paso.cuerpo ??
              (estado === 200
                ? JSON.stringify({ candidates: [] })
                : JSON.stringify({ error: { message: 'DATO-PRIVADO-EXPEDIENTE' } }))
            return new Response(cuerpo, { status: estado, headers: paso.cabeceras })
          },
        },
      )
      assert.equal(tareas.size, 0, 'el temporizador debe cancelarse')
      return { resultado, llamadas, esperas, registros, duracion: reloj }
    } finally {
      console.info = infoOriginal
    }
  }

  await prueba('Gemini: reintenta 500, 502, 503 y 504 hasta obtener respuesta', async () => {
    for (const estado of [500, 502, 503, 504]) {
      const r = await simularGemini([{ estado }, { estado: 200 }])
      assert.equal(r.resultado.ok, true)
      assert.equal(r.llamadas, 2)
      assert.deepEqual(r.esperas, [1000])
    }
  })

  await prueba('Gemini: máximo dos reintentos con espera progresiva y variación', async () => {
    const pasos = [{ estado: 503 }, { estado: 503 }, { estado: 503 }]
    const r = await simularGemini(pasos)
    assert.deepEqual(r.resultado, { ok: false, motivo: 'proveedor' })
    assert.equal(r.llamadas, 3)
    assert.deepEqual(r.esperas, [1000, 2000])
    assert.deepEqual(
      r.registros.map((item) => [item.intento, item.reintentoEnMs]),
      [
        [1, 1000],
        [2, 2000],
        [3, null],
      ],
    )
    const conVariacion = await simularGemini(pasos, { aleatorio: 0.5 })
    assert.deepEqual(conVariacion.esperas, [1250, 2250])
  })

  await prueba('Gemini: no reintenta otros errores ni sin clave', async () => {
    const casos = [
      [{ estado: 400 }, 'proveedor'],
      [{ estado: 400, cuerpo: 'API_KEY_INVALID' }, 'autenticacion'],
      [{ estado: 401 }, 'autenticacion'],
      [{ estado: 403 }, 'autenticacion'],
      [{ estado: 404 }, 'modelo'],
      [{ estado: 408 }, 'tiempo_agotado'],
      [{ estado: 429, cabeceras: { 'Retry-After': '1' } }, 'cuota'],
      [{ estado: 501 }, 'proveedor'],
      [{ cuerpo: 'no es json' }, 'respuesta_invalida'],
      [{ red: true }, 'red'],
    ]
    for (const [paso, motivo] of casos) {
      const r = await simularGemini([paso])
      assert.deepEqual(r.resultado, { ok: false, motivo })
      assert.equal(r.llamadas, 1)
    }
    const sinClave = await simularGemini([], { apiKey: '' })
    assert.deepEqual(sinClave.resultado, { ok: false, motivo: 'no_configurada' })
    assert.equal(sinClave.llamadas, 0)
  })

  await prueba('Gemini: respeta Retry-After en segundos y como fecha', async () => {
    const casos = [
      ['5', 5000],
      ['0', 1000],
      ['no válido', 1000],
      ['Tue, 29 Dec 2026 10:00:08 GMT', 7900],
    ]
    for (const [valor, espera] of casos) {
      const cabeceras = new Headers()
      cabeceras.set('Retry-After', valor === 'no válido' ? 'pronto' : valor)
      const r = await simularGemini([{ estado: 503, cabeceras }, { estado: 200 }])
      assert.deepEqual(r.esperas, [espera])
      assert.equal(r.resultado.ok, true)
    }
  })

  await prueba('Gemini: Retry-After nunca supera el plazo global', async () => {
    for (const valor of ['120', '50', 'Tue, 29 Dec 2026 11:00:00 GMT']) {
      const r = await simularGemini([{ estado: 503, cabeceras: { 'Retry-After': valor } }])
      assert.deepEqual(r.resultado, { ok: false, motivo: 'proveedor' })
      assert.equal(r.llamadas, 1)
      assert.deepEqual(r.esperas, [])
      assert.equal(r.duracion, 100)
    }
  })

  await prueba('Gemini: exige 10 segundos de margen para reintentar', async () => {
    const justo = await simularGemini([{ estado: 503, ms: 49_000 }, { estado: 200 }])
    assert.equal(justo.llamadas, 2)
    const sinMargen = await simularGemini([{ estado: 503, ms: 49_001 }])
    assert.equal(sinMargen.llamadas, 1)
    assert.deepEqual(sinMargen.resultado, { ok: false, motivo: 'proveedor' })
    const esperaAlargada = await simularGemini([{ estado: 503, ms: 48_000 }], {
      retrasoEspera: 5_000,
    })
    assert.equal(esperaAlargada.llamadas, 1)
    assert.deepEqual(esperaAlargada.resultado, { ok: false, motivo: 'proveedor' })
  })

  await prueba('Gemini: el plazo de 60 segundos es común a todos los intentos', async () => {
    const r = await simularGemini([
      { estado: 503, ms: 20_000 },
      { estado: 503, ms: 20_000 },
      { estado: 200, ms: 30_000 },
    ])
    assert.deepEqual(r.resultado, { ok: false, motivo: 'tiempo_agotado' })
    assert.equal(r.llamadas, 3)
    assert.equal(r.registros[2].abortadoPorTemporizador, true)
  })

  await prueba('Gemini: registra código e identificador, sin contenido privado', async () => {
    const r = await simularGemini([
      { estado: 503, cabeceras: { 'x-goog-request-id': 'req-123_abc' } },
      { estado: 503, cabeceras: { 'x-goog-request-id': 'texto con espacios' } },
      { red: true },
    ])
    assert.equal(r.registros[0].statusHttp, 503)
    assert.equal(r.registros[0].requestId, 'req-123_abc')
    assert.equal(r.registros[0].descripcion, 'Servicio del proveedor no disponible')
    assert.equal(r.registros[1].requestId, null)
    assert.equal(/DATO-PRIVADO|CLAVE-SECRETA|con espacios/.test(JSON.stringify(r.registros)), false)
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
