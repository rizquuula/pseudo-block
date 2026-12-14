import test from "node:test"
import assert from "node:assert/strict"
import { example, readFlow, agentBrief } from "../src/flow.ts"

test("a shared snapshot preserves text, positions and branches", () => {
  const flow = example()
  flow.blocks[0].text = "Check quantities & display 50% off 📦"
  flow.blocks[0].x = -290
  const fragment = encodeURIComponent(JSON.stringify(flow))
  const restored = readFlow(decodeURIComponent(fragment))
  assert.deepEqual(restored, flow)
  assert.equal(agentBrief(restored), agentBrief(flow))
})

test("the agent sees all requirements and both decision outcomes", () => {
  const flow = example()
  const brief = agentBrief(flow)
  for (const block of flow.blocks) {
    assert.ok(brief.includes(block.text))
    for (const detail of block.details) assert.ok(brief.includes(detail))
  }
  assert.match(brief, /Yes → 4\. Order confirmed/)
  assert.match(brief, /No → 5\. Payment failed/)
})

test("invalid snapshots cannot introduce broken paths or duplicate blocks", () => {
  const flow = example()
  const validate = () => readFlow(JSON.stringify(flow))
  flow.edges[0].to = "missing"
  assert.throws(validate)
  flow.edges.shift()
  flow.blocks.push(flow.blocks[0])
  assert.throws(validate)
  flow.blocks.pop()
  flow.blocks[2].details = [null]
  assert.throws(validate)
})

test("incomplete blocks and cycles are represented without following links recursively", () => {
  const flow = example()
  flow.blocks[4].text = ""
  flow.blocks[4].details = []
  flow.edges.push({from:"failed",to:"checkout",label:"Retry"})
  const brief = agentBrief(flow)
  assert.match(brief, /Open question/)
  assert.match(brief, /Retry → 2\. Checkout/)
  assert.equal(brief.match(/^## /gm).length,5)
})
