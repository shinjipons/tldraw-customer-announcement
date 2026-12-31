#!/usr/bin/env node
/**
 * Lets an AI agent edit the announcement that is open in the app, over the Model Context Protocol.
 * The agent starts this program. The app connects to it once "Let an AI agent edit" is on.
 *
 * ANNOUNCEMENTS_ORIGIN: address of a hosted app that may connect, such as https://example.vercel.app.
 * Apps on this computer can always connect.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { readFile, stat } from 'node:fs/promises'
import { basename, extname } from 'node:path'
import { WebSocketServer } from 'ws'
import { z } from 'zod'

const PORT = 4177
const TYPES = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }
const MAX_FILE = 25 * 1024 * 1024
const hosted = (process.env.ANNOUNCEMENTS_ORIGIN ?? '').split(',').map((origin) => origin.trim().replace(/\/$/, '')).filter(Boolean)

/** Browsers always send the true address of the page, so other websites cannot pose as the app. */
const allowed = (origin = '') => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || hosted.includes(origin)

let app = null
let problem = null
let count = 0
const waiting = new Map()

function listen() {
  problem = null
  const server = new WebSocketServer({ host: '127.0.0.1', port: PORT, maxPayload: 100 * 1024 * 1024, verifyClient: ({ origin }) => allowed(origin) })
  server.on('error', (error) => {
    problem = error.code === 'EADDRINUSE' ? `Port ${PORT} is taken, probably by another agent that is connected to the app. Close that one first.` : error.message
    setTimeout(listen, 3000).unref()
  })
  server.on('connection', (socket) => {
    // The tab that connected last is the one to edit.
    app = socket
    socket.on('message', (data) => {
      const { id, result, error } = JSON.parse(String(data))
      const request = waiting.get(id)
      if (!request) return
      waiting.delete(id)
      clearTimeout(request.timer)
      if (error) request.reject(new Error(error))
      else request.resolve(result)
    })
    socket.on('close', () => {
      if (app === socket) app = null
    })
  })
}

function ask(method, params = {}) {
  return new Promise((resolve, reject) => {
    if (!app) return reject(new Error(problem ?? 'The app is not connected. Ask the user to open it and turn on "Let an AI agent edit" under Options, AI agent.'))
    const id = ++count
    const timer = setTimeout(() => {
      waiting.delete(id)
      reject(new Error('The app did not answer in time. Its tab may be in the background.'))
    }, 60_000)
    waiting.set(id, { resolve, reject, timer })
    app.send(JSON.stringify({ id, method, params }))
  })
}

const text = (value) => ({ content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] })
const server = new McpServer({ name: 'customer-announcements', version: '1.0.0' })

server.registerTool('get_clip', {
  description: 'The project that is open in the app: its name and folder, customer name, logo, four photos, all options, and a JSON schema with the allowed values of every option. Call this first.',
  inputSchema: {},
  annotations: { readOnlyHint: true },
}, async () => text(await ask('get_clip')))

server.registerTool('list_assets', {
  description: 'Photos and logos that can be used, with their ids.',
  inputSchema: { folder: z.string().optional().describe('Every project has its own folder: see folder in get_clip. walter-p-moore and sample-logos hold samples.') },
  annotations: { readOnlyHint: true },
}, async (input) => text(await ask('list_assets', input)))

server.registerTool('add_files', {
  description: 'Adds photos (JPG, PNG or WebP) or logos (SVG) from this computer to the folder of the open project, and returns their ids. This does not put them in the clip: use set_photos or set_logo for that.',
  inputSchema: { paths: z.array(z.string()).min(1).max(12).describe('Absolute paths') },
}, async ({ paths }) => {
  const files = await Promise.all(paths.map(async (path) => {
    const type = TYPES[extname(path).toLowerCase()]
    if (!type) throw new Error(`${basename(path)} is not an SVG, PNG, JPG or WebP file.`)
    if ((await stat(path)).size > MAX_FILE) throw new Error(`${basename(path)} is larger than 25 MB.`)
    return { name: basename(path), type, data: (await readFile(path)).toString('base64') }
  }))
  return text(await ask('add_files', { files }))
})

server.registerTool('add_logo_svg', {
  description: 'Adds a logo from SVG code to the app, and returns its id. Use set_logo to put it in the clip.',
  inputSchema: { name: z.string().max(80), svg: z.string().max(2_000_000) },
}, async ({ name, svg }) => text(await ask('add_files', { files: [{ name: `${name.replace(/[\\/]/g, '-')}.svg`, type: 'image/svg+xml', data: Buffer.from(svg).toString('base64') }] })))

server.registerTool('set_photos', {
  description: 'Chooses the four photos of the clip, by id. The second one grows to cover the canvas and holds the message. null leaves a place empty.',
  inputSchema: { photos: z.array(z.string().nullable()).length(4) },
}, async (input) => text(await ask('set_photos', input)))

server.registerTool('set_logo', {
  description: 'Chooses the customer logo of the clip, by id.',
  inputSchema: { logo: z.string() },
}, async (input) => text(await ask('set_logo', input)))

server.registerTool('view_logo', {
  description: 'A picture of the clip\'s customer logo, with a scale from 0 to 1 across and down it. A blue box shows its main part, if that was marked. Look at it before set_logo_part.',
  inputSchema: {},
  annotations: { readOnlyHint: true },
}, async () => {
  const { png, part } = await ask('view_logo')
  return { content: [{ type: 'image', data: png, mimeType: 'image/png' }, { type: 'text', text: part ? `Main part: ${JSON.stringify(part)}` : 'No main part is marked, so the clip uses the whole logo.' }] }
})

server.registerTool('set_logo_part', {
  description: 'Marks the main part of the customer logo with a box. The clip centres and sizes the logo by that part, and the whole logo still shows. Use it when a logo looks off-centre next to tldraw, for example because of a tagline, a flourish or a small symbol to one side: put the box around the name. x and y are the left top corner. All values go from 0 to 1 across and down the logo, as in view_logo. null uses the whole logo again. Check the result with preview at 5.6 and 7 seconds. Choosing another logo removes the box.',
  inputSchema: { part: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), w: z.number().min(0.03).max(1), h: z.number().min(0.03).max(1) }).nullable() },
}, async (input) => text(await ask('set_logo_part', input)))

server.registerTool('update_clip', {
  description: 'Changes the project name, the customer name, the logo size, how far the logo is moved down, or any options from get_clip, such as checkboxes, cursor names, the message and the ellipse. Send only what changes. Nested options can be partial too: {"ellipses": {"1:1": {"rotation": 5}}}. 16:9, 1:1 and 9:16 each have their own ellipse, and the ellipses of the other shapes are interpolated from those. The depth is the same for all of them: changing it for one changes it for every shape.',
  inputSchema: {
    projectName: z.string().min(1).max(80).optional().describe('Only for the list of projects'),
    customerName: z.string().max(80).optional().describe('Names the folder, the exported files, and cursors without a name of their own'),
    logoSize: z.number().min(0.6).max(1.1).optional().describe('1 fills the space that a logo gets'),
    logoShiftY: z.number().min(-0.5).max(0.5).optional().describe('Moves the customer logo down where it is beside tldraw (16:9, 1.91:1 and 4:3), or up when negative, as a share of the height of the tldraw logo. The other shapes stack the logos and ignore it. Choosing another logo sets it back to 0'),
    options: z.record(z.string(), z.unknown()).optional(),
  },
}, async (input) => text(await ask('update_clip', input)))

server.registerTool('preview', {
  description: 'A picture of the clip at one moment. Useful moments: 1.9 the photos appear, 3 the large photo with the message, 4.5 the row of photos, 5.6 the customer logo, 7 both logos.',
  inputSchema: { seconds: z.number().min(0).max(8), shape: z.enum(['16:9', '1.91:1', '4:3', '1:1', '4:5', '9:16']).optional() },
  annotations: { readOnlyHint: true },
}, async (input) => ({ content: [{ type: 'image', data: (await ask('preview', input)).png, mimeType: 'image/png' }] }))

listen()
await server.connect(new StdioServerTransport())
// The agent has closed, so there is nothing left to do.
process.stdin.on('close', () => process.exit(0))
