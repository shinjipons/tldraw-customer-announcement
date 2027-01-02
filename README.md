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
- **Canvas, in the middle.** The clip in 16:9 with 1:1 below it, and 9:16 next to them as tall as both, or any one shape at a time. Each of the three has its own ellipse: drag its orange handles to change it (the depth is the same for all of them), or hide them with **Ellipse controls** under Options. The other shapes, in the menu next to the sizes at the top, get theirs from those three. Drag the red playhead to scrub. The menu at the left of the timeline fits the canvas in the window, or shows a single shape at 100%, the size of its video.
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

Everything is saved in the browser you use. Nothing is uploaded, unless you let [an AI agent](#edit-with-claude) edit. The menu at the top left switches between projects.

There is no login, so projects stay in that one browser. The app asks the browser to keep them when the disk fills up, but clearing the browser's data still deletes them. To back up a project, move it to another computer or share it, open the menu next to its name and choose **Export project file**. That saves the settings, the logo and the photos as one file that ends in `.announcement`. Open it with **Import project file** in the same menu, or drop it on the Assets panel. It always adds a project, and never replaces one.

Several sizes download as one zip, with a folder named like `2027-01-02_tldraw_walter-p-moore`. Each file in it has the same name, with the size at the end. A single size downloads as an MP4. Every size is exported once, ready for the web: about 5 MB for 16:9 in full HD, and it looks the same as the original. The settings are at the top of `src/lib/exportClip.ts`. Exporting needs a recent Chrome, Edge or Safari. Motion blur is off by default, because it makes exporting many times slower.

## Put it online

`npm run build` makes a folder of plain files, `dist`. Any web host can serve it, also from a subfolder. On Vercel, import the repository and keep the settings that it suggests.

Only the AI agent needs more: the functions in `api/`, which Vercel runs by itself, and a Redis store, which you add from the Vercel Marketplace. It has to set `REDIS_URL` (or `KV_URL`) for the project. Without these, everything else works, and the app says that Claude cannot connect. Claude has to reach the app without signing in, so use an address without Vercel's deployment protection.

After the first visit the app also works without internet, as long as it is served over HTTPS or from `localhost`.

## Edit with Claude

The app can be edited by Claude, or any other agent that supports connectors (remote MCP servers). There is nothing to install.

1. Once: in Claude, open Connectors, press **Add**, choose a custom connector, and paste the address that the app shows under Options, Edit with Claude. It ends in `/api/mcp`. In a Team or Enterprise plan, an owner adds it for everyone.
2. In the app, turn on **Connect to Claude**, under Options, Edit with Claude. It shows a code.
3. Give the code to Claude. It asks which company the announcement is about, and does the rest. You can also ask for a change to the open project, such as "Tilt the ellipse a little."

For a new announcement, Claude starts a project, looks for the logo as SVG and for photos of the company's work, chooses four, and lines the logo up with tldraw:

- The logo bounds go from the cap height to the baseline of the name.
- The logo size balances with tldraw. The app calculates it, and Claude corrects it by eye.
- Shift Y puts the middle of the bounds halfway between the baseline and the x-height of tldraw.

Every new project from Claude also gets its own ellipse. The app picks one that fills the frame in every shape, keeps tldraw visible and the clicks on time, and looks unlike those of your other projects: see `src/lib/newEllipse.ts`.

The steps are in `server/guide.js`. Claude says where each photo came from. Check that you may use them before you publish the video.

The code works once, for one chat, and for 10 minutes. After that the app shows another one. The chat can only edit the open project in that browser tab, or start a new one, until you turn the agent off, close the tab, or ask for nothing for 30 minutes. The round arrow next to **Claude is connected** gives a new code for another chat, and disconnects the current one.

The agent can start a project, read the clip, add logos and photos from the web, choose them, change the logo bounds and the options, and look at frames. It cannot see your computer, so upload your own files in the app. It cannot delete or export anything. Each of its changes is one step to undo.

While the agent is on, the clip's settings and the pictures that it asks for pass through the server that hosts the app. Messages wait there for a minute at most and are then deleted. There are no accounts, and projects stay in the browser. The server also gets the logos and photos from the web, and searches Wikimedia Commons, when a connected agent asks for it. It only reaches public websites, and only passes on images up to 2.8 MB.

**How it works.** `api/` holds two small functions, one for the agent and one for the app, and `server/` holds what they do. They pass messages through a Redis store.

**On your computer.** `npm run dev` and `npm run preview` run the functions too, without Redis. Claude Code finds the connection by itself through [.mcp.json](.mcp.json) while `npm run dev` runs. The Claude app cannot reach an address on your computer, so it needs the online version.

## The clip

The clip is made with [Remotion](https://remotion.dev) and lives in `remotion/`. `npm run studio` opens it in Remotion Studio, where the timing and keyframes can be edited. The settings that Studio saves are where every new project starts. `npm run option-clips` makes the small clips in the Options panel again, after a change to how the clip looks.

- `shots.ts` holds the layout of every shape, `timeline.ts` the timing, and `customers.ts` the sample customers.
- `public/` holds the photos and sounds. See the CREDITS files there for licences.

Remotion is free for individuals and companies of up to three people. Larger companies need [a licence](https://remotion.dev/license). Put its key in `VITE_REMOTION_LICENSE_KEY` when you build. Remotion counts exports: after each one, the browser sends the app's address to Remotion, but nothing from the clip. Without internet that is skipped.
