const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const source = fs.readFileSync(path.join(__dirname, '../posthog.js'), 'utf8')

function loadPosthog(stored, window = {}) {
  const appended = []
  const context = vm.createContext({
    window,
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

test('re-enabling analytics after an opted-out reload loads PostHog once', () => {
  const window = {}
  const appended = loadPosthog({ 'blackjackStudio.analyticsOptOut': '1' }, window)
  window.loadPosthog()
  window.loadPosthog()
  assert.equal(appended.length, 1)
})

const indexSource = fs.readFileSync(path.join(__dirname, '../index.js'), 'utf8')

test('the analytics toggle keeps the choice when storage is blocked', () => {
  const blocked = () => {
    throw new Error('storage blocked')
  }
  const calls = []
  const context = vm.createContext({
    window: {
      BlackjackCore: require('../blackjack-core.js'),
      posthog: {
        opt_in_capturing: () => calls.push('in'),
        opt_out_capturing: () => calls.push('out'),
      },
    },
    localStorage: { getItem: blocked, setItem: blocked, removeItem: blocked },
    console,
    document: { addEventListener() {}, getElementById: () => ({}) },
  })
  vm.runInContext(indexSource, context)
  vm.runInContext('setAnalyticsEnabled(false)', context)
  assert.equal(vm.runInContext('isAnalyticsEnabled()', context), false)
  assert.deepEqual(calls, ['out'])
})
