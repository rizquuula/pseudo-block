import type { Flow, Kind, Block } from "./flow"

export const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
export const escapeHTML = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;")
export const icon = (name: string) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`

const icons: Record<Kind,string> = {
  Screen:icon("monitor"), Input:icon("text-cursor-input"), Decision:icon("git-branch"),
  Success:icon("circle-check"), Error:icon("circle-x"), Action:icon("zap"),
  Data:icon("database"), Note:icon("sticky-note")
}

export function tag(b: Block) {
  return `<span class="tag">${icons[b.kind]}${b.kind}</span>`
}
export function artwork(b: Block) {
  const art = b.art ? `<svg aria-hidden="true"><use href="#${b.art}"/></svg>` : icons[b.kind]
  return `<div class="art">${art}</div>`
}
function details(b: Block) {
  return `<ul class="details">${b.details.map(line => `<li>${escapeHTML(line)}</li>`).join("")}</ul>`
}
export function renderBlocks(flow: Flow, depth: number, outline: boolean) {
  $("#canvas").hidden = outline
  $("#outline").hidden = !outline
  $("#zoom").hidden = outline
  $("#pan").hidden = outline
  $("#select").hidden = outline
  $("#canvasView").setAttribute("aria-pressed", String(!outline))
  $("#outlineView").setAttribute("aria-pressed", String(outline))
  $("#canvas").dataset.depth = String(depth)
  document.querySelectorAll("#depth button").forEach((b,i) => b.setAttribute("aria-pressed",String(i === depth)))
  const contents = flow.blocks.map(b => {
    const title = escapeHTML(b.title)
    const props = `data-kind="${b.kind}" data-id="${b.id}" tabindex="0" role="button" aria-label="Explore ${title}"`
    if (outline) {
      const paths = flow.edges.filter(e => e.from === b.id).map(e => {
        const to = flow.blocks.find(other => other.id === e.to)!
        return `<small>${escapeHTML(e.label || "Next")} → ${escapeHTML(to.title)}</small>`
      })
      return `<article ${props}><div class="row">${tag(b)}<strong>${title}</strong></div>
        ${depth > 0 ? `<p>${escapeHTML(b.text)}</p>` : ""}${depth === 2 ? details(b) : ""}${paths.join("")}</article>`
    }
    const count = b.details.length
    return `<article class="block" ${props}>
      <div class="blockhead">${tag(b)}<button class="more" aria-label="Options for ${title}">${icon("ellipsis")}</button></div>
      ${artwork(b)}
      <h2 title="${title}">${title}</h2>
      <p class="summary">${escapeHTML(b.text)}</p>
      ${depth === 2 ? details(b) : ""}
      <div class="blockfoot">${icon("layers-2")}${depth === 2 ? "Explore block" : count ? count+" detail"+(count === 1 ? "" : "s") : "Explore block"}${icon("chevron-right")}</div>
    </article>`
  }).join("")
  if (outline) $("#outline").innerHTML = `<h1>${escapeHTML(flow.name)}</h1>${contents || "Add a block to get started."}`
  else $("#blocks").innerHTML = contents
}

// Anchor connectors to the nearest horizontal or vertical side of each card.
type Rect = { x:number, y:number, w:number, h:number }
function path(a: Rect, b: Rect, label: string, portrait: boolean) {
  const dx = b.x - a.x, dy = b.y - a.y
  const vertical = portrait ? Math.abs(dy) > 40 : Math.abs(dx) < (a.w + b.w)/2 + 20 && Math.abs(dy) > 30
  const sign = Math.sign(vertical ? dy : dx) || 1
  const x1 = a.x + (vertical ? 0 : sign*a.w/2)
  const y1 = a.y + (vertical ? sign*a.h/2 : 0)
  const x2 = b.x - (vertical ? 0 : sign*(b.w/2+3))
  const y2 = b.y - (vertical ? sign*(b.h/2+3) : 0)
  const mx = (x1+x2)/2, my = (y1+y2)/2
  const curve = vertical ? `C${x1} ${my} ${x2} ${my} ${x2} ${y2}` :
    `C${x1+(x2-x1)*.74} ${y1} ${x2-(x2-x1)*.74} ${y2} ${x2} ${y2}`
  const width = Math.min(130, label.length*8+22)
  const color = label === "Yes" ? "#11865b" : label === "No" ? "#dc424e" : "#555861"
  return `<path d="M${x1} ${y1}${curve}" stroke="#9ca1ab" stroke-width="2" fill="none" marker-end="url(#arrow)"/>
    <circle cx="${x1}" cy="${y1}" r="4.5" fill="white" stroke="#989ea9" stroke-width="2"/>
    ${label ? `<g transform="translate(${mx},${my})">
      <rect x="${-width/2}" y="-13" width="${width}" height="26" rx="13" fill="white" stroke="#dedfe2"/>
      <text y="4.5" fill="${color}">${escapeHTML(label.length > 13 ? label.slice(0,12)+"…" : label)}</text>
    </g>` : ""}`
}

export const card = (id: string) => $(`#blocks [data-id="${id}"]`)
// Transpose the flow on phones without changing the saved coordinates.
export function project(b: {x:number,y:number}, spacing: number, portrait: boolean) {
  return portrait ? { x:b.y*.8, y:b.x*spacing } : { x:b.x, y:b.y*spacing }
}
export function unproject(x:number, y:number, spacing: number, portrait: boolean) {
  return portrait ? { x:y/spacing, y:x/.8 } : { x, y:y/spacing }
}
export function layout(flow: Flow, spacing: number, portrait: boolean) {
  const boxes = new Map<string,Rect>()
  for (const b of flow.blocks) {
    const node = card(b.id)
    const point = project(b,spacing,portrait)
    node.style.left = point.x+"px"
    node.style.top = point.y+"px"
    boxes.set(b.id, {...point,w:node.offsetWidth,h:node.offsetHeight})
  }
  $("#wires").innerHTML = `<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
    <path d="M0 0L10 5 0 10Z" fill="#9ca1ab"/></marker></defs>` +
    flow.edges.map(e => path(boxes.get(e.from)!,boxes.get(e.to)!,e.label,portrait)).join("")
  return [...boxes.values()]
}
