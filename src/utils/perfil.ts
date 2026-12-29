import type { Despacho } from '../types'

export type ErroresDespacho = Partial<Record<keyof Despacho, string>>

const limpiar = (valor: string): string => valor.replace(/\s+/g, ' ').trim()

export function validarNombreVisible(entrada: string): { valor: string; error: string } {
  const valor = limpiar(entrada)
  if (valor.length < 2) return { valor, error: 'Escribe tu nombre (al menos 2 caracteres).' }
  if (valor.length > 80) return { valor, error: 'El nombre no puede superar 80 caracteres.' }
  return { valor, error: '' }
}

/** Solo el nombre es obligatorio. Los límites coinciden con los de la base de datos. */
export function validarDespacho(entrada: Despacho): {
  valores: Despacho
  errores: ErroresDespacho
} {
  const valores: Despacho = {
    nombre: limpiar(entrada.nombre),
    nif: limpiar(entrada.nif).toUpperCase(),
    direccion: limpiar(entrada.direccion),
    ciudad: limpiar(entrada.ciudad),
    telefono: limpiar(entrada.telefono),
    email: limpiar(entrada.email),
    web: limpiar(entrada.web),
  }
  const errores: ErroresDespacho = {}
  const { nombre, nif, direccion, ciudad, telefono, email, web } = valores

  if (nombre.length < 2) errores.nombre = 'Escribe el nombre del despacho (al menos 2 caracteres).'
  else if (nombre.length > 120) errores.nombre = 'El nombre no puede superar 120 caracteres.'
  if (nif && !/^[A-Z0-9-]{5,20}$/.test(nif)) {
    errores.nif = 'Usa entre 5 y 20 letras, números o guiones.'
  }
  if (direccion.length > 200) errores.direccion = 'La dirección no puede superar 200 caracteres.'
  if (ciudad.length > 120) errores.ciudad = 'No puede superar 120 caracteres.'
  if (
    telefono &&
    (!/^\+?[0-9 ()-]{6,19}$/.test(telefono) || telefono.replace(/\D/g, '').length < 6)
  ) {
    errores.telefono = 'Introduce un teléfono válido, por ejemplo +34 910 000 000.'
  }
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    errores.email = 'Introduce un correo válido, por ejemplo contacto@despacho.es.'
  }
  if (web && (web.length > 200 || !/^(https?:\/\/)?[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i.test(web))) {
    errores.web = 'Introduce una dirección web válida, por ejemplo www.despacho.es.'
  }
  return { valores, errores }
}
