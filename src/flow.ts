export const kinds = ["Screen", "Input", "Decision", "Success", "Error", "Action", "Data", "Note"] as const
export type Kind = typeof kinds[number]
export type Block = {
  id: string
  kind: Kind
  title: string
  text: string
  details: string[]
  art?: string
  x: number
  y: number
}
export type Edge = { from: string, to: string, label: string }
export type Flow = { name: string, blocks: Block[], edges: Edge[] }

export function example(): Flow {
  return {
    name: "Checkout flow",
    blocks: [
      { id: "cart", title: "Shopping cart", kind: "Screen", art: "cart", x: 0, y: 0,
        text: "Review items, change quantities, and see the total.",
        details: ["Show the price and quantity of each item.", "Recalculate the subtotal when items change.", "Disable checkout when the cart is empty."] },
      { id: "checkout", title: "Checkout", kind: "Input", art: "form", x: 322, y: 0,
        text: "Collect shipping details and payment information.",
        details: ["Ask for an email and delivery address.", "Show shipping costs and the final total.", "Use a payment provider’s secure form.", "Enable payment once all fields are valid."] },
      { id: "payment", title: "Payment approved?", kind: "Decision", art: "payment", x: 644, y: 0,
        text: "Check if the payment provider approved the transaction.",
        details: ["Submit the payment only once per attempt.", "Wait for a verified payment result.", "Follow Yes on approval and No on decline."] },
      { id: "confirmed", title: "Order confirmed", kind: "Success", art: "box", x: 1030, y: -176,
        text: "Show the order number and send a confirmation email.",
        details: ["Save the order and clear the cart.", "Show a receipt with the delivery estimate.", "Email a copy to the customer."] },
      { id: "failed", title: "Payment failed", kind: "Error", art: "error", x: 1030, y: 176,
        text: "Explain what went wrong and let the customer try again.",
        details: ["Keep the cart and shipping details intact.", "Return to checkout on retry."] }
    ],
    edges: [
      { from: "cart", to: "checkout", label: "" },
      { from: "checkout", to: "payment", label: "" },
      { from: "payment", to: "confirmed", label: "Yes" },
      { from: "payment", to: "failed", label: "No" }
    ]
  }
}

export function readFlow(json: string): Flow {
  const value = JSON.parse(json)
  const invalid = () => { throw new Error("Invalid flow") }
  const ids = new Set<string>()
  if (!value || typeof value.name !== "string" || !Array.isArray(value.blocks) || !Array.isArray(value.edges)) invalid()
  for (const b of value.blocks) {
    if (!b || typeof b.id !== "string" || !/^[a-z0-9-]+$/.test(b.id) || ids.has(b.id) ||
        !kinds.includes(b.kind) || typeof b.title !== "string" || typeof b.text !== "string" ||
        !Array.isArray(b.details) || b.details.some((d: unknown) => typeof d !== "string") ||
        !Number.isFinite(b.x) || !Number.isFinite(b.y) ||
        (b.art !== undefined && !["cart","form","payment","box","error"].includes(b.art))) invalid()
    ids.add(b.id)
  }
  for (const e of value.edges) {
    if (!e || !ids.has(e.from) || !ids.has(e.to) || typeof e.label !== "string") invalid()
  }
  return value
}

export function agentBrief(flow: Flow) {
  const lines = [`# ${flow.name}`, "", "Build the following flow. Use each block’s details as acceptance criteria. Test each path and flag any missing decisions before making assumptions.", ""]
  const name = (id: string) => {
    const index = flow.blocks.findIndex(b => b.id === id)
    return `${index+1}. ${flow.blocks[index].title}`
  }
  for (const b of flow.blocks) {
    lines.push(`## ${name(b.id)} (${b.kind})`, "")
    if (b.text) lines.push(b.text, "")
    for (const detail of b.details) lines.push("- " + detail)
    for (const edge of flow.edges.filter(e => e.from === b.id)) {
      lines.push(`- ${edge.label || "Next"} → ${name(edge.to)}`)
    }
    if (!b.text && !b.details.length) lines.push("- Open question — What should this block do?")
    lines.push("")
  }
  return lines.join("\n")
}
