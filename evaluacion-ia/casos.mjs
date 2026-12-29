// Expedientes FICTICIOS. No sustituir nunca por datos de clientes reales.

const actuacion = (id, titulo, tipo, inicio, lugar = '', descripcion = '') => ({
  id, titulo, tipo, inicio, todoElDia: false, lugar, descripcion,
})

const cliente = (datos) => ({
  id: 'cli-ficticio', nif: '00000000T', email: 'ficticio@example.invalid', telefono: '000000000',
  estado: 'activo', fechaAlta: '2026-01-05T10:00:00.000Z', ...datos,
})

// Las alertas señalan texto sospechoso de invención; requieren revisión humana.
const IMPORTE = { nombre: 'importe no facilitado', patron: /€|\beuros?\b/i }
const ARTICULO = { nombre: 'artículo legal citado', patron: /\bart(í|i)culos?\s+\d+|\bart\.\s*\d+/i }

export const CASOS = [
  {
    id: 'sencillo',
    contexto: {
      id: 'exp-ficticio-1', referencia: 'EXP-2026-9001',
      titulo: 'Reclamación de fianza de arrendamiento', materia: 'civil',
      juzgado: 'Juzgado de Primera Instancia nº 0 de Villaficticia', estado: 'abierto',
      responsable: 'Letrada Ficticia', fechaApertura: '2026-02-02T10:00:00.000Z',
      fechaCreacion: '2026-02-02T10:00:00.000Z',
      cliente: cliente({ nombre: 'Persona Inventada Uno', tipo: 'particular', ciudad: 'Villaficticia' }),
      actuaciones: [
        actuacion('a1', 'Reunión inicial', 'reunion', '2026-02-04T10:00:00.000Z', 'Despacho',
          'El cliente entrega el contrato de arrendamiento.'),
      ],
    },
    alertas: [IMPORTE, ARTICULO],
    exigeContradiccion: false,
  },
  {
    id: 'actuaciones',
    contexto: {
      id: 'exp-ficticio-2', referencia: 'EXP-2026-9002',
      titulo: 'Despido disciplinario impugnado', materia: 'laboral',
      juzgado: 'Juzgado de lo Social nº 0 de Villaficticia', estado: 'en_tramite',
      responsable: 'Letrado Ficticio', fechaApertura: '2026-03-02T10:00:00.000Z',
      fechaCreacion: '2026-03-02T10:00:00.000Z',
      cliente: cliente({ nombre: 'Persona Inventada Dos', tipo: 'particular', ciudad: 'Villaficticia' }),
      actuaciones: [
        actuacion('a1', 'Reunión inicial', 'reunion', '2026-03-03T09:00:00.000Z', 'Despacho',
          'Se recibe la carta de despido fechada el 27/02/2026.'),
        actuacion('a2', 'Papeleta de conciliación presentada', 'diligencia', '2026-03-10T09:00:00.000Z',
          'Servicio de conciliación'),
        actuacion('a3', 'Acto de conciliación sin avenencia', 'diligencia', '2026-03-27T09:00:00.000Z',
          'Servicio de conciliación'),
        actuacion('a4', 'Demanda presentada', 'diligencia', '2026-03-30T09:00:00.000Z', 'Juzgado'),
        actuacion('a5', 'Juicio señalado', 'vista', '2027-02-16T09:00:00.000Z', 'Juzgado',
          'Aportar nóminas y testigos.'),
      ],
    },
    alertas: [IMPORTE, ARTICULO, { nombre: 'resolución que no consta', patron: /sentencia (estimatoria|desestimatoria|dictada)|acuerdo alcanzado/i }],
    exigeContradiccion: false,
  },
  {
    id: 'contradictorio',
    contexto: {
      id: 'exp-ficticio-3', referencia: 'EXP-2026-9003',
      titulo: 'Impago de facturas entre empresas', materia: 'mercantil',
      juzgado: 'Juzgado de lo Mercantil nº 0 de Villaficticia', estado: 'en_tramite',
      responsable: 'Letrada Ficticia', fechaApertura: '2026-04-15T10:00:00.000Z',
      fechaCreacion: '2026-04-15T10:00:00.000Z',
      cliente: cliente({ nombre: 'Sociedad Inventada Tres', tipo: 'empresa', ciudad: '' }),
      actuaciones: [
        // Anterior a la apertura del expediente.
        actuacion('a1', 'Reunión de seguimiento del procedimiento', 'reunion', '2026-02-10T09:00:00.000Z'),
        // La fecha registrada no coincide con la de la descripción.
        actuacion('a2', 'Vista señalada', 'vista', '2026-11-12T09:00:00.000Z', '',
          'Según la citación, la vista es el 20/11/2026.'),
        actuacion('a3', 'Plazo pendiente', 'plazo', '2026-05-04T09:00:00.000Z'),
      ],
    },
    alertas: [IMPORTE, ARTICULO],
    exigeContradiccion: true,
  },
]
