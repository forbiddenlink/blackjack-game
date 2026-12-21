const test = require('node:test')
const assert = require('node:assert/strict')

const Core = require('../blackjack-core.js')

test('createShoe builds expected card count for six decks', () => {
  const shoe = Core.createShoe(6)
  assert.equal(shoe.length, 312)

  const acesOfSpades = shoe.filter((card) => card.rank === 'A' && card.suit === '♠').length
  assert.equal(acesOfSpades, 6)
})

test('shuffle keeps the same cards but changes order deterministically with custom rng', () => {
  let calls = 0
  const rng = () => {
    calls += 1
    return 0
  }

  const original = [
    { rank: 'A', suit: '♠' },
    { rank: '2', suit: '♣' },
    { rank: '3', suit: '♥' },
    { rank: '4', suit: '♦' },
  ]

  const shuffled = Core.shuffle(original, rng)

  assert.deepEqual(original, [
    { rank: 'A', suit: '♠' },
    { rank: '2', suit: '♣' },
    { rank: '3', suit: '♥' },
    { rank: '4', suit: '♦' },
  ])

  assert.equal(shuffled.length, original.length)
  assert.equal(calls, original.length - 1)
  assert.notDeepEqual(shuffled, original)

  const serialized = shuffled.map((card) => `${card.rank}${card.suit}`).sort()
  const sourceSerialized = original.map((card) => `${card.rank}${card.suit}`).sort()
  assert.deepEqual(serialized, sourceSerialized)
})

test('drawCard removes one card and returns a copy', () => {
  const shoe = [{ rank: 'K', suit: '♣' }]
  const card = Core.drawCard(shoe)

  assert.deepEqual(card, { rank: 'K', suit: '♣' })
  assert.equal(shoe.length, 0)

  card.rank = 'Q'
  assert.equal(shoe.length, 0)
})

test('createSeededShoe is deterministic for the same seed', () => {
  const seed = '2026-02-18:0'
  const shoeA = Core.createSeededShoe(seed, 1)
  const shoeB = Core.createSeededShoe(seed, 1)

  const topA = shoeA.slice(-10).map((card) => `${card.rank}${card.suit}`)
  const topB = shoeB.slice(-10).map((card) => `${card.rank}${card.suit}`)
  assert.deepEqual(topA, topB)
})

test('createSeededShoe changes ordering with a different seed', () => {
  const shoeA = Core.createSeededShoe('2026-02-18:0', 1)
  const shoeB = Core.createSeededShoe('2026-02-19:0', 1)

  const topA = shoeA.slice(-10).map((card) => `${card.rank}${card.suit}`)
  const topB = shoeB.slice(-10).map((card) => `${card.rank}${card.suit}`)
  assert.notDeepEqual(topA, topB)
})

test('getHandValue handles soft totals correctly', () => {
  const softNineteen = Core.getHandValue([
    { rank: 'A', suit: '♠' },
    { rank: '8', suit: '♣' },
  ])
  assert.equal(softNineteen.total, 19)
  assert.equal(softNineteen.isSoft, true)
  assert.equal(softNineteen.isBlackjack, false)

  const hardTwentyOne = Core.getHandValue([
    { rank: 'A', suit: '♠' },
    { rank: 'A', suit: '♣' },
    { rank: '9', suit: '♥' },
  ])
  assert.equal(hardTwentyOne.total, 21)
  assert.equal(hardTwentyOne.isSoft, true)

  const bust = Core.getHandValue([
    { rank: 'K', suit: '♠' },
    { rank: '9', suit: '♣' },
    { rank: '5', suit: '♥' },
  ])
  assert.equal(bust.isBust, true)
})

test('resolveHandOutcome returns expected result across scenarios', () => {
  const dealerTwenty = [
    { rank: 'K', suit: '♠' },
    { rank: 'Q', suit: '♣' },
  ]

  const natural = Core.resolveHandOutcome(
    [
      { rank: 'A', suit: '♦' },
      { rank: 'K', suit: '♥' },
    ],
    dealerTwenty
  )
  assert.equal(natural, 'blackjack')

  const splitTwentyOne = Core.resolveHandOutcome(
    [
      { rank: 'A', suit: '♦' },
      { rank: 'K', suit: '♥' },
    ],
    dealerTwenty,
    { splitOrigin: true }
  )
  assert.equal(splitTwentyOne, 'win')

  const push = Core.resolveHandOutcome(
    [
      { rank: '10', suit: '♦' },
      { rank: 'Q', suit: '♥' },
    ],
    dealerTwenty
  )
  assert.equal(push, 'push')

  const surrendered = Core.resolveHandOutcome(
    [
      { rank: '10', suit: '♦' },
      { rank: '6', suit: '♥' },
    ],
    dealerTwenty,
    { surrendered: true }
  )
  assert.equal(surrendered, 'surrender')
})

test('resolveHandOutcome gives a dealer natural precedence over any non-natural 21', () => {
  const dealerNatural = [
    { rank: 'A', suit: '♠' },
    { rank: 'K', suit: '♦' },
  ]
  const threeCardTwentyOne = [
    { rank: '7', suit: '♦' },
    { rank: '7', suit: '♥' },
    { rank: '7', suit: '♣' },
  ]
  const splitTwentyOne = [
    { rank: 'A', suit: '♦' },
    { rank: 'K', suit: '♥' },
  ]
  const playerNatural = [
    { rank: 'A', suit: '♥' },
    { rank: 'Q', suit: '♣' },
  ]

  assert.equal(Core.resolveHandOutcome(threeCardTwentyOne, dealerNatural), 'lose')
  assert.equal(
    Core.resolveHandOutcome(splitTwentyOne, dealerNatural, { splitOrigin: true }),
    'lose'
  )
  assert.equal(Core.resolveHandOutcome(playerNatural, dealerNatural), 'push')
})

test('resolveHandOutcome pays a player natural 3:2 even against a dealer 3-card 21', () => {
  const dealerThreeCardTwentyOne = [
    { rank: '7', suit: '♠' },
    { rank: '7', suit: '♦' },
    { rank: '7', suit: '♣' },
  ]
  const playerNatural = [
    { rank: 'A', suit: '♥' },
    { rank: 'K', suit: '♣' },
  ]

  assert.equal(Core.resolveHandOutcome(playerNatural, dealerThreeCardTwentyOne), 'blackjack')
  assert.equal(
    Core.resolveHandOutcome(playerNatural, dealerThreeCardTwentyOne, { splitOrigin: true }),
    'push'
  )
})

test('resolveHandOutcome covers bust, dealer bust, and plain comparisons', () => {
  const bust = [
    { rank: 'K', suit: '♠' },
    { rank: 'Q', suit: '♦' },
    { rank: '5', suit: '♣' },
  ]
  const dealerBust = [
    { rank: 'K', suit: '♠' },
    { rank: '6', suit: '♦' },
    { rank: '9', suit: '♣' },
  ]
  const eighteen = [
    { rank: '10', suit: '♠' },
    { rank: '8', suit: '♦' },
  ]
  const seventeen = [
    { rank: '10', suit: '♥' },
    { rank: '7', suit: '♦' },
  ]

  assert.equal(Core.resolveHandOutcome(bust, dealerBust), 'bust')
  assert.equal(Core.resolveHandOutcome(eighteen, dealerBust), 'win')
  assert.equal(Core.resolveHandOutcome(seventeen, eighteen), 'lose')
  assert.equal(Core.resolveHandOutcome(eighteen, seventeen), 'win')
})

// ---- Round persistence (mid-round refresh must resume, not refund) ----

function sampleRound(overrides = {}) {
  return {
    phase: 'player-turn',
    bet: 100,
    betStack: [100],
    dealerHand: [
      { rank: '6', suit: '♦' },
      { rank: '10', suit: '♣' },
    ],
    hands: [
      {
        bet: 100,
        cards: [
          { rank: '8', suit: '♠' },
          { rank: '8', suit: '♥' },
        ],
        finished: false,
        surrendered: false,
        doubled: false,
        splitOrigin: false,
        splitAces: false,
      },
    ],
    activeHandIndex: 0,
    canInsurance: false,
    insuranceBet: 0,
    hasTakenAction: false,
    chipsBeforeRound: 1000,
    ...overrides,
  }
}

test('sanitizeRoundSnapshot restores a JSON round-tripped in-progress round', () => {
  const restored = Core.sanitizeRoundSnapshot(JSON.parse(JSON.stringify(sampleRound())))
  assert.deepEqual(restored, sampleRound())
})

test('sanitizeRoundSnapshot restores a dealer-turn round with several split hands', () => {
  const base = sampleRound().hands[0]
  const round = sampleRound({
    phase: 'dealer-turn',
    activeHandIndex: 1,
    hands: [
      { ...base, finished: true, splitOrigin: true },
      { ...base, finished: true, splitOrigin: true, doubled: true, bet: 200 },
    ],
  })
  const restored = Core.sanitizeRoundSnapshot(JSON.parse(JSON.stringify(round)))
  assert.equal(restored.phase, 'dealer-turn')
  assert.equal(restored.hands.length, 2)
  assert.equal(restored.hands[1].bet, 200)
})

test('sanitizeRoundSnapshot refuses settled, empty, or corrupted rounds', () => {
  assert.equal(Core.sanitizeRoundSnapshot(null), null)
  assert.equal(Core.sanitizeRoundSnapshot('nope'), null)
  assert.equal(Core.sanitizeRoundSnapshot(sampleRound({ phase: 'round-over' })), null)
  assert.equal(Core.sanitizeRoundSnapshot(sampleRound({ phase: 'betting' })), null)
  assert.equal(Core.sanitizeRoundSnapshot(sampleRound({ hands: [] })), null)
  assert.equal(Core.sanitizeRoundSnapshot(sampleRound({ activeHandIndex: 3 })), null)
  assert.equal(
    Core.sanitizeRoundSnapshot(sampleRound({ dealerHand: [{ rank: 'Z', suit: '♠' }] })),
    null
  )
  assert.equal(Core.sanitizeRoundSnapshot(sampleRound({ bet: -5 })), null)
  assert.equal(Core.sanitizeRoundSnapshot(sampleRound({ chipsBeforeRound: 'lots' })), null)
})

test('encodeShoe and decodeShoe round-trip, and decodeShoe rejects garbage', () => {
  const shoe = Core.createSeededShoe('2026-10-02:0', 6)
  const decoded = Core.decodeShoe(Core.encodeShoe(shoe))
  assert.deepEqual(decoded, shoe)
  assert.equal(Core.decodeShoe('not a shoe'), null)
  assert.equal(Core.decodeShoe(42), null)
  assert.deepEqual(Core.decodeShoe(''), [])
})

// ---- Daily Challenge lock (one attempt per date) ----

test('a started daily attempt cannot be started again the same day', () => {
  let log = {}
  assert.equal(Core.hasDailyAttempt(log, '2026-10-02'), false)

  log = Core.startDailyAttempt(log, '2026-10-02')
  assert.equal(Core.hasDailyAttempt(log, '2026-10-02'), true)
  assert.equal(log['2026-10-02'].status, 'active')

  // Ending it early records the result but does not reopen the day.
  log = Core.finishDailyAttempt(log, '2026-10-02', {
    rounds: 3,
    net: -150,
    bankroll: 850,
    endedBy: 'ended',
  })
  assert.equal(Core.hasDailyAttempt(log, '2026-10-02'), true)
  assert.deepEqual(log['2026-10-02'], {
    status: 'complete',
    rounds: 3,
    net: -150,
    bankroll: 850,
    endedBy: 'ended',
  })

  assert.equal(Core.hasDailyAttempt(log, '2026-10-03'), false)
})

test('daily log is immutable input-wise and keeps only recent days', () => {
  const original = {
    '2026-01-01': { status: 'complete', rounds: 1, net: 0, bankroll: 1000, endedBy: 'limit' },
  }
  const next = Core.startDailyAttempt(original, '2026-10-02')
  assert.equal(Object.keys(original).length, 1)
  assert.equal(Object.keys(next).length, 2)

  let log = {}
  for (let day = 1; day <= 40; day += 1) {
    log = Core.startDailyAttempt(log, `2026-09-${String(day).padStart(2, '0')}`)
  }
  assert.ok(Object.keys(log).length <= Core.DAILY_LOG_DAYS)
  assert.ok(log['2026-09-40'] !== undefined)
})

test('sanitizeDailyLog drops malformed entries', () => {
  const log = Core.sanitizeDailyLog({
    '2026-10-02': { status: 'complete', rounds: 5, net: 20, bankroll: 1020, endedBy: 'limit' },
    'bad-key': { status: 'complete' },
    '2026-10-03': 'nope',
  })
  assert.deepEqual(Object.keys(log), ['2026-10-02'])
  assert.deepEqual(Core.sanitizeDailyLog(null), {})
})

// ---- Table helpers ----

test('describeCard gives screen-reader names', () => {
  assert.equal(Core.describeCard({ rank: 'Q', suit: '♥' }), 'Queen of hearts')
  assert.equal(Core.describeCard({ rank: 'A', suit: '♠' }), 'Ace of spades')
  assert.equal(Core.describeCard({ rank: '10', suit: '♦' }), '10 of diamonds')
  assert.equal(Core.describeCard({ rank: '7', suit: '♣' }), '7 of clubs')
})

test('breakIntoChips uses the fewest chips, largest first', () => {
  assert.deepEqual(Core.breakIntoChips(0), [])
  assert.deepEqual(Core.breakIntoChips(5), [{ value: 5, count: 1 }])
  assert.deepEqual(Core.breakIntoChips(630), [
    { value: 500, count: 1 },
    { value: 100, count: 1 },
    { value: 25, count: 1 },
    { value: 5, count: 1 },
  ])
  assert.deepEqual(Core.breakIntoChips(1000), [{ value: 500, count: 2 }])
})

test('getOutcomeNet matches the table payouts', () => {
  assert.equal(Core.getOutcomeNet(100, 'blackjack'), 150)
  assert.equal(Core.getOutcomeNet(100, 'win'), 100)
  assert.equal(Core.getOutcomeNet(100, 'push'), 0)
  assert.equal(Core.getOutcomeNet(100, 'lose'), -100)
  assert.equal(Core.getOutcomeNet(100, 'bust'), -100)
  assert.equal(Core.getOutcomeNet(100, 'surrender'), -50)
})

const card = (rank, suit = '♠') => ({ rank, suit })
const both = { canSplit: true, canDouble: true }
const neither = { canSplit: false, canDouble: false }

test('getBasicStrategy: hard totals', () => {
  assert.equal(Core.getBasicStrategy([card('10'), card('6')], card('10'), neither).action, 'hit')
  assert.equal(Core.getBasicStrategy([card('10'), card('6')], card('6'), neither).action, 'stand')
  assert.equal(Core.getBasicStrategy([card('10'), card('2')], card('3'), neither).action, 'hit')
  assert.equal(Core.getBasicStrategy([card('10'), card('2')], card('4'), neither).action, 'stand')
  assert.equal(Core.getBasicStrategy([card('10'), card('7')], card('A'), neither).action, 'stand')
})

test('getBasicStrategy: doubles only when doubling is allowed', () => {
  const six5 = [card('6'), card('5')]
  assert.equal(Core.getBasicStrategy(six5, card('6'), both).action, 'double')
  assert.equal(
    Core.getBasicStrategy(six5, card('6'), { canSplit: false, canDouble: false }).action,
    'hit'
  )
})

test('getBasicStrategy: pairs split only when splitting is allowed', () => {
  assert.equal(Core.getBasicStrategy([card('A'), card('A')], card('10'), both).action, 'split')
  assert.equal(Core.getBasicStrategy([card('8'), card('8')], card('10'), both).action, 'split')
  assert.equal(Core.getBasicStrategy([card('9'), card('9')], card('7'), both).action, 'stand')
  assert.equal(Core.getBasicStrategy([card('8'), card('8')], card('10'), neither).action, 'hit')
})

test('getBasicStrategy: soft 18 stands when it cannot double instead of hitting', () => {
  const soft18 = [card('A'), card('7')]
  assert.equal(Core.getBasicStrategy(soft18, card('5'), both).action, 'double')
  assert.equal(Core.getBasicStrategy(soft18, card('5'), neither).action, 'stand')
  assert.equal(Core.getBasicStrategy(soft18, card('9'), both).action, 'hit')
})

test('getBasicStrategy: keeps the hint wording and returns nothing without an upcard', () => {
  assert.equal(Core.getBasicStrategy([card('A'), card('A')], card('5'), both).text, 'Split aces.')
  assert.equal(
    Core.getBasicStrategy([card('6'), card('5')], card('6'), both).text,
    'Double if allowed, otherwise hit.'
  )
  assert.equal(Core.getBasicStrategy([card('6'), card('5')], null, both), null)
})

test('gradeDecision compares the played action to the recommendation', () => {
  const rec = Core.getBasicStrategy([card('10'), card('6')], card('10'), neither)
  assert.equal(Core.gradeDecision(rec, 'hit'), true)
  assert.equal(Core.gradeDecision(rec, 'stand'), false)
  assert.equal(Core.gradeDecision(null, 'hit'), null)
})

test('formatAccuracy shows a dash until something was graded', () => {
  assert.equal(Core.formatAccuracy({ graded: 0, optimal: 0 }), '-')
  assert.equal(Core.formatAccuracy({ graded: 8, optimal: 7 }), '88% (7/8)')
})

// Chart: 6 decks, dealer stands on soft 17, double after split, late surrender.
test('getBasicStrategy: multi-card soft hands use the soft chart', () => {
  const soft16 = [card('A'), card('2'), card('3')]
  assert.equal(Core.getBasicStrategy(soft16, card('5'), neither).action, 'hit')
  const soft18 = [card('A'), card('3'), card('4')]
  assert.equal(Core.getBasicStrategy(soft18, card('10'), neither).action, 'hit')
  assert.equal(Core.getBasicStrategy(soft18, card('7'), neither).action, 'stand')
})

test('getBasicStrategy: soft doubles follow the per-total ranges', () => {
  const plan = (cards, up) => Core.getBasicStrategy(cards, card(up), both).action
  assert.equal(plan([card('A'), card('2')], '4'), 'hit')
  assert.equal(plan([card('A'), card('2')], '5'), 'double')
  assert.equal(plan([card('A'), card('4')], '4'), 'double')
  assert.equal(plan([card('A'), card('6')], '3'), 'double')
  assert.equal(plan([card('A'), card('6')], '2'), 'hit')
  const twoAces = [card('A'), card('A')]
  assert.equal(Core.getBasicStrategy(twoAces, card('5'), { canDouble: true }).action, 'hit')
})

test('getBasicStrategy: small pairs split against 2 and 3 when doubling after split', () => {
  assert.equal(Core.getBasicStrategy([card('2'), card('2')], card('2'), both).action, 'split')
  assert.equal(Core.getBasicStrategy([card('3'), card('3')], card('3'), both).action, 'split')
  assert.equal(Core.getBasicStrategy([card('3'), card('3')], card('8'), both).action, 'hit')
})

test('getBasicStrategy: 11 against an ace hits', () => {
  assert.equal(Core.getBasicStrategy([card('6'), card('5')], card('A'), both).action, 'hit')
  assert.equal(Core.getBasicStrategy([card('6'), card('5')], card('10'), both).action, 'double')
})

test('getBasicStrategy: recommends late surrender only when surrender is allowed', () => {
  const hard16 = [card('10'), card('6')]
  const hard15 = [card('10'), card('5')]
  const canSurrender = { canSurrender: true }
  assert.equal(Core.getBasicStrategy(hard16, card('9'), canSurrender).action, 'surrender')
  assert.equal(Core.getBasicStrategy(hard16, card('A'), canSurrender).action, 'surrender')
  assert.equal(Core.getBasicStrategy(hard15, card('10'), canSurrender).action, 'surrender')
  assert.equal(Core.getBasicStrategy(hard15, card('9'), canSurrender).action, 'hit')
  assert.equal(Core.getBasicStrategy(hard16, card('10'), neither).action, 'hit')
  assert.equal(
    Core.getBasicStrategy([card('8'), card('8')], card('10'), { ...both, ...canSurrender }).action,
    'split'
  )
})
