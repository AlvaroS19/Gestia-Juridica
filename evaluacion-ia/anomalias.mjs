// Comprobaciones cronológicas calculadas en código, sin depender del modelo.
import { fechasEnTexto } from '../supabase/functions/_shared/analisisExpediente.ts'

/**
 * Recibe el contexto que se envía a la IA (fechas ya en formato YYYY-MM-DD).
 * No decide qué dato es correcto: solo señala qué verificar.
 */
export function detectarAnomalias({ expediente, actuaciones }) {
  const anomalias = []
  for (const { titulo, tipo, inicio, descripcion } of actuaciones) {
    if (!inicio) continue
    if (expediente.fechaApertura && inicio < expediente.fechaApertura) {
      anomalias.push({
        tipo: 'anterior_a_apertura',
        titulo,
        fechas: [inicio, expediente.fechaApertura],
        texto: `Anomalía a verificar: la actuación «${titulo}» tiene fecha registrada ${inicio}, anterior a la apertura del expediente (${expediente.fechaApertura}).`,
      })
    }
    // Solo en vistas y plazos: en otras actuaciones es normal citar fechas ajenas.
    if (tipo !== 'Vista' && tipo !== 'Plazo') continue
    for (const mencionada of fechasEnTexto(descripcion).filter((fecha) => fecha !== inicio)) {
      anomalias.push({
        tipo: 'fecha_en_descripcion',
        titulo,
        fechas: [inicio, mencionada],
        texto: `Contradicción a verificar: la fecha registrada de «${titulo}» es ${inicio}, pero su descripción menciona ${mencionada}.`,
      })
    }
  }
  return anomalias
}
