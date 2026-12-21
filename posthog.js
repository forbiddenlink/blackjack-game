const POSTHOG_TOKEN = 'phc_y15r12flE4emZrCDkAh4upaz9c2O4yAKaZ8Hb5eIUlj'
const POSTHOG_API_HOST = 'https://us.i.posthog.com'
const POSTHOG_UI_HOST = 'https://us.posthog.com'
const POSTHOG_SCRIPT_SRC = 'https://us-assets.i.posthog.com/static/array.js'
// Every personal app shares one PostHog project and is told apart by this property.
const POSTHOG_APP = 'blackjack-game'

const queuedMethods = [
  'capture',
  'register',
  'register_once',
  'unregister',
  'opt_out_capturing',
  'has_opted_out_capturing',
  'opt_in_capturing',
  'reset',
  'isFeatureEnabled',
  'onFeatureFlags',
  'getFeatureFlag',
  'getFeatureFlagPayload',
  'reloadFeatureFlags',
  'group',
  'setPersonProperties',
  'setPersonPropertiesForFlags',
  'resetPersonPropertiesForFlags',
  'setGroupPropertiesForFlags',
  'resetGroupPropertiesForFlags',
  'resetGroup',
]

function analyticsOptedOut() {
  try {
    return localStorage.getItem('blackjackStudio.analyticsOptOut') === '1'
  } catch {
    return false
  }
}

const posthogQueue = window.posthog || []
window.posthog = posthogQueue

for (const method of queuedMethods) {
  posthogQueue[method] = (...args) => {
    posthogQueue.push([method, ...args])
  }
}

posthogQueue._i = posthogQueue._i || []
posthogQueue.init = (token, config, namespace = 'posthog') => {
  posthogQueue._i.push([token, config, namespace])
}

posthogQueue.init(POSTHOG_TOKEN, {
  api_host: POSTHOG_API_HOST,
  ui_host: POSTHOG_UI_HOST,
  defaults: '2026-08-30',
  person_profiles: 'identified_only',
  capture_pageview: true,
  capture_pageleave: true,
})
posthogQueue.register({ app: POSTHOG_APP })

let posthogScriptAdded = false

// Also called by the settings toggle when a player opts back in after a reload.
window.loadPosthog = () => {
  if (posthogScriptAdded) return
  posthogScriptAdded = true
  const script = document.createElement('script')
  script.async = true
  script.src = POSTHOG_SCRIPT_SRC
  document.head.appendChild(script)
}

if (!analyticsOptedOut()) window.loadPosthog()
