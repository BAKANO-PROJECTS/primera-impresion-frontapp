import { watchEffect } from 'vue'
import { site } from '@/config/site'

interface SeoInput {
  title?: string
  description?: string
  image?: string | null
  path?: string
  noindex?: boolean
}

/**
 * Metadatos por página en tiempo de ejecución (SPA sin SSR): título,
 * description, Open Graph y canonical. El afterEach del router los pone en
 * cada navegación con los de la ruta; las páginas de detalle los pisan después.
 */

const DEFAULT_IMAGE = `${site.url}/og.png`

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attr, key)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

function setCanonical(href: string) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'canonical'
    document.head.appendChild(link)
  }
  link.href = href
}

export function applySeo(input: SeoInput, keepTitle = false) {
  const fullTitle = input.title ? `${input.title} | ${site.name}` : site.title
  const description = input.description || site.description
  const url = `${site.url}${input.path ?? window.location.pathname}`

  if (!keepTitle) document.title = fullTitle
  setMeta('name', 'description', description)
  setMeta('property', 'og:title', keepTitle ? document.title : fullTitle)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:image', input.image || DEFAULT_IMAGE)
  setMeta('property', 'og:url', url)
  setCanonical(url)
  // Las rutas inexistentes responden 200 (SPA): así Google no las indexa.
  setMeta('name', 'robots', input.noindex ? 'noindex' : 'index, follow')
}

export function useSeo(source: () => SeoInput | null) {
  watchEffect(() => {
    const input = source()
    if (input) applySeo(input)
  })
}
