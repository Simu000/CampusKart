// tests/websocket.test.js — End-to-end WebSocket real-time chat unit/integration test
const { test, describe, after, before } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { WebSocket } = require('ws');
const { pool, createTestUser, cleanupUser } = require('./helpers');
const {
  attachWebSocketServer,
  closeWebSocketServer,
  emitNewMessage,
  emitConversationStatus,
} = require('../src/services/chatSocket');

function waitForEvent(ws, matchFn, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off('message', handler);
      reject(new Error('Timed out waiting for WebSocket event'));
    }, timeoutMs);
    const handler = (raw) => {
      const parsed = JSON.parse(String(raw));
      if (matchFn(parsed)) {
        clearTimeout(timer);
        ws.off('message', handler);
        resolve(parsed);
      } else if (parsed.type === 'error') {
        clearTimeout(timer);
        ws.off('message', handler);
        reject(new Error(`Unexpected WebSocket error: ${parsed.message}`));
      }
    };
    ws.on('message', handler);
  });
}

describe('Real-Time Chat WebSocket Hub', () => {
  let buyer;
  let seller;
  let server;
  let port;

  before(async () => {
    buyer = await createTestUser({ verified: true, fullName: 'WS Buyer' });
    seller = await createTestUser({ verified: true, fullName: 'WS Seller' });

    server = http.createServer((_req, res) => {
      res.statusCode = 404;
      res.end();
    });

    attachWebSocketServer(server, {
      assertChatParticipant: async (requestId, userId) => {
        const participants = [Number(buyer.user.id), Number(seller.user.id)];
        if (Number(requestId) !== 999 || !participants.includes(Number(userId))) {
          throw new Error('Conversation not found');
        }
      },
      sendMessageForRequest: async (requestId, userId, body, { clientMessageId } = {}) => {
        const msg = {
          id: `msg-${Date.now()}`,
          requestId: Number(requestId),
          senderId: Number(userId),
          senderName: Number(userId) === Number(buyer.user.id) ? 'WS Buyer' : 'WS Seller',
          body: String(body).trim(),
          createdAt: new Date().toISOString(),
        };
        emitNewMessage({
          requestId,
          buyerId: buyer.user.id,
          sellerId: seller.user.id,
          message: msg,
          conversation: {
            requestId: Number(requestId),
            lastMessage: msg.body,
            lastMessageAt: msg.createdAt,
          },
          clientMessageId,
        });
        return msg;
      },
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = server.address().port;
  });

  after(async () => {
    closeWebSocketServer();
    await new Promise((resolve) => server.close(resolve));
    await cleanupUser(buyer.user.id);
    await cleanupUser(seller.user.id);
    await pool.end();
  });

  test('Broadcasts real-time messages and closure events between participants', async () => {
    const connect = (token) =>
      new Promise((resolve, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?token=${encodeURIComponent(token)}`);
        ws.once('open', () => resolve(ws));
        ws.once('error', reject);
      });

    const buyerWs = await connect(buyer.token);
    const sellerWs = await connect(seller.token);

    try {
      const buyerJoinPromise = waitForEvent(buyerWs, (e) => e.type === 'joined');
      const sellerJoinPromise = waitForEvent(sellerWs, (e) => e.type === 'joined');

      buyerWs.send(JSON.stringify({ type: 'join', requestId: 999 }));
      sellerWs.send(JSON.stringify({ type: 'join', requestId: 999 }));

      await Promise.all([buyerJoinPromise, sellerJoinPromise]);

      const ackPromise = waitForEvent(buyerWs, (e) => e.type === 'message:ack' && e.clientMessageId === 'c-1');
      const deliveryPromise = waitForEvent(sellerWs, (e) => e.type === 'message:new');

      buyerWs.send(
        JSON.stringify({
          type: 'message:send',
          requestId: 999,
          body: 'Meet outside library at 4 PM?',
          clientMessageId: 'c-1',
        })
      );

      const [ack, delivered] = await Promise.all([ackPromise, deliveryPromise]);
      assert.equal(ack.message.body, 'Meet outside library at 4 PM?');
      assert.equal(delivered.message.body, 'Meet outside library at 4 PM?');
      assert.equal(Number(delivered.requestId), 999);

      const closedPromise = waitForEvent(buyerWs, (e) => e.type === 'conversation:closed');
      emitConversationStatus({
        requestId: 999,
        buyerId: buyer.user.id,
        sellerId: seller.user.id,
        status: 'COMPLETED',
      });
      const closedEvt = await closedPromise;
      assert.equal(closedEvt.status, 'COMPLETED');
    } finally {
      buyerWs.close();
      sellerWs.close();
    }
  });
});
