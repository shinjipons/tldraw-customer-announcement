# Made on the canvas

A looping 8-second video that announces a new tldraw customer, and an editor that lets the sales and marketing team make the next one on their own.

**[Open the editor](https://tldraw-customer-announcement.shinjipons.com)** in a recent Chrome, Edge or Safari. There is nothing to install and no login. It opens with a sample customer.

![The clip: cursors draw frames around the tldraw logo, photos fill them, and the customer's logo appears](docs/clip.gif)

## The idea

tldraw is a place where people make things together, so the announcement is made on the canvas too. It reads as one sentence: **tldraw, welcomes, Walter P Moore.**

| Seconds | What happens |
| --- | --- |
| 0 to 1.8 | The tldraw logo sits on the dotted grid. Three cursors come in and draw a frame each. |
| 1.8 to 2.4 | Blocks of color sweep the customer's photos into the frames. Their shapes come from the semicolon tile, and their colors from the cursors. |
| 2.4 to 3.5 | A hand throws one photo over the logo, with the message on it. |
| 3.5 to 4.6 | The photos speed up along their ellipse and drop into a row, each with a click. |
| 4.6 to 5.5 | They are swept away and show the customer's logo. A ripple runs through the grid. |
| 5.8 to 8 | The two logos meet. Then tldraw returns to where it started, so the clip loops without a cut. |

## How it meets the brief

| The brief | This version |
| --- | --- |
| A looping 8-second video that reveals the customer's logo | The last frame leads into the first. |
| MP4 at common social sizes | 16:9, 1:1 and 4:3, and also 1.91:1, 4:5 and 9:16. Each shape has its own layout instead of a crop. |
| Logos in all shapes and sizes | Draw a box around the part of the logo that matters, and the clip sizes and centers it by that. |
| Any adjustments needed to dial in the design | Every option has limits that keep the clip on brand. Each effect has a small preview of what it does. |
| Used independently by sales and marketing | A logo and four photos make a finished clip. [Claude](#edit-with-claude) can also set one up from a company's name. |

The original task is in [tldraw's repository](https://github.com/tldraw/customer-announcement), and Steve's first prompt is in [one-shot-prompt.md](one-shot-prompt.md).

## Make an announcement

![The editor, with the files on the left, the clip in three shapes in the middle, and the options on the right](docs/editor.jpg)

1. Open the menu at the top left, choose **New project**, and type the customer's name.
2. Drop an SVG logo and at least four photos on the left panel, and click them to use them. The second photo is the large one with the message.
3. If the logo looks too small or off-center, use **Change logo bounds** under Options, Customer.
4. Press **Randomize ellipse** under Options, Ellipse controls, to give the customer a path of their own.
5. Choose the sizes and press **Export**.

### Files

- Drag photos onto the four places at the bottom left to use them, and drag those to reorder them.
- Deleted files and projects go to the **Trash**. Restore them there, or delete them for good. It never empties itself.
- Everything is saved in the browser you use, and nothing is uploaded unless you connect Claude. Clearing the browser's data deletes your projects.
- To back up, move or share a project, choose **Export project file** in the menu next to its name. Open that `.announcement` file with **Import project file**, or drop it on the left panel. It always adds a project, and never replaces one.

### Canvas

- It shows 16:9, 1:1 and 9:16 together, or any one shape. The other shapes are in the menu next to the sizes.
- Each of those three has an ellipse of its own, with orange handles to drag. The other shapes follow from them.
- Drag the red playhead to scrub.

### Options

- **Shift Y** moves the customer's logo up or down next to tldraw, in the shapes that show the logos side by side.
- Drag a slider from anywhere on it, or click it to type a number. Hold Shift for small changes.
- Point at an effect to see on the timeline when it happens.

### Export

- Several sizes download as one zip, with names like `2027-01-02_tldraw_walter-p-moore_16x9.mp4`. One size downloads as an MP4.
- A 16:9 video in full HD is about 5 MB.
- Motion blur is off by default, because it makes the export 18 times longer.

### Keys

| Key | What it does |
| --- | --- |
| Space | Play or pause |
| A or Home | Go to the first frame |
| Left and right arrow | Move one frame |
| M | Sound on or off |
| L | Loop on or off |
| E | Ellipse controls on or off |
| G | Guides on or off, such as the Instagram safe zones on 9:16 |
| Ctrl+Z (⌘Z on a Mac) | Undo the last edit of the open project |
| Ctrl+Shift+Z (⌘⇧Z) or Ctrl+Y | Redo |

## Edit with Claude

Claude, or any other agent that supports remote MCP servers, can edit the open project.

1. Once: in Claude, open Connectors, press **Add**, choose a custom connector, and paste the address that the app shows under Options, Edit with Claude. In a Team or Enterprise plan, an owner does this for everyone.
2. In the app, turn on **Connect to Claude**, and paste the code it shows into a chat. The dot in the section's title turns green when Claude is connected.
3. Name the company, or ask for a change, such as "Tilt the ellipse a little."

For a new announcement, Claude starts a project, finds the logo and photos on the web, lines the logo up with tldraw, and gives the project its own ellipse. It says where each photo came from. **Check that you may use them before you publish the video.**

**What it can't do.** Claude cannot delete or export anything, or see the files on your computer. Each of its changes is one step to undo.

**The code.** It works once, for one chat, and for 10 minutes. The connection ends when you turn it off, close the tab, or ask for nothing for 30 minutes. The round arrow in the section gives a code for another chat, and disconnects the current one.

**Privacy.** While Claude is connected, the clip's settings and the pictures it asks for pass through the server that hosts the app. Messages wait there for a minute at most, and are then deleted.

## Run it yourself

```sh
npm install
npm run dev
```

Open the address it prints. Claude Code finds the connection by itself through [.mcp.json](.mcp.json) while this runs. The Claude app needs the online version, because it cannot reach your computer.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the editor |
| `npm run build` | Makes the files to put online, in `dist` |
| `npm run studio` | Opens the clip in Remotion Studio, to edit its timing and where every new project starts |
| `npm run option-clips` | Makes the small previews of the effects again, after a change to how the clip looks |

### Put it online

Any web host can serve `dist`. On Vercel, import the repository and keep the settings it suggests. After the first visit, the app also works without internet.

Only Claude needs more: the functions in `api/`, which Vercel runs by itself, and a Redis store from the Vercel Marketplace that sets `REDIS_URL` or `KV_URL`. Use an address without Vercel's deployment protection, because Claude has to reach it without signing in. Without all this, the rest still works.

## How it's built

The clip is a [Remotion](https://remotion.dev) composition in React. The editor previews and exports that same composition, in the browser.

| Folder | What is in it |
| --- | --- |
| `remotion/` | The clip. `timeline.ts` holds the timing, and `shots.ts` the layout of every shape. |
| `src/` | The editor. The export settings are at the top of `lib/exportClip.ts`. |
| `api/`, `server/` | The connection to Claude. The steps that it follows are in `server/guide.js`. |
| `remotion/public/` | Photos and sounds |

## Licenses

- **Photos and sounds:** see the credits for the [sounds](remotion/public/sounds/CREDITS.md), and for the photos of [Walter P Moore](remotion/public/customers/walter-p-moore/CREDITS.md). The photos are stand-ins. Replace them with images from the customer before you publish.
- **Remotion:** free for individuals and companies of up to three people. Larger companies need [a license](https://remotion.dev/license). Put its key in `VITE_REMOTION_LICENSE_KEY` when you build. After each export, the browser sends the app's address to Remotion, but nothing from the clip.
