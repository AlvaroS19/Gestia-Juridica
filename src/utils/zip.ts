export interface EntradaZip {
  nombre: string
  datos: Uint8Array | string
}

const CODIFICADOR = new TextEncoder()

const TABLA_CRC = (() => {
  const tabla = new Uint32Array(256)
  for (let indice = 0; indice < 256; indice += 1) {
    let valor = indice
    for (let bit = 0; bit < 8; bit += 1) {
      valor = (valor & 1) === 1 ? 0xedb88320 ^ (valor >>> 1) : valor >>> 1
    }
    tabla[indice] = valor >>> 0
  }
  return tabla
})()

function calcularCrc32(datos: Uint8Array): number {
  let crc = 0xffffffff
  for (let indice = 0; indice < datos.length; indice += 1) {
    crc = TABLA_CRC[(crc ^ datos[indice]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function fechaDos(): { fecha: number; hora: number } {
  const anio = 2026
  const mes = 1
  const dia = 1
  return {
    fecha: ((anio - 1980) << 9) | (mes << 5) | dia,
    hora: 0,
  }
}

function escribirU16(vista: DataView, posicion: number, valor: number): void {
  vista.setUint16(posicion, valor & 0xffff, true)
}

function escribirU32(vista: DataView, posicion: number, valor: number): void {
  vista.setUint32(posicion, valor >>> 0, true)
}

function concatenar(partes: Uint8Array[]): Uint8Array {
  const total = partes.reduce((suma, parte) => suma + parte.length, 0)
  const resultado = new Uint8Array(total)
  let posicion = 0
  for (const parte of partes) {
    resultado.set(parte, posicion)
    posicion += parte.length
  }
  return resultado
}

export function crearZipStore(entradas: EntradaZip[]): Uint8Array {
  const { fecha, hora } = fechaDos()
  const partes: Uint8Array[] = []
  const centrales: Uint8Array[] = []
  let offset = 0

  for (const entrada of entradas) {
    const nombre = CODIFICADOR.encode(entrada.nombre)
    const datos =
      typeof entrada.datos === 'string' ? CODIFICADOR.encode(entrada.datos) : entrada.datos
    const crc = calcularCrc32(datos)

    const local = new Uint8Array(30 + nombre.length)
    const vistaLocal = new DataView(local.buffer)
    escribirU32(vistaLocal, 0, 0x04034b50)
    escribirU16(vistaLocal, 4, 20)
    escribirU16(vistaLocal, 6, 0x0800)
    escribirU16(vistaLocal, 8, 0)
    escribirU16(vistaLocal, 10, hora)
    escribirU16(vistaLocal, 12, fecha)
    escribirU32(vistaLocal, 14, crc)
    escribirU32(vistaLocal, 18, datos.length)
    escribirU32(vistaLocal, 22, datos.length)
    escribirU16(vistaLocal, 26, nombre.length)
    escribirU16(vistaLocal, 28, 0)
    local.set(nombre, 30)

    partes.push(local, datos)

    const central = new Uint8Array(46 + nombre.length)
    const vistaCentral = new DataView(central.buffer)
    escribirU32(vistaCentral, 0, 0x02014b50)
    escribirU16(vistaCentral, 4, 20)
    escribirU16(vistaCentral, 6, 20)
    escribirU16(vistaCentral, 8, 0x0800)
    escribirU16(vistaCentral, 10, 0)
    escribirU16(vistaCentral, 12, hora)
    escribirU16(vistaCentral, 14, fecha)
    escribirU32(vistaCentral, 16, crc)
    escribirU32(vistaCentral, 20, datos.length)
    escribirU32(vistaCentral, 24, datos.length)
    escribirU16(vistaCentral, 28, nombre.length)
    escribirU16(vistaCentral, 30, 0)
    escribirU16(vistaCentral, 32, 0)
    escribirU16(vistaCentral, 34, 0)
    escribirU16(vistaCentral, 36, 0)
    escribirU32(vistaCentral, 38, 0)
    escribirU32(vistaCentral, 42, offset)
    central.set(nombre, 46)
    centrales.push(central)

    offset += local.length + datos.length
  }

  const tamanoCentral = centrales.reduce((suma, parte) => suma + parte.length, 0)
  const fin = new Uint8Array(22)
  const vistaFin = new DataView(fin.buffer)
  escribirU32(vistaFin, 0, 0x06054b50)
  escribirU16(vistaFin, 4, 0)
  escribirU16(vistaFin, 6, 0)
  escribirU16(vistaFin, 8, entradas.length)
  escribirU16(vistaFin, 10, entradas.length)
  escribirU32(vistaFin, 12, tamanoCentral)
  escribirU32(vistaFin, 16, offset)
  escribirU16(vistaFin, 20, 0)

  return concatenar([...partes, ...centrales, fin])
}
