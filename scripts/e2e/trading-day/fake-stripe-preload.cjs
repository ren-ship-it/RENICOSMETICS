// Harness-only preload (never shipped): sends Stripe SDK requests for api.stripe.com to a loopback stub.
const http = require('http'), https = require('https'), mod = require('module');
const PORT = Number(process.env.FAKE_STRIPE_PORT || 12111);
const orig = https.request;
https.request = function (opts, cb) {
  const o = typeof opts === 'object' && !(opts instanceof URL) ? opts : null;
  if (o && (o.host === 'api.stripe.com' || o.hostname === 'api.stripe.com')) {
    const { agent, ciphers, ...rest } = o;
    const req = http.request({ ...rest, host: '127.0.0.1', hostname: '127.0.0.1', port: PORT, protocol: 'http:' }, cb);
    // The SDK writes the body on 'secureConnect' for https; a plain loopback socket only emits 'connect'.
    req.on('socket', s => s.once('connect', () => s.emit('secureConnect')));
    return req;
  }
  return orig.apply(this, arguments);
};
mod.syncBuiltinESMExports();
