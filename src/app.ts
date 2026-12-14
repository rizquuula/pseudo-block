import { example, kinds, readFlow, agentBrief, type Flow, type Block, type Edge, type Kind } from "./flow"
import { $, escapeHTML as esc, icon, layout, project, unproject, card, renderBlocks, tag, artwork } from "./view"

document.querySelectorAll<HTMLElement>("[data-icon]").forEach(el => el.outerHTML = icon(el.dataset.icon!))
const canvas = $("#canvas")
const dialog = $<HTMLDialogElement>("dialog")
const key = "pseudo-block-v1"
let snapshot = location.hash.startsWith("#flow=")
let flow: Flow = example()
let saved = true
let messageTimer = 0
function notify(message: string, duration=2700) {
  const box = $("#toast")
  box.hidden = !message
  box.textContent = message
  clearTimeout(messageTimer)
  if (duration) messageTimer = window.setTimeout(() => box.hidden = true, duration)
}
try {
  if (snapshot) flow = readFlow(decodeURIComponent(location.hash.slice(6)))
} catch {
  snapshot = false
  notify("Invalid link. Showing your local flow.", 5000)
}
if (!snapshot) {
  try {
    const json = localStorage.getItem(key)
    if (json) flow = readFlow(json)
  } catch {
    saved = false
    notify("Local draft unavailable. Use Share to keep a copy.")
  }
}
window.addEventListener("hashchange", () => location.reload())

let portrait = window.innerWidth < 760
let depth = portrait ? 0 : 1, outline = false, tool = "select", start = "", explored = false
let scale = 1, base = 1, tx = 0, ty = 0, spacing = 1
const undo: Flow[] = [], redo: Flow[] = []
const find = (id:string) => flow.blocks.find(b => b.id === id)!
const zoomLevel = () => scale/base

function render() {
  $("#project span").textContent = flow.name
  document.title = flow.name+" · Pseudo Block"
  $("#saved span").textContent = snapshot ? "Link snapshot" : saved ? "Saved locally" : "Unsaved"
  $<HTMLButtonElement>("#undo").disabled = !undo.length
  $<HTMLButtonElement>("#redo").disabled = !redo.length
  renderBlocks(flow,depth,outline)
  if (outline) return
  const heights = flow.blocks.map(b => card(b.id).offsetHeight)
  spacing = Math.max(.55,(Math.max(0,...heights)+(portrait ? 62 : 38))/(portrait ? 322 : 352))
  layout(flow,spacing,portrait)
  const hint = $("#hint")
  hint.hidden = portrait || explored || !find("cart") || depth !== 1 || snapshot || flow.blocks.length !== 5
  if (!hint.hidden) {
    hint.style.left = find("cart").x-45+"px"
    hint.style.top = find("cart").y*spacing-card("cart").offsetHeight/2-110+"px"
  }
  transform()
}

function save() {
  if (snapshot) {
    try { history.replaceState(null,"",link()) }
    catch { notify("Could not update the link. Use Share to copy changes.") }
  } else {
    try {
      localStorage.setItem(key,JSON.stringify(flow))
      saved = true
    } catch {
      saved = false
      notify("Storage unavailable. Copy your flow link before leaving.")
    }
  }
  explored = true
  render()
}
function change(mutate: () => void) {
  undo.push(structuredClone(flow))
  if (undo.length > 80) undo.shift()
  redo.length = 0
  mutate()
  save()
}
function restore(from: Flow[], to: Flow[]) {
  if (!from.length) return
  setTool("select")
  to.push(flow)
  flow = from.pop()!
  save()
}
$("#undo").onclick = () => restore(undo,redo)
$("#redo").onclick = () => restore(redo,undo)

function transform() {
  $("#world").style.transform = `translate(${tx}px,${ty}px) scale(${scale})`
  canvas.style.backgroundPosition = `${tx}px ${ty}px`
  canvas.style.backgroundSize = `${20*scale}px ${20*scale}px`
  $("#percent").textContent = Math.round(zoomLevel()*100)+"%"
}
function fit(initial=false) {
  if (outline) return
  const w = canvas.clientWidth, h = canvas.clientHeight
  const boxes = layout(flow,spacing,portrait)
  const left = Math.min(...boxes.map(b => b.x-b.w/2)), right = Math.max(...boxes.map(b => b.x+b.w/2))
  const top = Math.min(...boxes.map(b => b.y-b.h/2)), bottom = Math.max(...boxes.map(b => b.y+b.h/2))
  const compact = h < 750
  const margin = compact ? 124 : 160
  const height = compact ? 590 : 650
  base = portrait ? Math.min(1,w/400,(h-145)/315) : Math.min(1.08,(w-90)/1280,(h-margin)/height)
  base = Math.max(.45,base)
  scale = base
  let cx = 0, cy = 0, centerY = h/2 + (compact && !portrait ? 18 : 0)
  if (boxes.length) {
    cx = (left+right)/2
    cy = (top+bottom)/2
    if (initial && portrait && depth !== 0) {
      cx = boxes[0].x
      cy = boxes[0].y
      centerY = Math.min(h/2,84+boxes[0].h*scale/2)
    } else {
      const limit = initial && depth === 0 ? base*.82 : base
      const room = portrait ? 145 : margin
      scale = Math.max(.05,Math.min(limit,(w-40)/(right-left),(h-room)/(bottom-top)))
    }
  }
  tx = w/2-cx*scale
  ty = centerY-cy*scale
  transform()
}

function setZoom(target:number, x=canvas.clientWidth/2,y=canvas.clientHeight/2) {
  if (outline) return
  const ratio = Math.min(2.4,Math.max(.16,target))
  const zoomingIn = ratio > zoomLevel()
  let nextDepth = depth
  if (zoomingIn && depth < 2 && ratio >= (depth === 0 ? .86 : 1.16)) nextDepth++
  if (!zoomingIn && depth > 0 && ratio < (depth === 2 ? 1.16 : .86)) nextDepth--
  const focus = unproject((x-tx)/scale,(y-ty)/scale,spacing,portrait)
  scale = base*ratio
  if (depth !== nextDepth) {
    depth = nextDepth
    render()
  }
  const targetPoint = project(focus,spacing,portrait)
  tx = x-targetPoint.x*scale
  ty = y-targetPoint.y*scale
  transform()
}
document.querySelectorAll<HTMLButtonElement>("#depth button").forEach((el,i) => el.onclick = () => {
  depth = i
  render()
  fit(true)
})
$("#minus").onclick = () => setZoom(zoomLevel()/1.2)
$("#plus").onclick = () => setZoom(zoomLevel()*1.2)
$("#percent").onclick = () => { depth = 1; render(); fit(true) }
$("#fit").onclick = () => fit()
canvas.addEventListener("wheel", e => {
  e.preventDefault()
  const delta = e.deltaMode ? e.deltaY*16 : e.deltaY
  setZoom(zoomLevel()*Math.exp(-delta*(e.ctrlKey ? .009 : .002)), e.clientX, e.clientY-canvas.getBoundingClientRect().top)
}, {passive:false})
function switchView(showOutline:boolean) {
  outline = showOutline
  setTool("select")
  render()
  if (!outline) fit(true)
}
$("#canvasView").onclick = () => switchView(false)
$("#outlineView").onclick = () => switchView(true)
window.addEventListener("resize",() => {
  portrait = window.innerWidth < 760
  if (!outline) { render(); fit(true) }
})

function setTool(mode:string, from="") {
  tool = mode
  start = from
  canvas.dataset.tool = tool
  for (const id of ["select","pan","connect"]) $("#"+id).setAttribute("aria-pressed",String(tool === id))
  document.querySelectorAll("[data-id]").forEach(el => el.classList.toggle("active", el.getAttribute("data-id") === from))
  notify(tool === "connect" ? from ? "Choose a destination block" : "Choose a starting block" : "",0)
}
for (const mode of ["select","pan","connect"]) $("#"+mode).onclick = () => setTool(tool === mode ? "select" : mode)

function activate(id:string, options=false) {
  if (tool === "connect") {
    if (!start || id === start) setTool("connect",id)
    else {
      const from = start
      setTool("select")
      editEdge(flow.edges.find(e => e.from === from && e.to === id) ?? {from, to:id, label:""})
    }
  } else if (options) blockMenu(find(id))
  else inspect(find(id))
}

type Point = {x:number,y:number}
let drag: { origin:Point, pointer:number, block?:Block, pos:Point, moved:boolean, options:boolean } | undefined
const points = new Map<number,Point>()
let pinch = 0
function distance() {
  const [a,b] = [...points.values()]
  return Math.hypot(a.x-b.x,a.y-b.y)
}
const targetBlock = (e:Event) => (e.target as HTMLElement).closest<HTMLElement>("[data-id]")?.dataset.id
canvas.onpointerdown = e => {
  if (e.button > 1) return
  const origin = {x:e.clientX,y:e.clientY}
  points.set(e.pointerId,origin)
  canvas.setPointerCapture(e.pointerId)
  if (points.size > 1) {
    drag = undefined
    pinch = distance()
    layout(flow,spacing,portrait)
    return
  }
  const block = tool !== "pan" && !e.button ? find(targetBlock(e) ?? "") : undefined
  const pos = block ? {x:block.x,y:block.y} : {x:tx,y:ty}
  drag = {origin, pointer:e.pointerId,block,pos,moved:false,options:!!(e.target as HTMLElement).closest(".more")}
}
canvas.onpointermove = e => {
  if (!points.has(e.pointerId)) return
  points.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if (points.size === 2) {
    const [a,b] = [...points.values()]
    const d = distance()
    if (pinch) setZoom(zoomLevel()*d/pinch,(a.x+b.x)/2,(a.y+b.y)/2-canvas.getBoundingClientRect().top)
    pinch = d
    return
  }
  if (!drag || drag.pointer !== e.pointerId) return
  const dx = e.clientX-drag.origin.x, dy = e.clientY-drag.origin.y
  if (!drag.moved && Math.hypot(dx,dy)<5) return
  drag.moved = true
  canvas.classList.add("dragging")
  if (drag.block) {
    const delta = unproject(dx/scale,dy/scale,spacing,portrait)
    const moved = {...drag.block, x:drag.pos.x+delta.x, y:drag.pos.y+delta.y}
    layout({...flow, blocks:flow.blocks.map(b => b === drag?.block ? moved : b)},spacing,portrait)
  } else {
    tx = drag.pos.x+dx
    ty = drag.pos.y+dy
    transform()
  }
}
canvas.onpointerup = canvas.onpointercancel = e => {
  points.delete(e.pointerId)
  canvas.classList.remove("dragging")
  const action = drag
  drag = undefined
  if (e.type === "pointercancel") { layout(flow,spacing,portrait); return }
  if (action?.block) {
    const b = action.block
    if (action.moved) change(() => {
      const pos = unproject(parseFloat(card(b.id).style.left),parseFloat(card(b.id).style.top),spacing,portrait)
      b.x = Math.round(pos.x)
      b.y = Math.round(pos.y)
    })
    else activate(b.id,action.options)
  } else if (action && !action.moved && tool === "connect") setTool("select")
}
$("#outline").onclick = e => {
  const id = targetBlock(e)
  if (id) activate(id)
}
document.addEventListener("keydown", e => {
  if (dialog.open) return
  const key = e.key.toLowerCase()
  if (e.metaKey || e.ctrlKey) {
    if (key === "z") {
      e.preventDefault()
      $(e.shiftKey ? "#redo" : "#undo").click()
    }
    return
  }
  const id = targetBlock(e)
  if (id && ["enter"," "].includes(key)) {
    e.preventDefault()
    activate(id,!!(e.target as HTMLElement).closest(".more"))
    return
  }
  const actions:Record<string,string> = {v:"select",h:"pan",c:"connect",n:"add",f:"fit","+":"plus","=":"plus","-":"minus","?":"help",escape:"select"}
  if (actions[key]) $("#"+actions[key]).click()
})

function show(title:string, html:string, submit?: (fields:FormData) => void) {
  dialog.innerHTML = `<div class="row"><h2 id="dialog-title">${esc(title)}</h2><div class="push"></div>
    <button class="close" aria-label="Close">${icon("x")}</button></div>
    <form>${html}</form>`
  $(".close").onclick = () => dialog.close()
  $("form").onsubmit = e => {
    e.preventDefault()
    if (!submit) return
    const fields = new FormData($<HTMLFormElement>("form"))
    dialog.close()
    submit(fields)
  }
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  dialog.querySelectorAll<HTMLButtonElement>(".cancel").forEach(button => button.onclick = () => dialog.close())
}
dialog.onclick = e => {
  const r = dialog.getBoundingClientRect()
  if (e.target === dialog && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) dialog.close()
}
const val = (fields:FormData, key:string) => String(fields.get(key) ?? "").trim()
const actions = (text:string, extra="") => `<div class="row actions">${extra}<div class="push"></div><button class="cancel" type="button">Cancel</button><button class="primary">${text}</button></div>`
const field = (name:string,label:string,value:string,required=true) => `<label for="${name}">${label}</label>
  <input id="${name}" name="${name}" value="${esc(value)}" ${required ? 'required pattern=".*\\S.*"' : ""}>`
const choice = (name:string,label:string,glyph:string) => `<button type="button" class="choice" id="${name}">${glyph}${label}</button>`

function editEdge(edge: Edge) {
  const exists = flow.edges.includes(edge)
  show(exists ? "Edit connection" : "Connect blocks", `<p class="intro">${esc(find(edge.from).title)} → ${esc(find(edge.to).title)}</p>
    ${field("label","Path label <small>(optional)</small>",edge.label,false)}
    ${actions(exists ? "Save" : "Connect", exists ? '<button class="danger" type="button" id="remove">Remove</button>' : "")}`,
    fields => change(() => {
      edge.label = val(fields,"label")
      if (!exists) flow.edges.push(edge)
    }))
  if (exists) $("#remove").onclick = () => {
    dialog.close()
    change(() => flow.edges = flow.edges.filter(e => e !== edge))
  }
  $("#label").focus()
}
function inspect(block:Block, previous:Block[] = []) {
  explored = true
  $("#hint").hidden = true
  const edges = flow.edges.filter(e => e.from === block.id)
  const lines = block.details.map(line => `<li>${esc(line)}</li>`).join("")
  const paths = edges.map((edge,i) => `
    <button type="button" class="destination" id="path-${i}" data-kind="${find(edge.to).kind}">
      ${edge.label ? `<span class="tag">${esc(edge.label)}</span>` : ""}
      <span>${esc(find(edge.to).title)}</span>${icon("arrow-right")}
    </button>`).join("")
  show(block.title, `
    <section class="reader" data-kind="${block.kind}">
      <div class="row">${tag(block)}<div class="push"></div>${artwork(block)}</div>
      ${block.text ? `<p>${esc(block.text)}</p>` : ""}
      ${lines ? `<ol>${lines}</ol>` : '<p class="intro">Edit this block to add details.</p>'}
      ${paths ? `<h3>What happens next</h3>${paths}` : ""}
    </section>
    <div class="actions row">
      ${previous.length ? `<button type="button" id="back">${icon("arrow-left")}Back</button>` : ""}
      <div class="push"></div>
      <button type="button" id="options" aria-label="Block options">${icon("ellipsis")}</button>
      <button type="button" id="edit" class="primary">${icon("pencil")}Edit block</button>
    </div>`)
  $("#edit").onclick = () => editBlock(block)
  $("#options").onclick = () => blockMenu(block)
  if (previous.length) $("#back").onclick = () => inspect(previous.at(-1)!,previous.slice(0,-1))
  edges.forEach((e,i) => $("#path-"+i).onclick = () => inspect(find(e.to),[...previous,block]))
}

function blockMenu(block: Block) {
  const edges = flow.edges.filter(e => e.from === block.id || e.to === block.id)
  show(block.title,`
    ${choice("edit","Edit block",icon("pencil"))}
    ${choice("next","Add next block",icon("plus"))}
    ${choice("link","Connect to another block",icon("spline"))}
    ${edges.length ? '<hr><label>Connections</label>' : ""}
    ${edges.map((e,i) => `<div class="row linkrow"><button type="button" id="edge${i}">${icon("pencil")}<span>${esc(find(e.from).title)} → ${esc(find(e.to).title)} ${e.label ? "("+esc(e.label)+")" : ""}</span></button></div>`).join("")}
    <hr><button type="button" class="danger" id="delete">${icon("trash-2")}Delete block</button>`)
  $("#edit").onclick = () => editBlock(block)
  $("#next").onclick = () => editBlock(undefined,block)
  $("#link").onclick = () => { dialog.close(); setTool("connect",block.id) }
  edges.forEach((e,i) => $("#edge"+i).onclick = () => editEdge(e))
  $("#delete").onclick = () => {
    dialog.close()
    change(() => {
      flow.blocks = flow.blocks.filter(b => b !== block)
      flow.edges = flow.edges.filter(e => !edges.includes(e))
    })
    notify("Block deleted. Undo to restore.")
  }
}
function editBlock(block?:Block,parent?:Block) {
  explored = true
  $("#hint").hidden = true
  const kind = block?.kind ?? "Action"
  show(block ? "Edit block" : "Add block", `
    ${field("title","Block name",block?.title ?? "")}
    <label for="kind">Type</label><select name="kind" id="kind">
      ${kinds.map(k => `<option ${k === kind ? "selected" : ""}>${k}</option>`).join("")}
    </select>
    <label for="text">Description</label>
    <textarea id="text" name="text" placeholder="What happens here?">${esc(block?.text ?? "")}</textarea>
    <label for="details">Details <small>One requirement per line</small></label>
    <textarea id="details" name="details" rows="5" placeholder="Describe rules, behavior, or edge cases.">${esc(block?.details.join("\n") ?? "")}</textarea>
    ${parent ? field("label","Path from "+esc(parent.title), "", false) : ""}
    ${actions(block ? "Save changes" : "Add block",block ? `<button type="button" id="options" aria-label="Block options">${icon("ellipsis")}</button>`:"")}`, fields => {
      const data = {
        title:val(fields,"title"), kind:val(fields,"kind") as Kind, text:val(fields,"text"),
        details:val(fields,"details").split("\n").map(line => line.trim()).filter(Boolean)
      }
      if (block) {
        change(() => {
          if (block.kind !== data.kind || block.title !== data.title) delete block.art
          Object.assign(block,data)
        })
        return
      }
      let {x,y} = unproject((canvas.clientWidth/2-tx)/scale,(canvas.clientHeight/2-ty)/scale,spacing,portrait)
      if (parent) { x = parent.x+322; y = parent.y }
      if (outline && !parent) {
        x = Math.max(-322,...flow.blocks.map(b => b.x))+322
        y = 0
      }
      while (flow.blocks.some(b => Math.abs(b.x-x)<270 && Math.abs(b.y-y)<335)) y += 352
      const id = crypto.randomUUID()
      change(() => {
        flow.blocks.push({...data,id,x,y})
        if (parent) flow.edges.push({from:parent.id,to:id,label:val(fields,"label")})
      })
      if (outline) $("#outline").scrollTop = $("#outline").scrollHeight
      else {
        const point = project({x,y},spacing,portrait)
        tx = canvas.clientWidth/2-point.x*scale
        ty = canvas.clientHeight/2-point.y*scale
        transform()
      }
    })
  if (block) $("#options").onclick = () => blockMenu(block)
  else $("#title").focus()
}
$("#add").onclick = () => { setTool("select"); editBlock() }
$("#project").onclick = () => {
  show("Project", `${field("name","Project name",flow.name)}${actions("Rename")}<hr>
    ${choice("new","Start a blank flow",icon("file-plus"))}
    ${choice("example","Load checkout example",icon("workflow"))}
    ${snapshot ? choice("local","Return to local draft",icon("undo-2")) : ""}`,
    fields => change(() => flow.name = val(fields,"name")))
  if (snapshot) $("#local").onclick = () => location.assign(location.href.split("#")[0])
  for (const id of ["new","example"]) $("#"+id).onclick = () => {
    show(id === "new" ? "Start a blank flow" : "Load checkout example",
      `<p class="intro">This replaces the current flow. Copy a link first if you want to keep it.</p>
      ${id === "new" ? field("name","Project name","Untitled flow") : ""}${actions("Continue")}`, fields => {
        setTool("select")
        depth = 1
        change(() => flow = id === "new" ? {name:val(fields,"name"),blocks:[],edges:[]} : example())
        fit(true)
        if (id === "new") editBlock()
      })
  }
}
const link = () => location.href.split("#")[0]+"#flow="+encodeURIComponent(JSON.stringify(flow))
function enableCopy(label:string) {
  $("#copy").onclick = async () => {
    const output = $<HTMLTextAreaElement>("#output")
    try {
      await navigator.clipboard.writeText(output.value)
      $("#copy").textContent = "Copied!"
    } catch {
      output.focus()
      output.select()
      $("#copy").textContent = "Press Ctrl or ⌘ + C"
    }
  }
  $("#copy").textContent = label
}
$("#brief").onclick = () => {
  show("Agent brief", `<p class="intro">Paste this into a coding agent or attach the Markdown file. It includes every block, detail, and path.</p>
    <textarea id="output" readonly aria-label="Markdown brief"></textarea>
    <div class="actions row"><button id="download" type="button" class="outline-button">${icon("download")}Download .md</button>
    <button type="button" class="primary" id="copy"></button></div>`)
  const text = agentBrief(flow)
  $<HTMLTextAreaElement>("#output").value = text
  enableCopy("Copy brief")
  $("#download").onclick = () => {
    const url = URL.createObjectURL(new Blob([text],{type:"text/markdown"}))
    const a = document.createElement("a")
    a.href = url
    a.download = (flow.name.replace(/[^a-z0-9_-]+/gi,"-") || "flow")+".md"
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url),1000)
  }
}
$("#share").onclick = () => {
  const local = location.protocol === "file:" || ["localhost","127.0.0.1","[::1]"].includes(location.hostname)
  show("Share a snapshot",`
    <p class="intro">The link contains the full flow. Anyone with it can read the blocks. Later edits stay separate.</p>
    <textarea aria-label="Flow link" readonly id="output" style="height:92px"></textarea>
    <p class="intro">${local ? "This page is local. To open the link elsewhere, host index.html or move the #flow= portion to another copy." : "Open the link in a browser to explore the snapshot."}</p>
    <p class="intro">For a coding agent, paste the complete link and ask it to decode the JSON after <code>#flow=</code>. Agents that only fetch the page need the brief instead.</p>
    <div class="actions row"><button id="handoff" type="button">${icon("square-terminal")}Agent brief</button><button type="button" class="primary" id="copy"></button></div>`)
  $<HTMLTextAreaElement>("#output").value = link()
  $("#handoff").onclick = () => $("#brief").click()
  enableCopy("Copy link")
}
$("#help").onclick = () => show("Canvas guide",`
  <p class="intro"><strong>Explore.</strong> Scroll or pinch to zoom. Overview shows block names, Flow adds descriptions, and Details reveals individual requirements.</p>
  <p class="intro"><strong>Edit.</strong> Click a block to follow its paths. Choose Edit block to write in plain language. Use its three dots to add a step, edit paths, or delete it.</p>
  <p class="intro"><strong>Arrange.</strong> Drag a block to move it. Drag the background to pan. Press F to fit the flow.</p>
  <p class="intro"><strong>Connect.</strong> Press C and pick two blocks in order. Give each branch a label. Press Escape to cancel.</p>
  <p class="intro"><strong>Build.</strong> Use Agent brief to copy the full specification for your coding agent.</p>`)
render()
fit(true)
