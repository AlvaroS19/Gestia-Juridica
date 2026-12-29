import { diferenciaDiasCalendario } from './date'
import { capitalizar } from './text'

const LOCALE = 'es-ES'

function formateador(opciones: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(LOCALE, opciones)
}

export function formatFechaCorta(iso: string): string {
  return formateador({ day: 'numeric', month: 'short', year: 'numeric' })
    .format(new Date(iso))
    .replace('.', '')
}

export function formatFechaMedia(iso: string): string {
  return formateador({ day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso))
}

export function formatFechaLarga(fecha: Date = new Date()): string {
  return capitalizar(
    formateador({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(fecha),
  )
}

export function formatHora(iso: string): string {
  return formateador({ hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso))
}

export function diaDelMes(iso: string): string {
  return String(new Date(iso).getDate())
}

export function mesCorto(iso: string): string {
  return formateador({ month: 'short' }).format(new Date(iso)).replace('.', '').toUpperCase()
}

export function etiquetaDiaRelativa(iso: string): string {
  const diferencia = diferenciaDiasCalendario(iso)
  if (diferencia === 0) return 'Hoy'
  if (diferencia === 1) return 'Mañana'
  return capitalizar(formateador({ weekday: 'long' }).format(new Date(iso)))
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${Math.round(kb)} KB`
  const mb = kb / 1024
  return `${mb.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`
}
