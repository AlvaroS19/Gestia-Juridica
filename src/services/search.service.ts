import type { Cliente, Documento, Expediente, SearchResult } from '../types'
import { normalizar } from '../utils/text'

const LIMITE_POR_GRUPO = 3

export interface FuenteBusqueda {
  clientes: Cliente[]
  expedientes: Expediente[]
  documentos: Documento[]
}

export function buscarGlobal(consulta: string, fuente: FuenteBusqueda): SearchResult[] {
  const termino = normalizar(consulta)
  if (termino.length < 2) return []

  const clientes: SearchResult[] = fuente.clientes
    .filter((cliente) =>
      normalizar(`${cliente.nombre} ${cliente.nif} ${cliente.email} ${cliente.ciudad}`).includes(
        termino,
      ),
    )
    .slice(0, LIMITE_POR_GRUPO)
    .map((cliente) => ({
      id: cliente.id,
      grupo: 'Clientes',
      titulo: cliente.nombre,
      subtitulo: `${cliente.tipo === 'empresa' ? 'Empresa' : 'Particular'} · ${cliente.nif}`,
      destino: { path: `/clientes/${cliente.id}` },
    }))

  const expedientes: SearchResult[] = fuente.expedientes
    .filter((expediente) =>
      normalizar(
        `${expediente.referencia} ${expediente.titulo} ${expediente.clienteNombre}`,
      ).includes(termino),
    )
    .slice(0, LIMITE_POR_GRUPO)
    .map((expediente) => ({
      id: expediente.id,
      grupo: 'Expedientes',
      titulo: expediente.titulo,
      subtitulo: `${expediente.referencia} · ${expediente.clienteNombre}`,
      destino: { path: `/expedientes/${expediente.id}` },
    }))

  const documentos: SearchResult[] = fuente.documentos
    .filter((documento) =>
      normalizar(
        `${documento.nombre} ${documento.expedienteRef} ${documento.clienteNombre}`,
      ).includes(termino),
    )
    .slice(0, LIMITE_POR_GRUPO)
    .map((documento) => ({
      id: documento.id,
      grupo: 'Documentos',
      titulo: documento.nombre,
      subtitulo: `${documento.expedienteRef} · ${documento.clienteNombre}`,
      destino: { path: '/documentos', query: { q: documento.nombre } },
    }))

  return [...clientes, ...expedientes, ...documentos]
}
