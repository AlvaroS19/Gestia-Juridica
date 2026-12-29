const MS_POR_DIA = 86_400_000

export function startOfToday(): Date {
  const ahora = new Date()
  return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
}

export function addDaysFromToday(dias: number): Date {
  const fecha = startOfToday()
  fecha.setDate(fecha.getDate() + dias)
  return fecha
}

export function atTime(dias: number, horas: number, minutos = 0): string {
  const fecha = addDaysFromToday(dias)
  fecha.setHours(horas, minutos, 0, 0)
  return fecha.toISOString()
}

export function daysAgo(dias: number): string {
  return atTime(-dias, 10, 0)
}

export function claveDia(iso: string): string {
  const fecha = new Date(iso)
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${fecha.getFullYear()}-${mes}-${dia}`
}

export function diferenciaDiasCalendario(iso: string): number {
  const fecha = new Date(iso)
  const inicio = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())
  return Math.round((inicio.getTime() - startOfToday().getTime()) / MS_POR_DIA)
}

export function fechaParaInput(iso: string): string {
  const fecha = new Date(iso)
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${fecha.getFullYear()}-${mes}-${dia}`
}

export function horaParaInput(iso: string): string {
  const fecha = new Date(iso)
  const horas = String(fecha.getHours()).padStart(2, '0')
  const minutos = String(fecha.getMinutes()).padStart(2, '0')
  return `${horas}:${minutos}`
}

export function isoDesdeFechaHora(fecha: string, hora: string | null): string {
  const [anio, mes, dia] = fecha.split('-').map(Number)
  if (!anio || !mes || !dia) return new Date().toISOString()
  const [horas, minutos] = (hora ?? '23:59').split(':').map(Number)
  return new Date(anio, mes - 1, dia, horas ?? 23, minutos ?? 59, 0, 0).toISOString()
}

export function hoyParaInput(): string {
  return fechaParaInput(new Date().toISOString())
}

export function startOfDayOffset(dias: number): Date {
  const fecha = startOfToday()
  fecha.setDate(fecha.getDate() + dias)
  return fecha
}

export function nextId(prefijo: string): string {
  const aleatorio =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefijo}-${aleatorio}`
}
