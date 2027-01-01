# Fil

Fil is a canvas for making things with AI models. Put prompts, pictures, documents and pages on it, wire them together, and run image, video, 3D, code and audio models side by side. Then open what they made in an editor and finish it by hand.

It runs on your own computer, with your own API keys. There is no account, no server of ours in the middle, and no credits: each provider bills you directly.

![A Fil canvas with a prompt wired to a page, a picture, a video, a voice and a 3D model](assets/preview.jpg)

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
git clone https://github.com/MengTo/fil.git
cd fil
npm install
npm start
```

Open [http://127.0.0.1:4747](http://127.0.0.1:4747). The first start builds the app and its database, which can take a minute or two.

You can look around before adding a key. The canvas, documents, drawing, uploads, the editors, exports and the MCP server all work without one.

To see every kind of run without a key and without spending anything, start it on pretend providers:

```bash
npm run pretend
```

### Try WebGPU cutouts in this fork

For MP4 exports, this branch can run the existing person model, edge refinement and background removal or blur on WebGPU. To try it, open Fil in Chrome and run `localStorage.setItem('fil.webgpuCuts', '1')` in the browser console before exporting. Run `localStorage.removeItem('fil.webgpuCuts')` to switch back. Neither setting changes saved edits or preview.

The experiment uses one opaque, uncropped video layer per frame, on shots of at least 72 frames that qualify for parallel masks. Custom backdrops, supplied mattes and pixel effects still use the normal compositor. If WebGPU cannot start, Fil keeps its worker path. Compare edges and blur before relying on an export: GPU sampling differs from the preview.

### Try WebGPU playback and multitrack MP4s

In Chrome's console, run `localStorage.setItem('fil.webgpuTimeline', '1')` and reload Fil. To switch back, run `localStorage.removeItem('fil.webgpuTimeline')` and reload. This experiment takes precedence over `fil.webgpuCuts` and works without it. Both are off by default.

While playing or exporting an MP4, Fil can combine up to eight layers of opaque video and still images with colour effects, film grain, keyframed movement and blur, crops, round or circular masks and multiple person cutouts. A still between two videos can stay on the GPU as it moves. Wipes, irises, pushes, slides, dissolves, zooms, blur and whip transitions use the same compositor. Fil draws colour dips, flashes, titles, shapes and captions on top. Check fine edges, blur, grain, colour and mask shadows: the GPU samples them differently.

Full-screen playback can draw directly to a WebGPU canvas up to 7680 × 4320. MP4 export offers **8K** when the browser reports HEVC support for the edit's dimensions and frame rate. For opaque, unrotated, unflipped SDR footage, Fil can import decoded frames directly into WebGPU, including scaled insets and cropped cutouts. The model sees the crop before colour effects. The GPU can blur the graded background or replace it with a solid colour, gradient or photo. Synchronized copies of a shot can share a decoder and, without a crop, a person mask. Independent tracks still need their own decoders and can repeat frames during playback. While the video editor is open, Fil defers starting new library video conversions to leave the codecs free.

For small insets from separate 8K files, also run `localStorage.setItem('fil.webgpuProxies', '1')` and reload. Leave the edit paused to let Fil make silent H.264 playback copies up to 2560 pixels on the long side. This can take longer than the video and uses the browser's media cache. Fil tries this for short SDR videos (up to 90 seconds, at least 6000 pixels on the long side) used only as insets at one third scale or less, without cropping or cutouts. Play uses copies ready at the start. Pause, scrubbing, audio and exports use the originals. Run `localStorage.removeItem('fil.webgpuProxies')` and reload to stop using copies.

For experimental temporal effects, also run `localStorage.setItem('fil.webgpuMotion', 'denoise')` and reload. Choose `denoise` to blend matching pixels from the previous frame, `shutter` for directional motion blur or `flow` to see estimated motion (red for right, green for down). **This affects playback and MP4 exports in this browser, including the diagnostic colours.** Run `localStorage.removeItem('fil.webgpuMotion')` and reload to turn it off. It doesn't change saved edits. The GPU matches small blocks of the combined video before titles. It skips the first frame after a cut or seek. Fast motion and repeating patterns can fool the matcher.

Both the editor and full screen play video on a GPU canvas underneath the titles. Pause and scrub use the usual renderer. So do plain single shots, interleaved titles, track mattes, groups with video and unsupported effects such as sharpen. The GPU accepts up to 8192 pixels per side. Cutouts that need a canvas instead of a direct decoder import are limited to 4096 pixels per side and use the usual renderer for graded background blur or photo backdrops. When Fil falls back to the usual renderer, it skips the experimental temporal effects.

## Add your keys

Open **Settings › API keys**. Each provider has a row that says what its key turns on and where to get one. Start with Anthropic: chat, planning and Fil's agents all run on Claude.

| Key                                                                                | What it turns on                                                 |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| [Anthropic](https://platform.claude.com/settings/keys)                             | Chat, planning, prompt review, the agents, and pages with Claude |
| [OpenAI](https://platform.openai.com/api-keys)                                     | GPT Image, pages with GPT, and voices                            |
| [Google](https://aistudio.google.com/apikey)                                       | Nano Banana images, Gemini video, pages and voices, Lyria music  |
| [ElevenLabs](https://elevenlabs.io/app/settings/api-keys)                          | Voices, sound effects, music, captions and translated video      |
| [fal](https://fal.ai/dashboard/keys)                                               | Finer edges on a person cut out of a video                       |
| [BytePlus](https://console.byteplus.com/ark/apiKey)                                | Seedream images and Seedance video                               |
| [Kling](https://app.klingai.com/global/dev/api-key)                                | Kling 3.0 video                                                  |
| [Higgsfield](https://cloud.higgsfield.ai/api-keys)                                 | Soul, Qwen, Wan, HappyHorse, Kling 4.0 and Grok Imagine images   |
| [xAI](https://console.x.ai)                                                        | Grok Imagine video, Grok pages, voices and captions              |
| [MiniMax](https://platform.minimax.io/user-center/basic-information/interface-key) | MiniMax video and pages                                          |
| [Ideogram](https://ideogram.ai/manage-api)                                         | Ideogram images                                                  |
| [Black Forest Labs](https://dashboard.bfl.ai)                                      | FLUX images and video                                            |
| [Magnific](https://www.magnific.com/developers/dashboard)                          | Image upscaling and cutouts                                      |
| [OpenRouter](https://openrouter.ai/settings/keys)                                  | MAI images                                                       |
| [Moonshot AI](https://platform.moonshot.ai/console/api-keys)                       | Pages with Kimi                                                  |
| [Meta](https://dev.meta.ai)                                                        | Muse images, video and pages                                     |
| [Tripo](https://platform.tripo3d.ai/api-keys)                                      | 3D models, rigs, motions, parts and textures                     |
| [Meshy](https://www.meshy.ai/settings/api)                                         | 3D models and motions                                            |
| [HeyGen](https://app.heygen.com/settings?nav=API)                                  | Talking photos                                                   |
| [Cleanvoice](https://app.cleanvoice.ai/settings)                                   | Cleaning up voice recordings                                     |
| [NVIDIA](https://build.nvidia.com/settings/api-keys)                               | Eye contact in a video                                           |

Keys can also go in a file. Copy [`.env.example`](.env.example) to `.env.local` and fill in the ones you have.

**How your keys are kept.** They are encrypted in Fil's database on your computer and used only by its server, each sent only to its own provider. The page you see gets the last four characters and nothing more. Fil takes your keys out of its answers, errors and log lines before they leave the server. Someone who can open files as you on your computer can still get at them, as with any app that stores a key. [SECURITY.md](SECURITY.md) has the details.

**What runs cost.** Fil shows an estimate in dollars before a run and keeps a list of what you ran in **Settings › Usage**. The provider's own bill is the real one, so set a spending limit with each provider too.

## What is inside

23 image, 20 video, 14 3D, 16 code and 10 audio models, from 18 providers.

- **Canvas.** Prompts, files and results are nodes you wire together. Every run is kept, so you can go back to any of them.
- **Auto.** Describe what you want and Claude plans the nodes, picks the models and shows the price first.
- **Chat.** Works on the canvas with you, with your skills and the files you point it at.
- **Design editor.** Change a page by hand: layout, type, colours, components, interactions, motion, and data for lists. Preview the whole site, then download it as plain files for any host.
- **Video editor.** A timeline with captions, transitions, motion scenes, a teleprompter, and camera and screen recording. Exports in the browser.
- **3D editor.** Put a scene together, light it, animate it, add physics, and export it as a model or as code.
- **Slides editor.** Decks with charts and motion, exported to PowerPoint or PDF.
- **An MCP server.** Claude Code, Codex and other agents can work on the same canvas, live.

## Use it from Claude Code or Codex

With Fil running:

```bash
claude mcp add --transport http --scope user fil http://127.0.0.1:4747/mcp
```

Then run `/mcp` in Claude Code, pick `fil`, and allow it in the browser. For Codex:

```bash
codex mcp add fil --url http://127.0.0.1:4747/mcp
```

You choose how much an agent may spend in a day when you allow it. An agent sees the price before anything runs. **Agents** in Fil lists what each one did, and takes its access away.

## Where your work is

Everything is in one folder, `.fil`, beside the code: the database, your files and your encrypted keys. Set `FIL_DATA` to keep it somewhere else. Copy the folder to back Fil up. Delete it to start again.

Fil has no analytics and sends nothing to its makers. It contacts:

- the providers whose keys you added, with what a run needs. Files sent to a provider stay with it for as long as its own terms say
- the web addresses you paste, import or link to
- a few public sources when you use what they're for: Google Fonts, jsDelivr, unpkg and esm.sh (fonts, and packages your pages and apps use), Google's model storage and Hugging Face (picking an object in a picture), Poly Haven (3D skies and models), Meshy (previews of its motions), GitHub (skills you install), the European Central Bank (exchange rates), and FxTwitter (an X profile or post you put in a mock-up)

## How it is made

The client is React with Vite. The server is plain Node. What makes it run anywhere is [`server/local`](server/local): a small server that speaks the parts of Supabase's API that Fil uses, with Postgres itself running inside the process ([PGlite](https://pglite.dev)), files in a folder, and live updates over a local WebSocket. The app talks to it through `supabase-js`, and the database's own access rules still decide who can read a row.

The same model list ([`server/models.js`](server/models.js)) drives the pickers, the prices, the MCP tools and the requests, so adding a model is mostly one entry there and one function in its provider's file.

[AGENTS.md](AGENTS.md) is a map of the code, for people and for coding agents.

## What is not here

This is the single-person version of Fil. It has no sign-in, so keep it on your own computer: don't put it on a public address. Teams, comments, social posting, automations and site hosting are not included.

## Contribute

Bug reports and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) says how to run the tests and what you agree to. For a security problem, please follow [SECURITY.md](SECURITY.md) rather than opening an issue.

## Licence

Fil's code is under the [GNU Affero General Public License v3.0](LICENSE). You can use, change and share it. If you give people a changed version, or let them use one over a network, you share its source with them under the same licence.

What you make with Fil is yours.

The name Fil and the cube are not part of that licence. A fork needs its own: see [TRADEMARKS.md](TRADEMARKS.md). Fonts, 3D models and packages by others keep their own licences, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
