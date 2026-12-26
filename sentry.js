// Error reporting only: no tracing, no replay, no personal data. The DSN is a public client key.
if (window.Sentry && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
  window.Sentry.init({
    dsn: 'https://4ab513c8579253e58534547060248345@o4509096111112192.ingest.us.sentry.io/4512667943567360',
    tracesSampleRate: 0,
    sendDefaultPii: false,
  })
}
