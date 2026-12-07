import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'
import { site } from './src/config/site'

/**
 * SEO sin SSR: al terminar el build escribe un HTML por página pública
 * (dist/soluciones.html, dist/soluciones/<slug>.html…) con su título,
 * description, Open Graph y canonical, y el sitemap.xml con todo lo publicado.
 * Vercel sirve esos archivos antes del rewrite a index.html (cleanUrls).
 * Mismos textos que pone el router/useSeo en el navegador.
 * shortcut: soluciones y posts nuevos entran en el próximo deploy; si el cliente
 * publica seguido, llamar un Deploy Hook de Vercel desde el backapp al publicar.
 */

const PROD_API = 'https://primera-impresion-backapp.vercel.app/api'

interface Page {
  path: string
  title?: string
  description: string
  image?: string | null
  lastmod?: string
}

const staticPages: Page[] = [
  { path: '/', description: site.home.lead },
  { path: '/soluciones', title: 'Soluciones', description: site.solutions.lead },
  { path: '/autogestion', title: 'Autogestión en línea', description: site.autogestion.lead },
  { path: '/nosotros', title: 'Nosotros', description: site.about.lead },
  { path: '/blog', title: 'Blog', description: site.blog.lead },
  { path: '/contacto', title: 'Contacto', description: site.contact.lead },
]

interface Solution {
  name: string
  slug: string
  summary?: string
  description?: string
  image?: { url: string } | null
  updatedAt?: string
}

interface Post {
  title: string
  slug: string
  excerpt?: string
  seoTitle?: string
  seoDescription?: string
  coverImage?: { url: string } | null
  updatedAt?: string
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) })
  if (!res.ok) throw new Error(`seo-pages: ${url} respondió ${res.status}`)
  return res.json() as Promise<T>
}

async function dynamicPages(api: string): Promise<Page[]> {
  const solutions = await getJson<Solution[]>(`${api}/solutions`)
  const posts: Post[] = []
  for (let page = 1; ; page++) {
    const res = await getJson<{ items: Post[]; pages: number }>(`${api}/posts?limit=50&page=${page}`)
    posts.push(...res.items)
    if (page >= res.pages) break
  }
  return [
    ...solutions.map((s) => ({
      path: `/soluciones/${s.slug}`,
      title: s.name,
      description: s.summary || (s.description ?? '').slice(0, 160),
      image: s.image?.url,
      lastmod: s.updatedAt,
    })),
    ...posts.map((p) => ({
      path: `/blog/${p.slug}`,
      title: p.seoTitle || p.title,
      description: p.seoDescription || p.excerpt || site.blog.lead,
      image: p.coverImage?.url,
      lastmod: p.updatedAt,
    })),
  ]
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Cambia un atributo de la etiqueta que contiene `marker`; falla si el template cambió. */
function setAttr(html: string, marker: string, attr: string, value: string) {
  const re = new RegExp(`(<[^>]*${marker}[^>]*${attr}=")[^"]*(")`)
  if (!re.test(html)) throw new Error(`seo-pages: index.html no tiene ${marker}`)
  return html.replace(re, `$1${esc(value)}$2`)
}

export function renderPage(template: string, page: Page) {
  const title = page.title ? `${page.title} | ${site.name}` : site.title
  const url = `${site.url}${page.path}`
  let html = template.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
  html = setAttr(html, 'name="description"', 'content', page.description)
  html = setAttr(html, 'property="og:title"', 'content', title)
  html = setAttr(html, 'property="og:description"', 'content', page.description)
  html = setAttr(html, 'property="og:url"', 'content', url)
  html = setAttr(html, 'property="og:image"', 'content', page.image || `${site.url}/og.png`)
  html = setAttr(html, 'rel="canonical"', 'href', url)
  return html
}

export function renderSitemap(pages: Page[]) {
  const urls = pages.map((p) => {
    const lastmod = p.lastmod ? `<lastmod>${p.lastmod.slice(0, 10)}</lastmod>` : ''
    return `  <url><loc>${esc(site.url + p.path)}</loc>${lastmod}</url>`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

export function seoPages(apiUrl: string | undefined): Plugin {
  // El .env local apunta a localhost: el build siempre lee producción salvo otro API remoto.
  const api = (apiUrl && !/localhost|127\.0\.0\.1/.test(apiUrl) ? apiUrl : PROD_API).replace(/\/+$/, '')
  let outDir = 'dist'
  return {
    name: 'seo-pages',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    async closeBundle() {
      const template = await readFile(join(outDir, 'index.html'), 'utf8')
      // Si el API falla, el build falla: mejor seguir con el deploy anterior que
      // publicar un sitemap sin las soluciones.
      const pages = [...staticPages, ...(await dynamicPages(api))]
      for (const page of pages) {
        if (page.path === '/') continue // index.html ya es la portada
        const file = join(outDir, `${page.path}.html`)
        await mkdir(dirname(file), { recursive: true })
        await writeFile(file, renderPage(template, page))
      }
      await writeFile(join(outDir, 'sitemap.xml'), renderSitemap(pages))
      console.log(`seo-pages: ${pages.length} páginas en el sitemap (${api})`)
    },
  }
}
