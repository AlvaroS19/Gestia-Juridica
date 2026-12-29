import type { ActuacionRealizadaIA } from '../types'

const dia = (fecha: Date): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(fecha)

/** Separa por fecha, sin modificar la lista. Las de todo el día de hoy van como futuras. */
export function separarPorFecha(actuaciones: ActuacionRealizadaIA[], referencia: Date) {
  const esFutura = ({ inicio, todoElDia }: ActuacionRealizadaIA): boolean => {
    const fecha = new Date(inicio)
    if (Number.isNaN(fecha.getTime())) return false
    return todoElDia ? dia(fecha) >= dia(referencia) : fecha.getTime() > referencia.getTime()
  }
  return {
    pasadas: actuaciones.filter((actuacion) => !esFutura(actuacion)),
    futuras: actuaciones.filter(esFutura),
  }
}
