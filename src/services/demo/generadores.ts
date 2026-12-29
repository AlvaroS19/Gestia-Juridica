import type { Documento } from '../../types'
import { MIME_POR_FORMATO } from '../../utils/archivos'
import { crearZipStore } from '../../utils/zip'

export const AVISO_DOCUMENTO_FICTICIO =
  'DOCUMENTO FICTICIO DE DEMOSTRACIÓN — SIN VALIDEZ LEGAL'

export const IDS_DOCUMENTOS_DEMO: ReadonlySet<string> = new Set(
  Array.from({ length: 13 }, (_, indice) => `doc-${String(indice + 1).padStart(3, '0')}`),
)

interface SeccionDemo {
  titulo: string
  parrafos: string[]
}

interface ContenidoDemo {
  titulo: string
  objeto: string
  secciones: SeccionDemo[]
}

const CONTENIDOS_DEMO: Record<string, ContenidoDemo> = {
  'doc-001': {
    titulo: 'Demanda por despido improcedente',
    objeto: 'Escrito de demanda de ejemplo ante el Juzgado de lo Social',
    secciones: [
      {
        titulo: 'Hechos',
        parrafos: [
          'La parte actora ficticia prestaba servicios para una mercantil de demostración desde una fecha inventada, con una categoría profesional y un salario igualmente simulados.',
          'La empresa ficticia comunicó la extinción mediante una carta que no detallaba hechos concretos ni importaba una causa objetiva acreditada. Todos los importes y fechas de este documento son inventados.',
        ],
      },
      {
        titulo: 'Fundamentos de derecho',
        parrafos: [
          'Se invoca la legislación laboral de ejemplo aplicable a un despido sin causa justificada y la doctrina simulada sobre carga de la prueba de los hechos alegados por el empleador.',
          'La defensa ficticia solicita que se declaren improcedentes los efectos de la extinción y que se fijen las consecuencias indemnizatorias propias de un supuesto meramente académico.',
        ],
      },
      {
        titulo: 'Suplico',
        parrafos: [
          'Se solicita a un órgano judicial imaginario que dicte sentencia declarando la improcedencia del despido y condenando a la parte empleadora ficticia a las consecuencias legales simuladas.',
          'Este escrito no se presenta ante ningún juzgado ni produce efecto jurídico alguno. Su único fin es mostrar la apariencia de un documento de gestión en un entorno de demostración.',
        ],
      },
    ],
  },
  'doc-002': {
    titulo: 'Contrato de arrendamiento de local comercial',
    objeto: 'Borrador de contrato ficticio para un local de demostración',
    secciones: [
      {
        titulo: 'Partes y objeto',
        parrafos: [
          'La parte arrendadora y la parte arrendataria son entidades imaginarias creadas para esta demostración. El inmueble descrito corresponde a una dirección inventada y no existe.',
          'El contrato simula la cesión temporal de un local comercial dedicado a una actividad genérica de ejemplo, con una superficie y un uso meramente ilustrativos.',
        ],
      },
      {
        titulo: 'Duración y renta',
        parrafos: [
          'La duración pactada, la renta mensual, las actualizaciones y la fianza son cifras ficticias sin correspondencia con ningún inmueble ni operación real.',
          'Las cláusulas de revisión y los gastos repercutibles se han redactado únicamente como muestra de estructura contractual en un expediente de demostración.',
        ],
      },
      {
        titulo: 'Otras estipulaciones',
        parrafos: [
          'Se incluyen cláusulas simuladas sobre obras, cesión, resolución y jurisdicción con el único propósito de ilustrar el funcionamiento de la aplicación.',
          'Ninguna persona física o jurídica real interviene en este documento ni puede invocarlo como contrato vigente.',
        ],
      },
    ],
  },
  'doc-003': {
    titulo: 'Facturas de proveedor 2026',
    objeto: 'Hoja de cálculo ficticia con facturas de proveedores de ejemplo',
    secciones: [
      {
        titulo: 'Resumen del registro',
        parrafos: [
          'La tabla ficticia recoge proveedores, números de factura, fechas y bases imponibles inventadas para un supuesto ejercicio contable de demostración.',
          'Los importes no corresponden a operaciones reales ni a obligaciones tributarias existentes. Los números de factura son correlativos y simulados.',
        ],
      },
      {
        titulo: 'Conceptos incluidos',
        parrafos: [
          'Se simulan servicios de mantenimiento, suministros y asistencia técnica prestados por sociedades ficticias, con tipos impositivos y totales calculados solo como ejemplo.',
          'La hoja incluye controles visuales de suma y conciliación para mostrar el aspecto de un registro de proveedores en la interfaz.',
        ],
      },
    ],
  },
  'doc-004': {
    titulo: 'Convenio regulador (borrador)',
    objeto: 'Borrador ficticio de convenio regulador de demostración',
    secciones: [
      {
        titulo: 'Antecedentes',
        parrafos: [
          'Las partes intervinientes son personajes de ficción sin vínculo con personas reales. La relación, el domicilio y las circunstancias descritas son inventados.',
          'El documento se presenta como borrador de trabajo para ilustrar la organización de un expediente de familia en un entorno de pruebas.',
        ],
      },
      {
        titulo: 'Acuerdos simulados',
        parrafos: [
          'Se proponen pactos ficticios sobre uso de la vivienda, régimen de comunicación, alimentos y reparto de gastos, expresados en términos genéricos y sin cuantías reales.',
          'Ninguna de las medidas tiene eficacia jurídica ni ha sido suscrita por personas reales; su contenido es únicamente una plantilla de ejemplo.',
        ],
      },
      {
        titulo: 'Pendiente de revisión',
        parrafos: [
          'El borrador incluye llamadas a revisión y huecos de redacción propios de un documento en elaboración dentro de una demostración.',
          'Antes de cualquier uso real sería necesario sustituir la totalidad de los datos y someter el texto a asesoramiento profesional.',
        ],
      },
    ],
  },
  'doc-005': {
    titulo: 'Informe pericial de daños',
    objeto: 'Informe técnico ficticio sobre daños en una obra imaginaria',
    secciones: [
      {
        titulo: 'Objeto y metodología',
        parrafos: [
          'La pericia simulada describe la inspección de una obra inventada mediante observación visual y mediciones ficticias. No se ha visitado ningún inmueble real.',
          'La metodología, las herramientas y los criterios de valoración son genéricos y se incluyen solo para dar realismo al documento de demostración.',
        ],
      },
      {
        titulo: 'Valoración de daños',
        parrafos: [
          'Se describen desperfectos simulados en revestimientos, carpintería y elementos comunes, con partidas y precios inventados sin validez económica.',
          'Las conclusiones cuantifican un importe ficticio a modo de ejemplo y no constituyen prueba pericial ni valoración técnica utilizable.',
        ],
      },
      {
        titulo: 'Conclusión',
        parrafos: [
          'El informe concluye que las lesiones descritas requerirían reparación, siempre dentro de un escenario imaginario de demostración.',
          'Este documento está marcado como ficticio y carece de cualquier valor probatorio o legal.',
        ],
      },
      {
        titulo: 'Anexo de mediciones simuladas',
        parrafos: [
          'El anexo recoge una tabla de mediciones completamente inventada sobre superficies, longitudes y unidades de obra, sin correspondencia con ningún inmueble ni proyecto técnico existente.',
          'Las tolerancias, rendimientos y precios unitarios se han elegido de forma arbitraria para que el documento tenga la apariencia de un informe pericial extenso dentro de la demostración.',
          'Cualquier cifra aquí incluida es ficticia, no ha sido verificada sobre el terreno y no debe emplearse para presupuestar, reclamar ni valorar daños reales de ninguna clase.',
        ],
      },
    ],
  },
  'doc-006': {
    titulo: 'Resolución sancionadora',
    objeto: 'Resolución administrativa ficticia de ejemplo',
    secciones: [
      {
        titulo: 'Hechos simulados',
        parrafos: [
          'La administración imaginaria describe una infracción genérica cometida en un establecimiento inventado, con fechas y referencias de expediente ficticias.',
          'Los antecedentes y las comprobaciones mencionadas no corresponden a actuaciones reales ni a personas o empresas existentes.',
        ],
      },
      {
        titulo: 'Fundamentos y sanción',
        parrafos: [
          'Se aplican preceptos simulados de una norma de demostración y se propone una sanción económica inventada, sin efectos recaudatorios ni administrativos.',
          'El texto incluye recursos y plazos ficticios para mostrar el aspecto de una notificación de ejemplo.',
        ],
      },
    ],
  },
  'doc-007': {
    titulo: 'Fotografías del estado de la obra',
    objeto: 'Imagen ficticia de demostración para ilustrar una prueba documental',
    secciones: [
      {
        titulo: 'Descripción de la imagen',
        parrafos: [
          'La imagen simulada representa el estado genérico de una obra imaginaria y se ha generado automáticamente para esta demostración.',
          'No contiene fotografías reales, rostros, matrículas, ubicaciones ni datos personales de ninguna persona.',
        ],
      },
      {
        titulo: 'Uso previsto',
        parrafos: [
          'La composición incluye el aviso de documento ficticio para que pueda identificarse de forma clara al abrirla o descargarla.',
          'No debe utilizarse como prueba, informe fotográfico ni evidencia de ningún tipo.',
        ],
      },
    ],
  },
  'doc-008': {
    titulo: 'Albaranes y facturas impagadas',
    objeto: 'Relación ficticia de albaranes y facturas de demostración',
    secciones: [
      {
        titulo: 'Contenido del registro',
        parrafos: [
          'La hoja de cálculo simula albaranes y facturas emitidos por una sociedad ficticia a un cliente imaginario durante un periodo inventado.',
          'Las referencias, cantidades, vencimientos y saldos son datos de ejemplo sin relación con operaciones reales.',
        ],
      },
      {
        titulo: 'Seguimiento de cobro',
        parrafos: [
          'Se incluyen columnas de estado, días de vencimiento y observaciones con valores genéricos para mostrar el aspecto de un control de impagos.',
          'La suma total y los importes pendientes son inventados y carecen de efecto contable o reclamatorio.',
        ],
      },
    ],
  },
  'doc-009': {
    titulo: 'Poder general notarial',
    objeto: 'Poder notarial ficticio de demostración',
    secciones: [
      {
        titulo: 'Otorgamiento simulado',
        parrafos: [
          'La persona otorgante y la persona apoderada son identidades ficticias. El número de protocolo, la notaría y la fecha son inventados.',
          'El documento simula la concesión de facultades genéricas de representación para ilustrar la gestión documental de un despacho.',
        ],
      },
      {
        titulo: 'Facultades y vigencia',
        parrafos: [
          'Las facultades descritas son amplias y genéricas, sin referirse a operaciones reales ni a poderes inscritos en registros existentes.',
          'La vigencia, revocación y aceptación son cláusulas de ejemplo sin eficacia jurídica.',
        ],
      },
    ],
  },
  'doc-010': {
    titulo: 'Testamento y certificado de defunción',
    objeto: 'Documentación sucesoria ficticia de demostración',
    secciones: [
      {
        titulo: 'Testamento simulado',
        parrafos: [
          'El testamento de ejemplo menciona personas y bienes inventados, con disposiciones genéricas que no corresponden a ninguna sucesión real.',
          'No reproduce testamentos reales ni utiliza datos personales de personas fallecidas o de sus familiares.',
        ],
      },
      {
        titulo: 'Certificado ficticio',
        parrafos: [
          'El certificado simulado contiene únicamente marcas de demostración y fechas inventadas, sin datos identificativos reales.',
          'Su inclusión sirve para mostrar cómo se agrupan documentos de una misma categoría en un expediente de ejemplo.',
        ],
      },
    ],
  },
  'doc-011': {
    titulo: 'Atestado policial y parte médico',
    objeto: 'Documentos ficticios de un supuesto incidente de demostración',
    secciones: [
      {
        titulo: 'Relato simulado',
        parrafos: [
          'El atestado inventado describe un incidente genérico sin ubicación real, sin intervinientes reales y con diligencias y números de referencia ficticios.',
          'Las circunstancias y testigos mencionados son invenciones creadas únicamente para dar estructura al documento de demostración.',
        ],
      },
      {
        titulo: 'Parte médico ficticio',
        parrafos: [
          'El parte clínico simulado recoge descripciones genéricas y plazos de curación inventados, sin identidad de paciente ni centro sanitario real.',
          'Ningún profesional sanitario ha emitido este documento y no debe utilizarse para fines médicos, aseguradores o judiciales.',
        ],
      },
    ],
  },
  'doc-012': {
    titulo: 'Carta de despido disciplinario',
    objeto: 'Comunicación empresarial ficticia de demostración',
    secciones: [
      {
        titulo: 'Comunicación simulada',
        parrafos: [
          'La empresa ficticia comunica a una persona trabajadora imaginaria la extinción de su relación laboral por supuestos incumplimientos genéricos.',
          'Los hechos, fechas, puestos y referencias internas son inventados y no describen ninguna relación laboral real.',
        ],
      },
      {
        titulo: 'Efectos',
        parrafos: [
          'La carta incluye una fecha de efectos simulada y una mención genérica a los derechos de impugnación para que el documento resulte reconocible como ejemplo.',
          'Carece de validez legal y no ha sido entregada a ninguna persona real.',
        ],
      },
    ],
  },
  'doc-013': {
    titulo: 'Contrato de suministro revisado',
    objeto: 'Versión revisada de un contrato ficticio de suministro',
    secciones: [
      {
        titulo: 'Alcance del suministro',
        parrafos: [
          'Las partes y los productos descritos son ficticios. El contrato simula un suministro periódico de bienes genéricos con cantidades y precios inventados.',
          'Las condiciones de entrega, plazos y penalizaciones son cláusulas de ejemplo sin relación con ningún proveedor o cliente real.',
        ],
      },
      {
        titulo: 'Cambios de la revisión',
        parrafos: [
          'La revisión simulada ajusta redacciones sobre duración, precios y resolución para mostrar el control de versiones en un expediente de demostración.',
          'Este texto no constituye una oferta, un contrato vigente ni asesoramiento jurídico de ningún tipo.',
        ],
      },
    ],
  },
}

export interface ArchivoDemo {
  blob: Blob
  nombre: string
  mimeType: string
}

export interface ContextoCanvasDemo {
  fillStyle: string
  font: string
  textAlign: string
  fillRect(x: number, y: number, ancho: number, alto: number): void
  fillText(texto: string, x: number, y: number): void
  save(): void
  restore(): void
  translate(x: number, y: number): void
  rotate(angulo: number): void
}

export interface LienzoDemo {
  width: number
  height: number
  getContext(tipo: '2d'): ContextoCanvasDemo | null
  toBlob(callback: (blob: Blob | null) => void, tipo?: string, calidad?: number): void
}

export interface OpcionesGeneracionDemo {
  crearCanvas?: () => LienzoDemo
}

export interface MetadatoDemo {
  campo: string
  valor: string
}

function escaparXml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function contenidoDe(documento: Documento): ContenidoDemo {
  const legacyId = documento.legacyId
  if (!legacyId || !IDS_DOCUMENTOS_DEMO.has(legacyId)) {
    throw new Error('El documento no está identificado como documento ficticio de demostración.')
  }
  const contenido = CONTENIDOS_DEMO[legacyId]
  if (!contenido) {
    throw new Error('No hay contenido ficticio definido para este documento de demostración.')
  }
  return contenido
}

function metadatosDe(documento: Documento): MetadatoDemo[] {
  return [
    { campo: 'Documento', valor: documento.nombre },
    { campo: 'Expediente', valor: documento.expedienteRef || 'Sin expediente' },
    { campo: 'Cliente', valor: documento.clienteNombre || 'Cliente ficticio de demostración' },
    { campo: 'Categoría', valor: documento.categoria },
    { campo: 'Formato', valor: documento.formato.toUpperCase() },
    { campo: 'Aviso', valor: AVISO_DOCUMENTO_FICTICIO },
  ]
}

function envolverTexto(texto: string, maximo: number): string[] {
  const palabras = texto.split(/\s+/).filter(Boolean)
  const lineas: string[] = []
  let actual = ''
  for (const palabra of palabras) {
    if (!actual) {
      actual = palabra
    } else if (`${actual} ${palabra}`.length <= maximo) {
      actual += ` ${palabra}`
    } else {
      lineas.push(actual)
      actual = palabra
    }
  }
  if (actual) lineas.push(actual)
  return lineas.length > 0 ? lineas : ['']
}

const WIN_ANSI_EXTRA: Record<number, number> = {
  0x20ac: 0x80,
  0x201a: 0x82,
  0x0192: 0x83,
  0x201e: 0x84,
  0x2026: 0x85,
  0x2020: 0x86,
  0x2021: 0x87,
  0x02c6: 0x88,
  0x2030: 0x89,
  0x0160: 0x8a,
  0x2039: 0x8b,
  0x0152: 0x8c,
  0x017d: 0x8e,
  0x2018: 0x91,
  0x2019: 0x92,
  0x201c: 0x93,
  0x201d: 0x94,
  0x2022: 0x95,
  0x2013: 0x96,
  0x2014: 0x97,
  0x02dc: 0x98,
  0x2122: 0x99,
  0x0161: 0x9a,
  0x203a: 0x9b,
  0x0153: 0x9c,
  0x017e: 0x9e,
  0x0178: 0x9f,
}

function byteWinAnsi(caracter: string): number {
  const codigo = caracter.codePointAt(0) ?? 0x3f
  if (codigo === 9 || codigo === 10 || codigo === 13) return 0x20
  if (codigo >= 0x20 && codigo <= 0x7e) return codigo
  if (codigo >= 0xa0 && codigo <= 0xff) return codigo
  return WIN_ANSI_EXTRA[codigo] ?? 0x3f
}

function escaparPdf(texto: string): string {
  let resultado = ''
  for (const caracter of texto) {
    const byte = byteWinAnsi(caracter)
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) {
      resultado += `\\${String.fromCharCode(byte)}`
    } else if (byte < 0x20 || byte > 0x7e) {
      resultado += `\\${byte.toString(8).padStart(3, '0')}`
    } else {
      resultado += String.fromCharCode(byte)
    }
  }
  return resultado
}

function literalPdf(texto: string): string {
  return `(${escaparPdf(texto)})`
}

interface LineaPdf {
  texto: string
  fuente: 'F1' | 'F2'
  tamano: number
  espacio: number
}

function lineasPdf(documento: Documento, contenido: ContenidoDemo): LineaPdf[] {
  const lineas: LineaPdf[] = [
    { texto: contenido.titulo, fuente: 'F2', tamano: 17, espacio: 8 },
    { texto: contenido.objeto, fuente: 'F1', tamano: 11, espacio: 10 },
  ]
  for (const metadato of metadatosDe(documento)) {
    lineas.push({
      texto: `${metadato.campo}: ${metadato.valor}`,
      fuente: 'F1',
      tamano: 9.5,
      espacio: 1,
    })
  }
  lineas.push({ texto: '', fuente: 'F1', tamano: 10, espacio: 6 })
  for (const seccion of contenido.secciones) {
    lineas.push({ texto: seccion.titulo, fuente: 'F2', tamano: 12.5, espacio: 4 })
    for (const parrafo of seccion.parrafos) {
      for (const texto of envolverTexto(parrafo, 92)) {
        lineas.push({ texto, fuente: 'F1', tamano: 10.5, espacio: 1.5 })
      }
      lineas.push({ texto: '', fuente: 'F1', tamano: 10, espacio: 4 })
    }
  }
  return lineas
}

function paginarPdf(lineas: LineaPdf[]): LineaPdf[][] {
  const paginas: LineaPdf[][] = []
  let actual: LineaPdf[] = []
  let alturaUsada = 0
  const alturaMaxima = 620
  for (const linea of lineas) {
    const altura = linea.tamano * 1.35 + linea.espacio
    if (alturaUsada + altura > alturaMaxima && actual.length > 0) {
      paginas.push(actual)
      actual = []
      alturaUsada = 0
    }
    actual.push(linea)
    alturaUsada += altura
  }
  if (actual.length > 0) paginas.push(actual)
  return paginas.length > 0 ? paginas : [[{ texto: '', fuente: 'F1', tamano: 10, espacio: 1 }]]
}

function contenidoPaginaPdf(
  lineas: LineaPdf[],
  numeroPagina: number,
  totalPaginas: number,
): string {
  const comandos: string[] = [
    'q',
    '0.72 0.10 0.10 rg',
    '50 786 495 34 re f',
    'Q',
    'q',
    '1 1 1 rg',
    `BT /F2 10 Tf 58 798 Td ${literalPdf(AVISO_DOCUMENTO_FICTICIO)} Tj ET`,
    'Q',
    'q',
    '0.80 0.80 0.80 rg',
    `BT /F2 18 Tf 0.7071 0.7071 -0.7071 0.7071 55 250 Tm ${literalPdf(AVISO_DOCUMENTO_FICTICIO)} Tj ET`,
    'Q',
    '0.75 0.75 0.75 RG',
    '0.6 w',
    '50 50 m 545 50 l S',
    'q',
    '0.72 0.10 0.10 rg',
    `BT /F2 8.5 Tf 50 34 Td ${literalPdf(AVISO_DOCUMENTO_FICTICIO)} Tj ET`,
    'Q',
    'q',
    '0.25 0.25 0.25 rg',
    `BT /F1 8.5 Tf 500 34 Td ${literalPdf(`Página ${numeroPagina} de ${totalPaginas}`)} Tj ET`,
    'Q',
  ]
  let y = 756
  for (const linea of lineas) {
    if (!linea.texto) {
      y -= linea.tamano * 1.2 + linea.espacio
      continue
    }
    comandos.push(
      'BT',
      `/${linea.fuente} ${linea.tamano.toFixed(1)} Tf`,
      `50 ${y.toFixed(1)} Td ${literalPdf(linea.texto)} Tj`,
      'ET',
    )
    y -= linea.tamano * 1.35 + linea.espacio
  }
  return comandos.join('\n')
}

function bytesLatin1(texto: string): Uint8Array {
  const bytes = new Uint8Array(texto.length)
  for (let indice = 0; indice < texto.length; indice += 1) {
    bytes[indice] = texto.charCodeAt(indice) & 0xff
  }
  return bytes
}

function generarPdf(documento: Documento): Uint8Array {
  const contenido = contenidoDe(documento)
  const paginas = paginarPdf(lineasPdf(documento, contenido))
  const objetos: string[] = []
  objetos[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  objetos[3] =
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  objetos[4] =
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
  objetos[5] = [
    '<<',
    `/Title ${literalPdf(contenido.titulo)}`,
    '/Author (Gestia Juridica - Demostracion)',
    `/Subject ${literalPdf(AVISO_DOCUMENTO_FICTICIO)}`,
    '/Keywords (documento ficticio demostracion sin validez legal)',
    '/Creator (Gestia Juridica)',
    '/Producer (Generador de documentos ficticios de demostracion)',
    '/CreationDate (D:20260101000000Z)',
    '>>',
  ].join(' ')
  const primeraPagina = 6
  objetos[2] = `<< /Type /Pages /Kids [${paginas
    .map((_, indice) => `${primeraPagina + indice * 2} 0 R`)
    .join(' ')}] /Count ${paginas.length} >>`

  paginas.forEach((lineas, indice) => {
    const numeroPagina = primeraPagina + indice * 2
    const numeroContenido = numeroPagina + 1
    const flujo = contenidoPaginaPdf(lineas, indice + 1, paginas.length)
    objetos[numeroPagina] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${numeroContenido} 0 R >>`
    objetos[numeroContenido] = `<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`
  })

  let pdf = `%PDF-1.4\n%${String.fromCharCode(0xe2, 0xe3, 0xcf, 0xd3)}\n`
  const offsets: number[] = []
  for (let numero = 1; numero < objetos.length; numero += 1) {
    offsets[numero] = pdf.length
    pdf += `${numero} 0 obj\n${objetos[numero]}\nendobj\n`
  }
  const inicioXref = pdf.length
  pdf += `xref\n0 ${objetos.length}\n0000000000 65535 f \n`
  for (let numero = 1; numero < objetos.length; numero += 1) {
    pdf += `${String(offsets[numero]).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objetos.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`
  return bytesLatin1(pdf)
}

function parrafoDocx(
  texto: string,
  opciones: { negrita?: boolean; color?: string; tamano?: number; centro?: boolean } = {},
): string {
  const propiedades = [
    opciones.negrita ? '<w:b/>' : '',
    `<w:color w:val="${opciones.color ?? '111827'}"/>`,
    `<w:sz w:val="${opciones.tamano ?? 22}"/>`,
    `<w:szCs w:val="${opciones.tamano ?? 22}"/>`,
  ].join('')
  const formatoParrafo = opciones.centro ? '<w:pPr><w:jc w:val="center"/></w:pPr>' : ''
  return `<w:p>${formatoParrafo}<w:r><w:rPr>${propiedades}</w:rPr><w:t xml:space="preserve">${escaparXml(texto)}</w:t></w:r></w:p>`
}

function generarDocx(documento: Documento): Uint8Array {
  const contenido = contenidoDe(documento)
  const cuerpo = [
    parrafoDocx(AVISO_DOCUMENTO_FICTICIO, { negrita: true, color: 'B91C1C', tamano: 24, centro: true }),
    parrafoDocx(contenido.titulo, { negrita: true, tamano: 32 }),
    parrafoDocx(contenido.objeto, { color: '374151', tamano: 22 }),
    ...metadatosDe(documento).map((metadato) =>
      parrafoDocx(`${metadato.campo}: ${metadato.valor}`, { color: '374151', tamano: 20 }),
    ),
    ...contenido.secciones.flatMap((seccion) => [
      parrafoDocx(seccion.titulo, { negrita: true, tamano: 26 }),
      ...seccion.parrafos.map((parrafo) => parrafoDocx(parrafo)),
    ]),
    parrafoDocx(AVISO_DOCUMENTO_FICTICIO, { negrita: true, color: 'B91C1C', tamano: 20, centro: true }),
    '<w:sectPr><w:headerReference w:type="default" r:id="rId2"/><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr>',
  ].join('')

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${cuerpo}</w:body></w:document>`

  const headerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${parrafoDocx(
    AVISO_DOCUMENTO_FICTICIO,
    { negrita: true, color: 'B91C1C', tamano: 18, centro: true },
  )}</w:hdr>`

  const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${parrafoDocx(
    AVISO_DOCUMENTO_FICTICIO,
    { negrita: true, color: 'B91C1C', tamano: 18, centro: true },
  )}</w:ftr>`

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`

  const documentRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`

  const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${escaparXml(contenido.titulo)}</dc:title><dc:subject>${escaparXml(AVISO_DOCUMENTO_FICTICIO)}</dc:subject><dc:creator>Gestia Jurídica - Demostración</dc:creator><cp:keywords>documento ficticio demostracion sin validez legal</cp:keywords></cp:coreProperties>`

  return crearZipStore([
    { nombre: '[Content_Types].xml', datos: contentTypes },
    { nombre: '_rels/.rels', datos: rels },
    { nombre: 'word/document.xml', datos: documentXml },
    { nombre: 'word/_rels/document.xml.rels', datos: documentRels },
    { nombre: 'word/styles.xml', datos: stylesXml },
    { nombre: 'word/header1.xml', datos: headerXml },
    { nombre: 'word/footer1.xml', datos: footerXml },
    { nombre: 'docProps/core.xml', datos: coreXml },
  ])
}

function celdaXlsx(referencia: string, valor: string, estilo?: number): string {
  const atributoEstilo = estilo ? ` s="${estilo}"` : ''
  return `<c r="${referencia}"${atributoEstilo} t="inlineStr"><is><t xml:space="preserve">${escaparXml(valor)}</t></is></c>`
}

function generarXlsx(documento: Documento): Uint8Array {
  const contenido = contenidoDe(documento)
  const filas: string[] = []
  let numeroFila = 0

  const agregarFila = (celdas: Array<{ valor: string; estilo?: number; columna?: string }>): void => {
    numeroFila += 1
    const columnas = ['A', 'B']
    const xmlCeldas = celdas
      .map((celda, indice) =>
        celdaXlsx(`${celda.columna ?? columnas[indice]}${numeroFila}`, celda.valor, celda.estilo),
      )
      .join('')
    filas.push(`<row r="${numeroFila}">${xmlCeldas}</row>`)
  }

  agregarFila([{ valor: AVISO_DOCUMENTO_FICTICIO, estilo: 1 }])
  agregarFila([{ valor: contenido.titulo, estilo: 1 }])
  agregarFila([{ valor: contenido.objeto }])
  for (const metadato of metadatosDe(documento)) {
    agregarFila([{ valor: metadato.campo }, { valor: metadato.valor }])
  }
  for (const seccion of contenido.secciones) {
    agregarFila([{ valor: seccion.titulo, estilo: 1 }])
    for (const parrafo of seccion.parrafos) {
      agregarFila([{ valor: 'Detalle' }, { valor: parrafo }])
    }
  }
  agregarFila([{ valor: AVISO_DOCUMENTO_FICTICIO, estilo: 1 }])

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:B${numeroFila}"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="2" width="100" customWidth="1"/></cols><sheetData>${filas.join('')}</sheetData><headerFooter><oddHeader>&amp;C&amp;"Arial,Bold"&amp;10${escaparXml(AVISO_DOCUMENTO_FICTICIO)}</oddHeader><oddFooter>&amp;C&amp;"Arial,Bold"&amp;10${escaparXml(AVISO_DOCUMENTO_FICTICIO)}</oddFooter></headerFooter><pageMargins left="0.5" right="0.5" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>`

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Documento demo" sheetId="1" r:id="rId1"/></sheets></workbook>`

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFB91C1C"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`

  const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${escaparXml(contenido.titulo)}</dc:title><dc:subject>${escaparXml(AVISO_DOCUMENTO_FICTICIO)}</dc:subject><dc:creator>Gestia Jurídica - Demostración</dc:creator><cp:keywords>documento ficticio demostracion sin validez legal</cp:keywords></cp:coreProperties>`

  return crearZipStore([
    { nombre: '[Content_Types].xml', datos: contentTypes },
    { nombre: '_rels/.rels', datos: rels },
    { nombre: 'xl/workbook.xml', datos: workbookXml },
    { nombre: 'xl/_rels/workbook.xml.rels', datos: workbookRels },
    { nombre: 'xl/worksheets/sheet1.xml', datos: sheetXml },
    { nombre: 'xl/styles.xml', datos: stylesXml },
    { nombre: 'docProps/core.xml', datos: coreXml },
  ])
}

function crearLienzoNavegador(): LienzoDemo {
  if (typeof document === 'undefined') {
    throw new Error('Este entorno no permite generar la imagen JPG de demostración.')
  }
  return document.createElement('canvas') as unknown as LienzoDemo
}

function generarJpg(documento: Documento, opciones: OpcionesGeneracionDemo): Promise<Blob> {
  const contenido = contenidoDe(documento)
  const lienzo = (opciones.crearCanvas ?? crearLienzoNavegador)()
  const ancho = 1200
  const alto = 1600
  lienzo.width = ancho
  lienzo.height = alto
  const contexto = lienzo.getContext('2d')
  if (!contexto) {
    throw new Error('No se pudo inicializar el lienzo para generar la imagen de demostración.')
  }

  contexto.fillStyle = '#ffffff'
  contexto.fillRect(0, 0, ancho, alto)

  contexto.save()
  contexto.translate(ancho / 2, alto / 2)
  contexto.rotate(-Math.PI / 6)
  contexto.fillStyle = '#f3d4d4'
  contexto.font = 'bold 42px Arial, sans-serif'
  contexto.textAlign = 'center'
  contexto.fillText(AVISO_DOCUMENTO_FICTICIO, 0, 0)
  contexto.restore()

  contexto.fillStyle = '#b91c1c'
  contexto.fillRect(60, 48, ancho - 120, 96)
  contexto.fillStyle = '#ffffff'
  contexto.font = 'bold 26px Arial, sans-serif'
  contexto.textAlign = 'center'
  contexto.fillText(AVISO_DOCUMENTO_FICTICIO, ancho / 2, 106)

  contexto.textAlign = 'left'
  contexto.fillStyle = '#111827'
  contexto.font = 'bold 34px Arial, sans-serif'
  contexto.fillText(contenido.titulo, 70, 214)

  contexto.fillStyle = '#374151'
  contexto.font = '22px Arial, sans-serif'
  contexto.fillText(contenido.objeto, 70, 256)

  let y = 312
  contexto.font = '20px Arial, sans-serif'
  for (const metadato of metadatosDe(documento)) {
    const texto = `${metadato.campo}: ${metadato.valor}`
    for (const linea of envolverTexto(texto, 78)) {
      contexto.fillText(linea, 70, y)
      y += 28
    }
  }
  y += 24

  contexto.font = 'bold 26px Arial, sans-serif'
  contexto.fillStyle = '#111827'
  for (const seccion of contenido.secciones) {
    if (y > 1320) break
    contexto.fillText(seccion.titulo, 70, y)
    y += 36
    contexto.font = '21px Arial, sans-serif'
    contexto.fillStyle = '#1f2937'
    for (const parrafo of seccion.parrafos) {
      for (const linea of envolverTexto(parrafo, 76)) {
        if (y > 1370) break
        contexto.fillText(linea, 70, y)
        y += 30
      }
      y += 10
    }
    contexto.font = 'bold 26px Arial, sans-serif'
    contexto.fillStyle = '#111827'
    y += 14
  }

  contexto.fillStyle = '#b91c1c'
  contexto.fillRect(60, alto - 128, ancho - 120, 72)
  contexto.fillStyle = '#ffffff'
  contexto.font = 'bold 25px Arial, sans-serif'
  contexto.textAlign = 'center'
  contexto.fillText(AVISO_DOCUMENTO_FICTICIO, ancho / 2, alto - 82)

  return new Promise<Blob>((resolve, reject) => {
    lienzo.toBlob((blob) => {
      if (!blob) {
        reject(new Error('No se pudo generar la imagen JPG de demostración.'))
        return
      }
      resolve(blob)
    }, 'image/jpeg', 0.92)
  })
}

function bytesABlob(bytes: Uint8Array, mimeType: string): Blob {
  const copia = new Uint8Array(bytes.length)
  copia.set(bytes)
  return new Blob([copia.buffer], { type: mimeType })
}

export async function generarArchivoDemo(
  documento: Documento,
  opciones: OpcionesGeneracionDemo = {},
): Promise<ArchivoDemo> {
  const mimeType = MIME_POR_FORMATO[documento.formato]
  let blob: Blob
  if (documento.formato === 'pdf') {
    blob = bytesABlob(generarPdf(documento), mimeType)
  } else if (documento.formato === 'docx') {
    blob = bytesABlob(generarDocx(documento), mimeType)
  } else if (documento.formato === 'xlsx') {
    blob = bytesABlob(generarXlsx(documento), mimeType)
  } else {
    blob = await generarJpg(documento, opciones)
  }
  return { blob, nombre: documento.nombre, mimeType }
}
