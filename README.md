# Customer announcement (design engineer take-home)

## Task

Hey, this is Steve. I'd like you to work on a new design for tldraw's customer announcement media assets.

There are two tasks here:

First, I want you to come up with the design itself. It should be a looping 8-second video that reveals the customer's logo. You can view our past announcements and tweets at https://x.com/tldraw (or search `from:tldraw customer` on X). Do your best to grok the brand and the vibe... but feel free to deviate from prior designs, use your own design taste, and come up with something better. It must loop seamlessly and export as MP4 at common social media sizes (16:9, 1:1, 4:3).

Second, I want you to create a new application that our sales and marketing team can use independently to produce these assets in the future. Logos come in all sorts of shapes and sizes, so your design will have to have some flex to it. The application should let a user make any adjustments needed to dial in the design for a given asset.

I took a shot at a prototype with Claude. If it helps, you can check out my prompt in [one-shot-prompt.md](one-shot-prompt.md).

Use my prototype as the starting point and deliver the finished prototype for review. Fork this repo, commit your work, and put the result online somewhere (e.g. Vercel). Send us the link to your fork and the preview so that we can review (steve@tldraw.com or andreas@tldraw.com).

Good luck!

## The app

```sh
npm install
npm run dev
```

Open the address it prints. Changes to the code show up straight away.

- **Assets, on the left.** Every project is named after its customer and has a folder of its own, next to the samples. Upload an SVG logo and at least four photos to it, or drop them on the panel. Click a photo to use it, or drag it onto one of the four places at the bottom. Drag those to reorder them, or point at one to swap or remove it. The second photo is the large one with the message. Drag the line between the folders and the files to give either more room.
- **Trash.** Point at a customer's folder and open the menu that takes the place of its number to delete it. The folder, its files and its project move to the Trash, below the other folders, and so do photos and logos that you delete one by one. Restore them there, or delete them for good. The Trash never empties itself.
- **A logo that looks off-centre.** Point at the logo at the bottom of the Assets panel and press **Change bounds**, or use **Change logo bounds** under Options, Customer. Then draw a box around the part that matters, such as the name without its tagline. The clip then centres and sizes the logo by that box. **Shift Y** moves the logo up or down next to tldraw. It only applies to the shapes with the logos side by side: 16:9, 1.91:1 and 4:3.
- **Canvas, in the middle.** The clip in 16:9, with 1:1 and 9:16 below it at the same scale, or any one shape at a time. Each of the three has its own ellipse: drag its orange handles to change it (the depth is the same for all of them), or hide them with **Ellipse controls** under Options. The other shapes, behind **Interpolated** at the top, get theirs from those three. Drag the red playhead to scrub. The menu at the left of the timeline fits the canvas in the window, or shows a single shape at 100%, the size of its video.
- **Options, on the right.** The customer's name, checkboxes with small clips that show what they do (point at one to see on the timeline when it happens), and sliders for details such as the border radius of the photos. Drag a slider from anywhere on it, with Shift for small changes, or click it to type a number. Choose the sizes and press Export for the MP4s.

| Key | What it does |
| --- | --- |
| Space | Play or pause |
| Ctrl+Z | Undo the last edit of the open project. To bring back something you deleted, open the Trash. |
| Ctrl+Shift+Z or Ctrl+Y | Redo |
| A or Home | Jump to the first frame |
| Left and right arrow | Move one frame |
| M | Sound on or off |
| L | Loop on or off |
| G | Guides on or off, such as the Instagram safe zones on 9:16 |
| E | Ellipse controls on or off |

Everything is saved in the browser you use, and nothing is uploaded. The menu at the top left switches between projects.

Exporting needs a recent Chrome, Edge or Safari. Motion blur is off by default, because it makes exporting many times slower.

## Put it online

`npm run build` makes a folder of plain files, `dist`. Any web host can serve it, also from a subfolder. There is no server and nothing to configure. On Vercel, import the repository and keep the settings that it suggests.

After the first visit the app also works without internet, as long as it is served over HTTPS or from `localhost`.

## Let an AI agent edit

The app can be edited by Claude, or any other agent that supports the Model Context Protocol (MCP).

1. Run `npm install` in this folder. Claude Code finds the connection by itself through [.mcp.json](.mcp.json). For other agents, add the command `node` with the full path to `mcp/server.mjs`.
2. Open the app, and turn on **Let an AI agent edit** under Options, AI agent.
3. Ask for a change, such as "Use the Replit logo, tilt the ellipse a little and show me the end of the clip."

The agent can read the clip, add photos and logos from your computer, choose them, change the logo bounds and the options, and look at frames. It cannot delete or export anything. The connection stays on your computer.

A hosted app may only connect if you allow its address. Set `ANNOUNCEMENTS_ORIGIN` for the MCP server, for example to `https://your-app.vercel.app`. The browser may ask for permission to reach your computer. Safari does not allow this connection, so use Chrome or Edge.

## The clip

The clip is made with [Remotion](https://remotion.dev) and lives in `remotion/`. `npm run studio` opens it in Remotion Studio, where the timing and keyframes can be edited. The settings that Studio saves are where every new project starts. `npm run option-clips` makes the small clips in the Options panel again, after a change to how the clip looks.

- `shots.ts` holds the layout of every shape, `timeline.ts` the timing, and `customers.ts` the sample customers.
- `public/` holds the photos and sounds. See the CREDITS files there for licences.

Remotion is free for individuals and companies of up to three people. Larger companies need [a licence](https://remotion.dev/license). Put its key in `VITE_REMOTION_LICENSE_KEY` when you build. Remotion counts exports: after each one, the browser sends the app's address to Remotion, but nothing from the clip. Without internet that is skipped.
