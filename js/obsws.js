// OBText: Minimal obs-websocket (v5) client, shared by the page (index.html) and the remote (control.html).
// It only does what OBText needs: connect and authenticate, broadcast a custom event to every
// other client, and hand back the custom events OBText pages / remotes send.

// ---------- SHA-256 (for the obs-websocket handshake) ----------

// crypto.subtle only exists in secure contexts, and OBS serves local Browser Source files from
// http://absolute/, which isn't one. So the handshake hashes with this small implementation instead.

// SHA-256 round constants and initial hash: fractional parts of the cube / square roots of the first primes
function sha256_constants() {
  let primes = []

  for (let n = 2; primes.length < 64; n++) {
    if (primes.every(p => (n % p) !== 0)) {
      primes.push(n)
    }
  }

  let frac = (x) => ((x - Math.floor(x)) * 0x100000000) | 0

  return {
    k: primes.map(p => frac(Math.cbrt(p))),
    h: primes.slice(0, 8).map(p => frac(Math.sqrt(p)))
  }
}

let SHA256 = sha256_constants()

// 32-bit rotate right
function rotr(x, n) {
  return (x >>> n) | (x << (32 - n))
}

// SHA-256 digest of a Uint8Array, as a 32-byte Uint8Array
function sha256(bytes) {
  let len = bytes.length
  let total = ((len + 9 + 63) >> 6) << 6
  let data = new Uint8Array(total)
  let view = new DataView(data.buffer)
  let w = new Int32Array(64)
  let h = SHA256.h.slice()
  data.set(bytes)
  data[len] = 0x80

  // Message length in bits as a 64-bit big-endian number
  view.setUint32(total - 8, Math.floor(len / 0x20000000))
  view.setUint32(total - 4, (len * 8) >>> 0)

  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getInt32(off + (i * 4))
    }

    for (let i = 16; i < 64; i++) {
      let x = w[i - 15]
      let y = w[i - 2]
      let s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)
      let s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0
    }

    let [a, b, c, d, e, f, g, hh] = h

    for (let i = 0; i < 64; i++) {
      let t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + SHA256.k[i] + w[i]) | 0
      let t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0
      hh = g
      g = f
      f = e
      e = (d + t1) | 0
      d = c
      c = b
      b = a
      a = (t1 + t2) | 0
    }

    h = [a, b, c, d, e, f, g, hh].map((x, i) => (h[i] + x) | 0)
  }

  let out = new Uint8Array(32)
  let out_view = new DataView(out.buffer)
  h.forEach((x, i) => out_view.setInt32(i * 4, x))
  return out
}

// base64(sha256(utf8(text)))
function sha256_base64(text) {
  let digest = sha256(new TextEncoder().encode(text))
  return btoa(String.fromCharCode(...digest))
}

// The obs-websocket authentication string for a Hello's salt and challenge
function obs_ws_auth(password, salt, challenge) {
  return sha256_base64(sha256_base64(password + salt) + challenge)
}

// ---------- Connection ----------

// A link to OBS's WebSocket server. on_message gets each OBText message another client
// broadcast; on_status gets the connection status whenever it changes:
// off, connecting, connected, auth (wrong / missing password), bad_url, error (retrying).
function create_obs_link(on_message, on_status) {
  return {
    url: ``,
    password: ``,
    socket: null,
    status: `off`,
    retry_timer: null,
    retry_delay: REMOTE_RETRY_MIN,
    request_count: 0,
    on_message,
    on_status
  }
}

// Human-readable connection status
function link_status_text(status) {
  return {
    off: `Off`,
    connecting: `Connecting…`,
    connected: `Connected`,
    auth: `Wrong password`,
    bad_url: `Invalid address`,
    error: `Can't reach OBS, retrying…`
  }[status] || status
}

// Changes the status and tells the owner
function link_set_status(link, status) {
  if (link.status === status) {
    return
  }

  link.status = status
  link.on_status(status)
}

// (Re)connects with a new address / password, dropping any current connection
function link_connect(link, url, password) {
  link_close(link)
  link.url = url || REMOTE_DEFAULT_URL
  link.password = password || ``
  link.retry_delay = REMOTE_RETRY_MIN
  link_open(link)
}

// Disconnects and stops retrying
function link_close(link) {
  clearTimeout(link.retry_timer)
  let socket = link.socket

  // Detach first so the socket's close handler doesn't schedule a retry
  link.socket = null

  if (socket) {
    socket.close()
  }

  link_set_status(link, `off`)
}

// Opens the socket; the handshake continues in link_receive
function link_open(link) {
  let socket = null

  try {
    socket = new WebSocket(link.url, OBS_WS_SUBPROTOCOL)
  }
  catch (err) {
    link_set_status(link, `bad_url`)
    return
  }

  link.socket = socket
  link_set_status(link, `connecting`)
  socket.addEventListener(`message`, (e) => link_receive(link, socket, e.data))

  socket.addEventListener(`close`, (e) => {
    if (link.socket !== socket) {
      return
    }

    link.socket = null

    // A wrong password won't fix itself: wait for new settings instead of retrying
    if (e.code === OBS_WS_AUTH_FAILED) {
      link_set_status(link, `auth`)
      return
    }

    link_set_status(link, `error`)
    link.retry_timer = setTimeout(() => link_open(link), link.retry_delay)
    link.retry_delay = Math.min(link.retry_delay * 2, REMOTE_RETRY_MAX)
  })
}

// Handles one message from OBS: Hello (answered with Identify), Identified, and custom events
function link_receive(link, socket, raw) {
  if (link.socket !== socket) {
    return
  }

  let msg = null

  try {
    msg = JSON.parse(raw)
  }
  catch (err) {
    return
  }

  let d = msg.d || {}

  // Hello: identify, answering the auth challenge when the server has a password set.
  // Only "General" events are needed (they include CustomEvent).
  if (msg.op === 0) {
    let identify = { rpcVersion: OBS_WS_RPC_VERSION, eventSubscriptions: OBS_WS_EVENTS_GENERAL }

    if (d.authentication) {
      identify.authentication = obs_ws_auth(link.password, d.authentication.salt, d.authentication.challenge)
    }

    socket.send(JSON.stringify({ op: 1, d: identify }))
  }
  else if (msg.op === 2) {
    link.retry_delay = REMOTE_RETRY_MIN
    link_set_status(link, `connected`)
  }
  else if ((msg.op === 5) && (d.eventType === `CustomEvent`)) {
    let data = d.eventData

    if (data && (data.app === REMOTE_APP)) {
      link.on_message(data)
    }
  }
}

// Broadcasts an OBText message to every other connected client. Returns whether it was sent
function link_send(link, data) {
  if (!link.socket || (link.status !== `connected`)) {
    return false
  }

  link.request_count += 1

  link.socket.send(JSON.stringify({
    op: 6,
    d: {
      requestType: `BroadcastCustomEvent`,
      requestId: `obtext-` + link.request_count,
      requestData: { eventData: { app: REMOTE_APP, ...data } }
    }
  }))

  return true
}

// A random id telling apart the pages / remotes on the same server
function make_peer_id() {
  return Math.random().toString(36).slice(2, 10)
}
