const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const Core = require('../blackjack-core.js')

const source = fs.readFileSync(path.join(__dirname, '../index.js'), 'utf8')

function app() {
  class HTMLElement {
    constructor(tagName = 'body') {
      this.tagName = tagName.toUpperCase()
    }
  }
  const nodes = new Map()
  const context = vm.createContext({
    window: { BlackjackCore: Core },
    localStorage: { getItem: () => null, setItem() {} },
    console,
    HTMLElement,
    document: {
      addEventListener() {},
      getElementById(id) {
        if (!nodes.has(id)) nodes.set(id, { hidden: true, textContent: '', disabled: false })
        return nodes.get(id)
      },
    },
  })
  vm.runInContext(source, context)
  vm.runInContext('cacheElements(); globalThis.calls = []', context)
  for (const action of [
    'hit',
    'stand',
    'doubleDown',
    'split',
    'takeInsurance',
    'startRound',
    'surrender',
  ]) {
    vm.runInContext(`${action} = () => calls.push('${action}')`, context)
  }
  return {
    press(key, extra = {}) {
      context.event = { key, target: new HTMLElement('body'), ...extra }
      return vm.runInContext('handleKeyboardShortcuts(event); calls.splice(0)', context)
    },
    HTMLElement,
    nodes,
  }
}

test('plain action keys run their action', () => {
  const a = app()
  assert.deepEqual([...a.press('h')], ['hit'])
  assert.deepEqual([...a.press('S')], ['stand'])
})

test('browser and OS shortcuts with modifier keys do not play a move', () => {
  const a = app()
  assert.deepEqual([...a.press('r', { metaKey: true })], [])
  assert.deepEqual([...a.press('s', { ctrlKey: true })], [])
  assert.deepEqual([...a.press('h', { altKey: true })], [])
  assert.deepEqual([...a.press('U', { shiftKey: true })], [])
})

test('holding a key down plays the move once, not on every auto-repeat', () => {
  const a = app()
  assert.deepEqual([...a.press('h', { repeat: true })], [])
})

test('U surrenders when surrender is available', () => {
  const a = app()
  assert.deepEqual([...a.press('u')], ['surrender'])
  a.nodes.get('surrender-btn').disabled = true
  assert.deepEqual([...a.press('u')], [])
})

test('typing in a text field does not trigger shortcuts', () => {
  const a = app()
  assert.deepEqual([...a.press('h', { target: new a.HTMLElement('input') })], [])
})
