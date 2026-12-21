const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const source = fs.readFileSync(path.join(__dirname, '../posthog.js'), 'utf8')

function loadPosthog(stored) {
  const appended = []
  const context = vm.createContext({
    window: {},
    localStorage: { getItem: (key) => stored[key] ?? null },
    document: {
      createElement: () => ({}),
      head: { appendChild: (node) => appended.push(node) },
    },
  })
  vm.runInContext(source, context)
  return appended
}

test('PostHog loads when the player has not opted out', () => {
  assert.equal(loadPosthog({}).length, 1)
})

test('PostHog never loads after the player opts out', () => {
  assert.equal(loadPosthog({ 'blackjackStudio.analyticsOptOut': '1' }).length, 0)
})
