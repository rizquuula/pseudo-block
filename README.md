# Pseudo Block

Describe an app as a flow of connected blocks. Each block can hold a short explanation and as many requirements as you need. Follow the flow visually, then give a coding agent the same specification.

## Try the prototype

[Download index.html](https://raw.githubusercontent.com/rizquuula/pseudo-block/main/index.html) and open the saved file in a modern browser. The HTML includes the scripts, illustrations, fonts and icons. No install or server is required.

1. Click **Payment approved?** in the checkout example. Follow **No**, go back, and try **Yes**.
2. Zoom with the scroll wheel or pinch. **Overview** shows the main steps, **Flow** adds descriptions, and **Details** reveals the requirements. Switch to **Outline** for a linear view.
3. Select **Edit block** to write in plain language. Drag a block to move it or drag the background to pan.
4. Open a block’s three-dot menu to add a connected step. To connect existing blocks, select the curved line tool and click the source and destination in order.
5. Open the project menu next to the logo to start a blank flow. The browser keeps one local draft. Save a snapshot before replacing it.

## Hand off a flow

**Agent brief** lets you copy or download a Markdown specification with every block and path, regardless of zoom. Paste it into a coding agent or attach the file.

**Share** creates a snapshot containing the entire graph in the link. Anyone with the link can read it. A local file path only works where that file exists. To share across devices, serve the HTML from a static site or transfer the fragment starting with `#flow=` to another copy. Edits to a snapshot update its URL and leave the local draft untouched.

An agent given the complete link as text can URL-decode the JSON after `#flow=` and read the `blocks` and `edges` arrays. A plain HTTP request omits this fragment. Use the Markdown brief if the agent cannot read the full link or the link is too long.

## Develop

Use Node.js 24 and npm.

```sh
npm ci
npm test
npm run build
```

Edit the TypeScript, page template, styles and illustrations in `src/`. The build checks the types and generates the standalone `index.html`. Commit the rebuilt file with source changes.

The bundled Inter and Caveat fonts and Lucide icons include their license notices in the generated HTML.
