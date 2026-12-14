import { readFileSync, writeFileSync } from "node:fs"
import { build } from "esbuild"

const read = name => readFileSync(name, "utf8")
const bundle = await build({ entryPoints: ["src/app.ts"], bundle: true, write: false, target: "es2022" })
const scripts = bundle.outputFiles[0].text
const html = read("src/page.html")
const icons = [...new Set([...html.matchAll(/data-icon="([\w-]+)"/g),
  ...scripts.matchAll(/icon\("([\w-]+)"\)/g)].map(match => match[1]))]
const symbols = icons.map(name => {
  const body = read(`node_modules/lucide-static/icons/${name}.svg`).split(/<svg[^>]*>|<\/svg>/)[1]
  return `<symbol id="i-${name}" viewBox="0 0 24 24">${body}</symbol>`
}).join("\n")

const fonts = {
  inter: "@fontsource-variable/inter/files/inter-latin-wght-normal",
  caveat: "@fontsource/caveat/files/caveat-latin-500-normal"
}
const faces = Object.entries(fonts).map(([font, path]) =>
  `@font-face{font-family:${font};font-weight:${font === "inter" ? "100 900" : "500"};src:url(data:font/woff2;base64,${readFileSync("node_modules/"+path+".woff2").toString("base64")}) format("woff2")}`
).join("\n")
const licenses = ["lucide-static", "@fontsource-variable/inter", "@fontsource/caveat"]
  .map(name => read("node_modules/"+name+"/LICENSE")).join("\n")
writeFileSync("index.html", html.replace("/* styles */", () => faces+"\n"+read("src/style.css"))
  .replace("<!-- symbols -->", () => symbols + read("src/art.svg"))
  .replace("/* bundle */", () => scripts)
  .replace("<!-- notices -->", () => "<!--\n"+licenses+"\n-->"))
