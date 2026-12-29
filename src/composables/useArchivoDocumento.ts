import { ref } from 'vue'
import type { Documento } from '../types'
import { useDatosStore } from '../stores/datos'

export function useArchivoDocumento() {
  const datos = useDatosStore()
  const aviso = ref<string | null>(null)

  function mensajeSinArchivo(documento: Documento): string {
    if (datos.esNube) {
      return `«${documento.nombre}» no tiene un archivo asociado en tu cuenta. Puedes subirlo desde Editar.`
    }
    return `«${documento.nombre}» es un documento de ejemplo y no tiene un archivo asociado. Sube el archivo real para poder abrirlo o descargarlo.`
  }

  function mensajeNoEncontrado(documento: Documento): string {
    if (datos.esNube) {
      return `No se encontró el archivo de «${documento.nombre}» en tu cuenta. Puedes volver a subirlo desde Editar.`
    }
    return `No se encontró el archivo de «${documento.nombre}» en el almacenamiento de este navegador. Puedes volver a subirlo desde Editar.`
  }

  async function abrir(documento: Documento): Promise<void> {
    if (!documento.archivoDisponible) {
      aviso.value = mensajeSinArchivo(documento)
      return
    }
    const ventana = typeof window.open === 'function' ? window.open('', '_blank') : null
    if (ventana) ventana.opener = null
    try {
      const archivo = await datos.descargarContenidoDocumento(documento)
      if (!archivo) {
        ventana?.close()
        aviso.value = mensajeNoEncontrado(documento)
        return
      }
      const url = URL.createObjectURL(archivo)
      if (ventana) {
        ventana.location.href = url
      } else {
        const enlace = document.createElement('a')
        enlace.href = url
        enlace.target = '_blank'
        enlace.rel = 'noopener'
        document.body.appendChild(enlace)
        enlace.click()
        enlace.remove()
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      ventana?.close()
      aviso.value =
        error instanceof Error
          ? error.message
          : `No se pudo abrir el archivo de «${documento.nombre}».`
    }
  }

  async function descargar(documento: Documento): Promise<void> {
    if (!documento.archivoDisponible) {
      await abrir(documento)
      return
    }
    try {
      const archivo = await datos.descargarContenidoDocumento(documento)
      if (!archivo) {
        aviso.value = mensajeNoEncontrado(documento)
        return
      }
      const url = URL.createObjectURL(archivo)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = documento.nombre
      document.body.appendChild(enlace)
      enlace.click()
      enlace.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (error) {
      aviso.value =
        error instanceof Error
          ? error.message
          : `No se pudo descargar el archivo de «${documento.nombre}».`
    }
  }

  function cerrarAviso(): void {
    aviso.value = null
  }

  return { aviso, abrir, descargar, cerrarAviso }
}
