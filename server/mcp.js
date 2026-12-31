import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { z } from 'zod'
import { GUIDE } from './guide.js'
import { RelayError } from './relay.js'
import { getImage, imagesOnPage, searchCommons } from './web.js'

const text = (value) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] })
const session = z.string().describe('The session from connect')
const LOOK = { readOnlyHint: true, openWorldHint: false }
const LOOK_ONLINE = { readOnlyHint: true, openWorldHint: true }
const EDIT = { readOnlyHint: false, destructiveHint: false, openWorldHint: false }
const GET = { readOnlyHint: false, destructiveHint: false, openWorldHint: true }

/** What an AI agent can do, over the Model Context Protocol. The app does the work: see src/lib/agent.ts. */
function createServer(relay) {
  const server = new McpServer({ name: 'customer-announcements', title: 'Customer announcements', version: '3.0.0' }, {
    instructions: 'Makes and edits the customer announcement video that the user has open in their browser. First ask the user for the code that the app shows under Options, Edit with Claude, unless they gave it, and use connect. Give the session you get to every other tool. Never show the session to the user. connect also returns a guide: follow it. For a new announcement, ask which company it is about, and then find the logo and the photos yourself. After a change, look at it with preview.',
  })
  /** A tool that passes its input on to the app. */
  const tool = (name, { description, input = {}, annotations }, run) =>
    server.registerTool(name, { description, inputSchema: { session, ...input }, annotations }, async ({ session: agent, ...rest }) => run((method, params) => guard(() => relay.ask(agent, method, params)), rest))
  const passOn = (name, options) => tool(name, options, async (ask, input) => text(await ask(name, input)))

  /** A tool that gets something from the web first. */
  const online = (name, { description, input, annotations }, run) =>
    server.registerTool(name, { description, inputSchema: { session, ...input }, annotations }, async ({ session: agent, ...rest }) => guard(() => run(rest, (count) => relay.allowDownloads(agent, count), (method, params) => relay.ask(agent, method, params))))

  server.registerPrompt('new_announcement', {
    title: 'New announcement',
    description: 'Makes an announcement for a customer: finds the logo and the photos, and lines everything up.',
    argsSchema: { company: z.string().optional().describe('The company it is about'), code: z.string().optional().describe('The code that the app shows') },
  }, ({ company, code }) => ({ messages: [{ role: 'user', content: { type: 'text', text: `Make a new customer announcement${company ? ` about ${company}` : ''}.${code ? ` The code is ${code}.` : ''}` } }] }))

  server.registerTool('connect', {
    description: 'Connects to the app that the user has open, with the code it shows under Options, Edit with Claude. The code works once and for 10 minutes. Returns the session that every other tool needs, and a guide to follow.',
    inputSchema: { code: z.string().max(40).describe('Eight letters and numbers, such as K7M2-9QXP') },
    annotations: EDIT,
  }, async ({ code }) => {
    const key = await guard(() => relay.pair(code))
    return { content: [{ type: 'text', text: JSON.stringify({ session: key }) }, { type: 'text', text: GUIDE }] }
  })

  passOn('get_clip', {
    description: 'The project that is open in the app: its name and folder, customer name, logo, four photos, all options, and a JSON schema with the allowed values of every option. Call this before you change a project that is already there.',
    annotations: LOOK,
  })
  passOn('start_project', {
    description: 'Makes a new, empty project for a customer, with a folder of its own, and opens it in the app. It gets an ellipse of its own too, which fills the frame. The other projects stay as they are. First ask the user which company it is about.',
    input: { company: z.string().min(1).max(80).describe('The name as the company writes it') },
    annotations: EDIT,
  })
  passOn('list_assets', {
    description: 'Photos and logos that can be used, with their ids. To add photos from their computer, the user uploads them in the app, in the Assets panel.',
    input: { folder: z.string().optional().describe('Every project has its own folder: see folder in get_clip. walter-p-moore and sample-logos hold samples.') },
    annotations: LOOK,
  })
  passOn('new_ellipse', {
    description: 'Gives the open project another ellipse for the photos to travel along, in every shape. It fills the frame, keeps tldraw visible and the clicks on time, and looks unlike the ellipses of the other projects. start_project already does this, so use it only when the user wants another one. For an exact wish, change options.ellipses with update_clip.',
    annotations: EDIT,
  })
  online('images_on_page', {
    description: 'The addresses of the images on a web page, logos first, also of SVG drawings that are part of the page itself. Use it on the website, press page or news of the company, to find its logo and photos for add_logo and add_photos.',
    input: { page: z.string().max(2000).describe('The address of the page') },
    annotations: LOOK_ONLINE,
  }, async ({ page }, allow) => {
    await allow(1)
    return text(await imagesOnPage(page))
  })
  online('search_commons', {
    description: 'Searches Wikimedia Commons for logos as SVG, or for photos that are free to use. Returns the address, licence and author of each. Use few words, such as the name of the company, a product or a building.',
    input: { words: z.string().min(1).max(200), kind: z.enum(['logo', 'photo']) },
    annotations: LOOK_ONLINE,
  }, async ({ words, kind }, allow) => {
    await allow(1)
    return text(await searchCommons(words, kind))
  })
  online('add_logo', {
    description: 'Adds a logo from the web to the folder of the open project, and returns its id. SVG, or PNG if there is no SVG. Use set_logo to put it in the clip.',
    input: { url: z.string().max(2000).describe('The address of the file itself, or one from images_on_page or search_commons'), name: z.string().min(1).max(80) },
    annotations: GET,
  }, async ({ url, name }, allow, ask) => {
    await allow(1)
    return text(await ask('add_files', { kind: 'logo', files: [await getImage(url, name, 'logo')] }))
  })
  online('add_photos', {
    description: 'Adds photos from the web to the folder of the open project. Returns their ids, and a picture with all of them next to each other. Add a few more than you need, compare them, and use set_photos to choose four.',
    input: { photos: z.array(z.object({ url: z.string().max(2000).describe('The address of the image itself, at most 2.8 MB'), name: z.string().min(1).max(80).describe('A few words that say what it shows') })).min(1).max(8) },
    annotations: GET,
  }, async ({ photos }, allow, ask) => {
    await allow(photos.length)
    const files = await Promise.allSettled(photos.map(({ url, name }) => getImage(url, name, 'photo')))
    const added = []
    const problems = []
    for (const { value, reason } of files) {
      if (reason && !(reason instanceof RelayError)) throw reason
      if (reason) {
        problems.push(reason.message)
        continue
      }
      // One by one, because a message can only hold one large photo.
      const result = await ask('add_files', { kind: 'photo', files: [value] })
      added.push(...result.added)
      if (result.problems) problems.push(result.problems)
    }
    if (!added.length) throw new RelayError(`None of the photos could be added. ${problems.join(' ')}`)
    const { image, type, photos: shown } = await ask('view_photos', { photos: added.map(({ id }) => id) })
    return { content: [{ type: 'image', data: image, mimeType: type }, { type: 'text', text: JSON.stringify({ added: shown, problems }, null, 2) }] }
  })
  tool('view_photos', {
    description: 'A picture with these photos next to each other, by id, to choose from.',
    input: { photos: z.array(z.string()).min(1).max(12) },
    annotations: LOOK,
  }, async (ask, input) => {
    const { image, type, photos } = await ask('view_photos', input)
    return { content: [{ type: 'image', data: image, mimeType: type }, { type: 'text', text: JSON.stringify(photos, null, 2) }] }
  })
  tool('add_logo_svg', {
    description: 'Adds a logo from SVG code that the user gave to the folder of the open project, and returns its id. For a logo on the web, use add_logo. Never write the code of a logo yourself. Use set_logo to put it in the clip.',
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
    description: 'A picture of the clip\'s customer logo, with a scale from 0 to 1 across and down it. A blue box shows its main part, if that was marked. Use measure_logo and align_logo to line it up with tldraw.',
    annotations: LOOK,
  }, async (ask) => {
    const { image, type, part } = await ask('view_logo')
    return { content: [{ type: 'image', data: image, mimeType: type }, { type: 'text', text: part ? `Main part: ${JSON.stringify(part)}` : 'No main part is marked, so the clip uses the whole logo.' }] }
  })
  tool('measure_logo', {
    description: 'Finds the separate letters and shapes of the customer logo, and returns a picture with a number on each. Use it before align_logo.',
    annotations: LOOK,
  }, async (ask) => {
    const { warning, image, type, shapes } = await ask('measure_logo')
    return { content: [{ type: 'image', data: image, mimeType: type }, { type: 'text', text: JSON.stringify({ warning, shapes }) }] }
  })
  passOn('align_logo', {
    description: 'Lines up the customer logo with tldraw, by its letters. The box around its main part goes from the cap height to the baseline of the name, the size balances with tldraw, and the middle of the box goes halfway between the baseline and the x-height of tldraw. Use it after every set_logo. Then look at preview at 7 seconds, and correct logoSize by eye with update_clip. If the letters are joined, or stand inside a shape, use set_logo_part instead, and update_clip with logoShiftY 0.088.',
    input: {
      top: z.number().int().min(1).describe('The number of a letter in measure_logo that is as tall as the capitals: a flat capital such as E, H, L, R or T, not a round one such as O or C. Without capitals, a tall letter such as d, h or l. It must stand on the baseline, so never g, j, p, q or y'),
      bottom: z.number().int().min(1).optional().describe('Only for a name on several lines: a flat letter that stands on the baseline of the last line'),
      lowLettersOnly: z.boolean().optional().describe('True when the name has no capitals and no tall letters, such as "runway"'),
    },
    annotations: EDIT,
  })
  passOn('set_logo_part', {
    description: 'For logos that align_logo cannot do. Marks the main part of the customer logo with a box. The clip centres and sizes the logo by that part, and the whole logo still shows. Use it when a logo looks off-centre next to tldraw, for example because of a tagline, a flourish or a small symbol to one side: put the box around the name. x and y are the left top corner. All values go from 0 to 1 across and down the logo, as in view_logo. null uses the whole logo again. Check the result with preview at 5.6 and 7 seconds. Choosing another logo removes the box.',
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
