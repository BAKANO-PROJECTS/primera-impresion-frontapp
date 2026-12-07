import { resolveApiBaseUrl } from '@/services/httpBase'

/**
 * Registra una página vista del sitio público para la sección Métricas del
 * panel. Sin cookies: el visitante es un id anónimo en localStorage. El panel
 * (/admin) no se mide para que el equipo no infle las visitas.
 */

const VISITOR_KEY = 'pi_visitor'
let first = true
let sessionVisitor = ''

function visitorId(): string {
  try {
    let id = localStorage.getItem(VISITOR_KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(VISITOR_KEY, id)
    }
    return id
  } catch {
    // Navegación privada o almacenamiento bloqueado: vale para esta pestaña.
    return (sessionVisitor ||= crypto.randomUUID())
  }
}

function device(): 'mobile' | 'tablet' | 'desktop' {
  const width = window.innerWidth
  return width < 768 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop'
}

export function trackVisit(path: string) {
  if (!import.meta.env.PROD || path.startsWith('/admin')) return

  const params = new URLSearchParams(window.location.search)
  const body = {
    path,
    visitor: visitorId(),
    device: device(),
    // De dónde llegó solo cuenta en la primera página; luego es navegación interna.
    referrer: first ? document.referrer : '',
    utmSource: params.get('utm_source') ?? '',
    utmMedium: params.get('utm_medium') ?? '',
    utmCampaign: params.get('utm_campaign') ?? '',
  }
  first = false

  fetch(`${resolveApiBaseUrl()}/visits`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive: true,
    // Las métricas no deben competir con lo que el visitante está cargando.
    priority: 'low',
  }).catch(() => {})
}
