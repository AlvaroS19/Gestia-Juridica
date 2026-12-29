const NOMBRE_DB = 'gestia-juridica-archivos'
const ALMACEN = 'archivos'
const VERSION_DB = 1

function abrirBase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Este navegador no permite guardar archivos localmente.'))
      return
    }
    const peticion = indexedDB.open(NOMBRE_DB, VERSION_DB)
    peticion.onupgradeneeded = () => {
      const db = peticion.result
      if (!db.objectStoreNames.contains(ALMACEN)) {
        db.createObjectStore(ALMACEN)
      }
    }
    peticion.onsuccess = () => resolve(peticion.result)
    peticion.onerror = () =>
      reject(peticion.error ?? new Error('No se pudo abrir el almacenamiento de archivos.'))
  })
}

async function ejecutar<T>(
  modo: IDBTransactionMode,
  operacion: (almacen: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await abrirBase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaccion = db.transaction(ALMACEN, modo)
      const almacen = transaccion.objectStore(ALMACEN)
      let resultado: T
      let fallo: DOMException | null = null

      transaccion.oncomplete = () => resolve(resultado)
      transaccion.onerror = () => {
        fallo = transaccion.error
      }
      transaccion.onabort = () => {
        reject(
          fallo ?? transaccion.error ?? new Error('La operación de archivo se canceló.'),
        )
      }

      const peticion = operacion(almacen)
      peticion.onsuccess = () => {
        resultado = peticion.result
      }
      peticion.onerror = () => {
        fallo = peticion.error
      }
    })
  } finally {
    db.close()
  }
}

export async function guardarArchivo(id: string, archivo: Blob): Promise<void> {
  await ejecutar('readwrite', (almacen) => almacen.put(archivo, id))
}

export async function obtenerArchivo(id: string): Promise<Blob | null> {
  const resultado = await ejecutar<Blob | undefined>('readonly', (almacen) => almacen.get(id))
  return resultado ?? null
}

export async function eliminarArchivo(id: string): Promise<void> {
  await ejecutar('readwrite', (almacen) => almacen.delete(id))
}

export async function limpiarArchivos(): Promise<void> {
  await ejecutar('readwrite', (almacen) => almacen.clear())
}
