// src/services/chatSocket.js — Real-time WebSocket hub for CampusKart private chat
const { WebSocketServer, WebSocket } = require('ws');
const { verifyAuthToken } = require('../middleware/auth');

const userSockets = new Map(); // userId -> Set<WebSocket>
const roomSockets = new Map(); // requestId -> Set<WebSocket>

let wss = null;
let heartbeatTimer = null;

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function addToMapSet(map, key, ws) {
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(ws);
}

function removeFromMapSet(map, key, ws) {
  const set = map.get(key);
  if (!set) return;
  set.delete(ws);
  if (set.size === 0) map.delete(key);
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastToSet(set, payload, sentSockets) {
  if (!set) return;
  const serialized = JSON.stringify(payload);
  for (const client of set) {
    if (sentSockets && sentSockets.has(client)) continue;
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
      if (sentSockets) sentSockets.add(client);
    }
  }
}

function broadcastToParticipants({ requestId, buyerId, sellerId }, payload) {
  const sent = new Set();
  if (requestId !== undefined && requestId !== null) {
    broadcastToSet(roomSockets.get(Number(requestId)), payload, sent);
  }
  if (buyerId !== undefined && buyerId !== null) {
    broadcastToSet(userSockets.get(Number(buyerId)), payload, sent);
  }
  if (sellerId !== undefined && sellerId !== null) {
    broadcastToSet(userSockets.get(Number(sellerId)), payload, sent);
  }
}

function emitNewMessage({ requestId, buyerId, sellerId, message, conversation, clientMessageId }) {
  broadcastToParticipants(
    { requestId, buyerId, sellerId },
    {
      type: 'message:new',
      requestId: Number(requestId),
      message,
      conversation,
      clientMessageId: clientMessageId || null,
    }
  );
}

function emitConversationStatus({ requestId, buyerId, sellerId, status }) {
  broadcastToParticipants(
    { requestId, buyerId, sellerId },
    {
      type: 'conversation:closed',
      requestId: Number(requestId),
      status,
    }
  );
}

function emitConversationNew({ buyerId, sellerId, conversation }) {
  broadcastToParticipants(
    { buyerId, sellerId },
    {
      type: 'conversation:new',
      conversation,
    }
  );
}

/**
 * Attaches a WebSocket server at /ws onto an existing HTTP server.
 * handlers: { assertChatParticipant, sendMessageForRequest }
 */
function attachWebSocketServer(server, handlers = {}) {
  if (wss) return wss;

  wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', async (req, socket, head) => {
    let url;
    try {
      url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    } catch {
      socket.destroy();
      return;
    }

    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }

    const queryToken = url.searchParams.get('token');
    const cookies = parseCookies(req.headers.cookie);
    const token = queryToken || cookies.jwt_token;

    try {
      const authInfo = await verifyAuthToken(token);
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req, authInfo);
      });
    } catch {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      socket.destroy();
    }
  });

  wss.on('connection', (ws, _req, authInfo) => {
    ws.userId = authInfo.userId;
    ws.rooms = new Set();
    ws.isAlive = true;

    addToMapSet(userSockets, ws.userId, ws);
    sendJson(ws, { type: 'connected', userId: ws.userId });

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', async (raw) => {
      let data;
      try {
        data = JSON.parse(String(raw));
      } catch {
        sendJson(ws, { type: 'error', message: 'Invalid WebSocket message format' });
        return;
      }

      if (!data || typeof data.type !== 'string') return;

      if (data.type === 'ping') {
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (data.type === 'join') {
        const requestId = Number(data.requestId);
        if (!Number.isInteger(requestId) || requestId <= 0) {
          sendJson(ws, { type: 'error', message: 'Invalid request ID' });
          return;
        }
        try {
          if (handlers.assertChatParticipant) {
            await handlers.assertChatParticipant(requestId, ws.userId);
          }
          addToMapSet(roomSockets, requestId, ws);
          ws.rooms.add(requestId);
          sendJson(ws, { type: 'joined', requestId });
        } catch (err) {
          sendJson(ws, { type: 'error', requestId, message: err.message || 'Unable to join chat' });
        }
        return;
      }

      if (data.type === 'leave') {
        const requestId = Number(data.requestId);
        removeFromMapSet(roomSockets, requestId, ws);
        ws.rooms.delete(requestId);
        return;
      }

      if (data.type === 'message:send') {
        const requestId = Number(data.requestId);
        const clientMessageId = data.clientMessageId || null;
        if (!Number.isInteger(requestId) || requestId <= 0) {
          sendJson(ws, { type: 'error', clientMessageId, message: 'Invalid request ID' });
          return;
        }
        try {
          if (!handlers.sendMessageForRequest) {
            throw new Error('Chat handler unavailable');
          }
          const msg = await handlers.sendMessageForRequest(requestId, ws.userId, data.body, {
            clientMessageId,
          });
          sendJson(ws, {
            type: 'message:ack',
            requestId,
            clientMessageId,
            message: msg,
          });
        } catch (err) {
          sendJson(ws, {
            type: 'error',
            requestId,
            clientMessageId,
            message: err.message || 'Failed to send message',
          });
        }
      }
    });

    ws.on('close', () => {
      removeFromMapSet(userSockets, ws.userId, ws);
      for (const roomId of ws.rooms) {
        removeFromMapSet(roomSockets, roomId, ws);
      }
      ws.rooms.clear();
    });
  });

  heartbeatTimer = setInterval(() => {
    if (!wss) return;
    for (const client of wss.clients) {
      if (client.isAlive === false) {
        client.terminate();
        continue;
      }
      client.isAlive = false;
      client.ping();
    }
  }, 30000);
  if (typeof heartbeatTimer.unref === 'function') {
    heartbeatTimer.unref();
  }

  return wss;
}

function closeWebSocketServer() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (wss) {
    for (const client of wss.clients) {
      client.terminate();
    }
    wss.close();
    wss = null;
  }
  userSockets.clear();
  roomSockets.clear();
}

module.exports = {
  attachWebSocketServer,
  closeWebSocketServer,
  emitNewMessage,
  emitConversationStatus,
  emitConversationNew,
};
