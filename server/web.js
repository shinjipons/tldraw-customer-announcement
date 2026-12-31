import { lookup } from 'node:dns'
import { get as getHttp } from 'node:http'
import { get as getHttps } from 'node:https'
import { BlockList, isIP } from 'node:net'
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib'
import { RelayError } from './relay.js'

/**
 * Gets images from the web for an AI agent, because the agent cannot send files, and a browser may not read files of
 * other websites. Anyone can connect an agent, so this only reaches public addresses, and only passes on images.
 */

/** Together with the rest of a message, and as text, this stays under the limit in relay.js. */
const MOST_IMAGE_BYTES = 2_800_000
const MOST_PAGE_BYTES = 6_000_000
const MOST_REDIRECTS = 5
const PATIENCE = 15_000
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; ImageFetcher/1.0)', 'Accept-Encoding': 'identity', 'Accept-Language': 'en' }

const PRIVATE = new BlockList()
for (const [network, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) PRIVATE.addSubnet(network, bits, 'ipv4')
/** Everything on the public internet is in 2000::/3. In there, these can lead to an IPv4 address, or to nothing. */
const PUBLIC_IPV6 = new BlockList()
PUBLIC_IPV6.addSubnet('2000::', 3, 'ipv6')
for (const [network, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) PRIVATE.addSubnet(network, bits, 'ipv6')

/** False for the computer itself, its network, and addresses inside a data centre. */
export function isPublic(address) {
  const family = isIP(address)
  if (family === 4) return !PRIVATE.check(address, 'ipv4')
  return family === 6 && PUBLIC_IPV6.check(address, 'ipv6') && !PRIVATE.check(address, 'ipv6')
}

/** Looks up a name, and refuses it when it leads somewhere private. The connection uses this very answer, so it cannot change in between. */
function lookUpPublic(host, options, done) {
  lookup(host, { ...options, all: true }, (error, addresses) => {
    if (error) return done(error)
    if (!addresses.length || !addresses.every(({ address }) => isPublic(address))) return done(new RelayError(`${host} is not a public website.`))
    if (options.all) done(null, addresses)
    else done(null, addresses[0].address, addresses[0].family)
  })
}

function parse(address, base) {
  const url = URL.canParse(address, base) ? new URL(address, base) : null
  if (!url || !/^https?:$/.test(url.protocol) || url.port || url.username || url.password) throw new RelayError(`"${String(address).slice(0, 200)}" is not a web address that can be used.`)
  // An address made of numbers is never looked up, so it is checked here.
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host) && !isPublic(host)) throw new RelayError(`${host} is not a public website.`)
  return url
}

const unpack = { gzip: gunzipSync, 'x-gzip': gunzipSync, br: brotliDecompressSync, deflate: inflateSync }

function request(url, accept, most) {
  const tooLarge = () => new RelayError(`${url.href} is larger than ${(most / 1e6).toFixed(1)} MB. Use a smaller version of it.`)
  return new Promise((resolve, reject) => {
    const get = url.protocol === 'https:' ? getHttps : getHttp
    const asked = get(url, { lookup: lookUpPublic, headers: { ...HEADERS, Accept: accept }, signal: AbortSignal.timeout(PATIENCE) }, (response) => {
      const { statusCode: status = 0, headers } = response
      if (status >= 300 && status < 400 && headers.location) {
        response.destroy()
        return resolve({ next: headers.location })
      }
      if (status !== 200) {
        response.destroy()
        return reject(new RelayError(`${url.href} answered with error ${status}. Try another address.`))
      }
      const chunks = []
      let size = 0
      response.on('data', (chunk) => {
        size += chunk.length
        if (size > most) {
          response.destroy()
          return reject(tooLarge())
        }
        chunks.push(chunk)
      })
      response.on('error', reject)
      response.on('end', () => {
        try {
          const open = unpack[headers['content-encoding']]
          const packed = Buffer.concat(chunks)
          resolve({ body: open ? open(packed, { maxOutputLength: most }) : packed })
        } catch (error) {
          reject(error.code === 'ERR_BUFFER_TOO_LARGE' ? tooLarge() : error)
        }
      })
    })
    asked.on('error', reject)
  })
}

async function download(address, accept, most) {
  let url = parse(address)
  try {
    for (let i = 0; i <= MOST_REDIRECTS; i++) {
      const { next, body } = await request(url, accept, most)
      if (body) return { body, url }
      url = parse(next, url)
    }
  } catch (error) {
    if (error instanceof RelayError) throw error
    throw new RelayError(error.name === 'AbortError' || error.name === 'TimeoutError' ? `${url.href} took too long to answer.` : `${url.href} could not be reached.`)
  }
  throw new RelayError(`${address} redirects too often.`)
}

/** By what is in the file, because websites often name the wrong type. */
function typeOf(body) {
  if (body.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg'
  if (body.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'image/png'
  if (body.toString('latin1', 0, 4) === 'RIFF' && body.toString('latin1', 8, 12) === 'WEBP') return 'image/webp'
  if (/^avi[fs]$/.test(body.toString('latin1', 8, 12))) return 'image/avif'
  if (/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[\s\S]*?>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(body.toString('utf8', 0, 20_000).replace(/^\uFEFF/, ''))) return 'image/svg+xml'
  return null
}
const ENDINGS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/svg+xml': 'svg' }

/** SVG code that is part of a page itself, as files. */
const inlineSvgs = (html) => [...html.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)].map(([code]) => (/\sxmlns=/.test(code) ? code : code.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"')))
const INLINE = /^#inline-svg-(\d+)$/

const PAGE = 'text/html,application/xhtml+xml'

/** One image, as a file for the app. `address` can also be one that imagesOnPage gave for SVG code inside a page. */
export async function getImage(address, name, kind) {
  const inline = INLINE.exec(parse(address).hash)
  let body
  if (inline) {
    const page = await download(address, PAGE, MOST_PAGE_BYTES)
    const code = inlineSvgs(page.body.toString('utf8'))[Number(inline[1]) - 1]
    if (!code) throw new RelayError(`${address} is no longer on that page.`)
    body = Buffer.from(code)
  } else ({ body } = await download(address, 'image/svg+xml,image/png,image/jpeg,image/webp,image/avif', MOST_IMAGE_BYTES))
  const type = typeOf(body)
  if (!type) throw new RelayError(`${address} is not an SVG, PNG, JPG, WebP or AVIF image. Use the address of the image itself, not of a page that shows it.`)
  if (kind === 'logo' && !/svg|png/.test(type)) throw new RelayError(`${address} is not an SVG. A logo has to be an SVG, or a PNG if there is no SVG.`)
  if (kind === 'photo' && type === 'image/svg+xml') throw new RelayError(`${address} is a drawing, not a photo.`)
  return { name: `${name.replace(/[\\/]/g, '-')}.${ENDINGS[type]}`, type, data: body.toString('base64') }
}

const ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }
const decode = (text) => text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, number, name) => {
  const code = hex ? parseInt(hex, 16) : Number(number)
  return name ? ENTITIES[name] ?? all : code <= 0x10ffff ? String.fromCodePoint(code) : all
})
const attribute = (tag, name) => {
  const found = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag)
  return found ? decode(found[1] ?? found[2] ?? found[3]).trim() : ''
}
/** The largest of the versions in a srcset. */
const largest = (srcset) => srcset.split(/,\s+/).map((entry) => entry.trim().split(/\s+/)).sort((a, b) => parseFloat(b[1] ?? 0) - parseFloat(a[1] ?? 0))[0]?.[0]

/** The images that a page shows, logos first. */
export async function imagesOnPage(address) {
  const { body, url } = await download(address, PAGE, MOST_PAGE_BYTES)
  const html = body.toString('utf8')
  const title = decode(/<title[^>]*>([^<]*)/i.exec(html)?.[1] ?? '').trim()
  const base = attribute(/<base\b[^>]*>/i.exec(html)?.[0] ?? '', 'href')
  const from = URL.canParse(base, url) ? new URL(base, url) : url
  const found = new Map()
  const add = (src, about) => {
    if (!src || /^(data|blob):/i.test(src) || !URL.canParse(src, from)) return
    const { href } = new URL(src, from)
    if (/^https?:/.test(href) && !/\.(gif|ico)(\?|$)/i.test(href) && !found.has(href)) found.set(href, about.slice(0, 160))
  }
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (/^(og|twitter):image(:url)?$/i.test(attribute(tag, 'property') || attribute(tag, 'name'))) add(attribute(tag, 'content'), 'The picture that the page is shared with')
  }
  for (const [tag] of html.matchAll(/<(?:img|source)\b[^>]*>/gi)) {
    if (/^(video|audio)\//i.test(attribute(tag, 'type'))) continue
    add(largest(attribute(tag, 'srcset') || attribute(tag, 'data-srcset')) || attribute(tag, 'src') || attribute(tag, 'data-src'), attribute(tag, 'alt'))
  }
  for (const [, , src] of html.matchAll(/url\((["']|&quot;)?([^"')]+?\.(?:jpe?g|png|webp|avif|svg)[^"')]*?)\1?\)/gi)) add(decode(src), 'A background')
  for (const [, src] of html.matchAll(/href\s*=\s*["']([^"']+\.svg(?:\?[^"']*)?)["']/gi)) add(decode(src), 'A link to a file')

  const page = new URL(url)
  inlineSvgs(html).forEach((code, i) => {
    const tag = code.slice(0, code.indexOf('>') + 1)
    const [, , w = 0, h = 0] = (attribute(tag, 'viewBox') || `0 0 ${attribute(tag, 'width')} ${attribute(tag, 'height')}`).split(/[\s,]+/).map((n) => parseFloat(n) || 0)
    const about = [attribute(tag, 'aria-label'), decode(/<title[^>]*>([^<]*)/i.exec(code)?.[1] ?? '').trim(), attribute(tag, 'class'), attribute(tag, 'id')].filter(Boolean).join(', ')
    // Icons are square. What only points at a drawing elsewhere in the page would be empty.
    if (!/<(path|polygon|rect|circle|text)\b/i.test(code) || !(w > 1.6 * h || /logo|brand|wordmark/i.test(about))) return
    page.hash = `inline-svg-${i + 1}`
    found.set(page.href, `SVG in the page, ${Math.round(w)} x ${Math.round(h)}${about ? `: ${about}` : ''}`.slice(0, 160))
  })
  const images = [...found].map(([image, about]) => ({ url: image, about }))
  const isLogo = ({ url: image, about }) => (/logo|wordmark|brand/i.test(image + about) ? 0 : 1)
  return { page: url.href, title, images: images.sort((a, b) => isLogo(a) - isLogo(b)).slice(0, 60), note: images.length ? undefined : 'No images found. The page may only show them after it runs its own code, so try another one.' }
}

/** Free photos, and logos, with their licences. */
export async function searchCommons(words, kind) {
  const query = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', generator: 'search', gsrnamespace: '6', gsrlimit: '15',
    gsrsearch: `${words} ${kind === 'logo' ? 'logo filetype:drawing' : 'filetype:bitmap'}`,
    prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '1920', iiextmetadatafilter: 'LicenseShortName|Artist|ImageDescription',
  })
  const ask = async () => JSON.parse((await download(`https://commons.wikimedia.org/w/api.php?${query}`, 'application/json', MOST_PAGE_BYTES)).body.toString('utf8'))
  let answer = await ask()
  // Often only too busy for a moment.
  for (const seconds of [1, 3, 6]) {
    if (!answer.error) break
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000))
    answer = await ask()
  }
  if (answer.error) throw new RelayError(`Wikimedia Commons cannot search right now, so try it later or look elsewhere: ${answer.error.info}`.slice(0, 200))
  const plain = (value) => decode(String(value ?? '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()
  const pages = answer.query?.pages ?? []
  return pages
    .sort((a, b) => a.index - b.index)
    .flatMap(({ title, imageinfo: [info] = [] }) => (info ? [{
      url: (kind === 'logo' ? info.url : info.thumburl ?? info.url).replace(/\?utm_.*/, ''),
      title: title.replace(/^File:/, ''),
      about: plain(info.extmetadata?.ImageDescription?.value).slice(0, 200),
      size: `${info.width} x ${info.height}`,
      licence: plain(info.extmetadata?.LicenseShortName?.value),
      author: plain(info.extmetadata?.Artist?.value).slice(0, 80),
      page: info.descriptionurl,
    }] : []))
}
