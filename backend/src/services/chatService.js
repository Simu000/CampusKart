// src/services/chatService.js — Shared chat validation, persistence & WebSocket broadcast
const pool = require('../db/pool');
const { mongoose } = require('../db/mongo');
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const { isEitherBlocked } = require('../repositories/blockRepository');
const { emitNewMessage } = require('./chatSocket');
const {
  ApiError,
  NotFoundError,
  BadRequestError,
  ForbiddenError,
  ConflictError,
} = require('../middleware/errors');

function ensureMongoConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(
      503,
      'Private messaging is currently unavailable because MongoDB is not connected. Please configure MONGO_URI in backend/.env'
    );
  }
}

async function assertChatParticipant(requestId, userId, { requireAccepted = false } = {}) {
  const numericRequestId = Number(requestId);
  if (!Number.isInteger(numericRequestId) || numericRequestId <= 0) {
    throw new NotFoundError('Conversation not found');
  }

  const reqResult = await pool.query('SELECT * FROM item_requests WHERE id = $1', [numericRequestId]);
  const itemReq = reqResult.rows[0];
  if (!itemReq) throw new NotFoundError('Conversation not found');

  if (Number(userId) !== Number(itemReq.buyer_id) && Number(userId) !== Number(itemReq.seller_id)) {
    throw new NotFoundError('Conversation not found');
  }

  if (itemReq.status === 'PENDING' || itemReq.status === 'DECLINED') {
    throw new ForbiddenError('Chat becomes accessible only after the seller accepts the request');
  }

  if (requireAccepted && itemReq.status !== 'ACCEPTED') {
    throw new ConflictError('Messaging is closed because this exchange is no longer active');
  }

  return itemReq;
}

async function getMessagesForRequest(requestId, userId) {
  await assertChatParticipant(requestId, userId);
  ensureMongoConnected();

  const msgs = await Message.find({ requestId: Number(requestId) })
    .sort({ createdAt: 1 })
    .lean();

  return msgs.map((m) => ({
    id: m._id.toString(),
    requestId: Number(m.requestId),
    senderId: Number(m.senderId),
    senderName: m.senderName || 'Student',
    body: m.body,
    createdAt: m.createdAt,
  }));
}

async function sendMessageForRequest(requestId, userId, rawBody, { clientMessageId = null } = {}) {
  const numericRequestId = Number(requestId);
  const itemReq = await assertChatParticipant(numericRequestId, userId, { requireAccepted: true });

  const blocked = await isEitherBlocked(itemReq.buyer_id, itemReq.seller_id);
  if (blocked) {
    throw new ConflictError('Messaging is restricted due to user blocking');
  }

  if (!rawBody || !String(rawBody).trim()) {
    throw new BadRequestError('Message body cannot be empty');
  }

  const trimmedBody = String(rawBody).trim();
  if (trimmedBody.length > 2000) {
    throw new BadRequestError('Message cannot exceed 2000 characters');
  }

  ensureMongoConnected();

  const [participantsRes, listingRes] = await Promise.all([
    pool.query('SELECT id, full_name FROM users WHERE id = ANY($1::bigint[])', [
      [Number(itemReq.buyer_id), Number(itemReq.seller_id)],
    ]),
    pool.query('SELECT title FROM listings WHERE id = $1', [itemReq.listing_id]),
  ]);

  const nameById = new Map(participantsRes.rows.map((u) => [Number(u.id), u.full_name]));
  const senderName = nameById.get(Number(userId)) || 'Student';
  const buyerName = nameById.get(Number(itemReq.buyer_id)) || 'Student';
  const sellerName = nameById.get(Number(itemReq.seller_id)) || 'Student';
  const listingTitle = listingRes.rows[0]?.title || '';

  const newMsg = await Message.create({
    requestId: numericRequestId,
    senderId: Number(userId),
    senderName,
    body: trimmedBody,
  });

  const now = new Date();
  const updatedConv = await Conversation.findOneAndUpdate(
    { requestId: numericRequestId },
    {
      $set: {
        listingId: Number(itemReq.listing_id),
        listingTitle,
        buyerId: Number(itemReq.buyer_id),
        buyerName,
        sellerId: Number(itemReq.seller_id),
        sellerName,
        lastMessage: trimmedBody.substring(0, 100),
        lastMessageAt: now,
      },
      $setOnInsert: {
        createdAt: now,
      },
    },
    { upsert: true, new: true }
  ).lean();

  const messageDto = {
    id: newMsg._id.toString(),
    requestId: Number(newMsg.requestId),
    senderId: Number(newMsg.senderId),
    senderName: newMsg.senderName,
    body: newMsg.body,
    createdAt: newMsg.createdAt,
  };

  const conversationDto = updatedConv
    ? {
        id: updatedConv._id.toString(),
        requestId: Number(updatedConv.requestId),
        listingId: Number(updatedConv.listingId),
        listingTitle: updatedConv.listingTitle,
        buyerId: Number(updatedConv.buyerId),
        buyerName: updatedConv.buyerName,
        sellerId: Number(updatedConv.sellerId),
        sellerName: updatedConv.sellerName,
        lastMessage: updatedConv.lastMessage,
        lastMessageAt: updatedConv.lastMessageAt || updatedConv.updatedAt,
      }
    : null;

  emitNewMessage({
    requestId: numericRequestId,
    buyerId: itemReq.buyer_id,
    sellerId: itemReq.seller_id,
    message: messageDto,
    conversation: conversationDto,
    clientMessageId,
  });

  return messageDto;
}

module.exports = {
  assertChatParticipant,
  getMessagesForRequest,
  sendMessageForRequest,
};
