import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { z } from 'zod'
import { RelayError } from './relay.js'

const text = (value) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] })
const session = z.string().describe('The session from connect')
const LOOK = { readOnlyHint: true, openWorldHint: false }
const EDIT = { readOnlyHint: false, destructiveHint: false, openWorldHint: false }

/** What an AI agent can do, over the Model Context Protocol. The app does the work: see src/lib/agent.ts. */
function createServer(relay) {
  const server = new McpServer({ name: 'customer-announcements', title: 'Customer announcements', version: '2.0.0' }, {
    instructions: 'Edits the customer announcement video that the user has open in their browser. First ask the user for the code that the app shows under Options, AI agent, unless they gave it, and use connect. Give the session you get to every other tool. Never show the session to the user. Then call get_clip. After a change, look at it with preview.',
  })
  /** A tool that passes its input on to the app. */
  const tool = (name, { description, input = {}, annotations }, run) =>
    server.registerTool(name, { description, inputSchema: { session, ...input }, annotations }, async ({ session: agent, ...rest }) => run((method, params) => guard(() => relay.ask(agent, method, params)), rest))
  const passOn = (name, options) => tool(name, options, async (ask, input) => text(await ask(name, input)))

  server.registerTool('connect', {
    description: 'Connects to the app that the user has open, with the code it shows under Options, AI agent. The code works once and for 10 minutes. Returns the session that every other tool needs.',
    inputSchema: { code: z.string().max(40).describe('Eight letters and numbers, such as K7M2-9QXP') },
    annotations: EDIT,
  }, async ({ code }) => text({ session: await guard(() => relay.pair(code)) }))

  passOn('get_clip', {
    description: 'The project that is open in the app: its name and folder, customer name, logo, four photos, all options, and a JSON schema with the allowed values of every option. Call this first.',
    annotations: LOOK,
  })
  passOn('list_assets', {
    description: 'Photos and logos that can be used, with their ids. To add photos from their computer, the user uploads them in the app, in the Assets panel.',
    input: { folder: z.string().optional().describe('Every project has its own folder: see folder in get_clip. walter-p-moore and sample-logos hold samples.') },
    annotations: LOOK,
  })
  tool('add_logo_svg', {
    description: 'Adds a logo from SVG code to the folder of the open project, and returns its id. Use set_logo to put it in the clip.',
    input: { name: z.string().min(1).max(80), svg: z.string().max(1_000_000) },
    annotations: EDIT,
  }, async (ask, { name, svg }) => text(await ask('add_files', { files: [{ name: `${name.replace(/[\\/]/g, '-')}.svg`, type: 'image/svg+xml', data: Buffer.from(svg).toString('base64') }] })))
  passOn('set_photos', {
    description: 'Chooses the four photos of the clip, by id. The second one grows to cover the canvas and holds the message. null leaves a place empty.',
    input: { photos: z.array(z.string().nullable()).length(4) },
    annotations: EDIT,
  })
  passOn('set_logo', {
    description: 'Chooses the customer logo of the clip, by id.',
    input: { logo: z.string() },
    annotations: EDIT,
  })
  tool('view_logo', {
    description: 'A picture of the clip\'s customer logo, with a scale from 0 to 1 across and down it. A blue box shows its main part, if that was marked. Look at it before set_logo_part.',
    annotations: LOOK,
  }, async (ask) => {
    const { image, type, part } = await ask('view_logo')
    return { content: [{ type: 'image', data: image, mimeType: type }, { type: 'text', text: part ? `Main part: ${JSON.stringify(part)}` : 'No main part is marked, so the clip uses the whole logo.' }] }
  })
  passOn('set_logo_part', {
    description: 'Marks the main part of the customer logo with a box. The clip centres and sizes the logo by that part, and the whole logo still shows. Use it when a logo looks off-centre next to tldraw, for example because of a tagline, a flourish or a small symbol to one side: put the box around the name. x and y are the left top corner. All values go from 0 to 1 across and down the logo, as in view_logo. null uses the whole logo again. Check the result with preview at 5.6 and 7 seconds. Choosing another logo removes the box.',
    input: { part: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), w: z.number().min(0.03).max(1), h: z.number().min(0.03).max(1) }).nullable() },
    annotations: EDIT,
  })
  passOn('update_clip', {
    description: 'Changes the project name, the customer name, the logo size, how far the logo is moved down, or any options from get_clip, such as checkboxes, cursor names, the message and the ellipse. Send only what changes. Nested options can be partial too: {"ellipses": {"1:1": {"rotation": 5}}}. 16:9, 1:1 and 9:16 each have their own ellipse, and the ellipses of the other shapes are interpolated from those. The depth is the same for all of them: changing it for one changes it for every shape.',
    input: {
      projectName: z.string().min(1).max(80).optional().describe('Only for the list of projects'),
      customerName: z.string().max(80).optional().describe('Names the folder, the exported files, and cursors without a name of their own'),
      logoSize: z.number().min(0.6).max(1.1).optional().describe('1 fills the space that a logo gets'),
      logoShiftY: z.number().min(-0.5).max(0.5).optional().describe('Moves the customer logo down where it is beside tldraw (16:9, 1.91:1 and 4:3), or up when negative, as a share of the height of the tldraw logo. The other shapes stack the logos and ignore it. Choosing another logo sets it back to 0'),
      options: z.record(z.string(), z.unknown()).optional(),
    },
    annotations: EDIT,
  })
  tool('preview', {
    description: 'A picture of the clip at one moment. Useful moments: 1.9 the photos appear, 3 the large photo with the message, 4.5 the row of photos, 5.6 the customer logo, 7 both logos.',
    input: { seconds: z.number().min(0).max(8), shape: z.enum(['16:9', '1.91:1', '4:3', '1:1', '4:5', '9:16']).optional() },
    annotations: LOOK,
  }, async (ask, input) => {
    const { image, type } = await ask('preview', input)
    return { content: [{ type: 'image', data: image, mimeType: type }] }
  })
  return server
}

/** The agent only sees errors that were written for it. */
async function guard(run) {
  try {
    return await run()
  } catch (error) {
    if (error instanceof RelayError) throw error
    console.error(error)
    throw new Error('The connection to the app does not work right now. Try again in a minute.')
  }
}

/** Every request stands on its own, because each can end up at another copy of this function. */
export async function answerAgent(request, relay) {
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await createServer(relay).connect(transport)
  return transport.handleRequest(request)
}
