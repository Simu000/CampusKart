// src/routes/conversations.js — Private Conversations & Chat using MongoDB
const express = require('express');
const pool = require('../db/pool');
const { mongoose } = require('../db/mongo');
const Conversation = require('../models/Conversation');
const { authenticate } = require('../middleware/auth');
const {
  getMessagesForRequest,
  sendMessageForRequest,
} = require('../services/chatService');

const router = express.Router();

// GET /api/v1/conversations — List all active conversations for the logged-in student
router.get('/', authenticate, async (req, res, next) => {
  try {
    const userId = Number(req.userId);

    // If MongoDB is connected, fetch from MongoDB Conversation collection
    if (mongoose.connection.readyState === 1) {
      const convs = await Conversation.find({
        $or: [{ buyerId: userId }, { sellerId: userId }],
      })
        .sort({ updatedAt: -1 })
        .lean();

      return res.json({
        success: true,
        data: convs.map(c => ({
          id: c._id.toString(),
          requestId: c.requestId,
          listingId: c.listingId,
          listingTitle: c.listingTitle,
          buyerId: c.buyerId,
          buyerName: c.buyerName,
          sellerId: c.sellerId,
          sellerName: c.sellerName,
          lastMessage: c.lastMessage,
          lastMessageAt: c.lastMessageAt || c.updatedAt,
        })),
      });
    }

    // Fallback to PostgreSQL accepted requests
    const pgRes = await pool.query(
      `SELECT r.id AS request_id, r.listing_id, r.buyer_id, r.seller_id,
              l.title AS listing_title,
              b.full_name AS buyer_name,
              s.full_name AS seller_name,
              r.updated_at
       FROM item_requests r
       JOIN listings l ON l.id = r.listing_id
       JOIN users b ON b.id = r.buyer_id
       JOIN users s ON s.id = r.seller_id
       WHERE (r.buyer_id = $1 OR r.seller_id = $1)
         AND r.status IN ('ACCEPTED', 'COMPLETED')
       ORDER BY r.updated_at DESC`,
      [userId]
    );

    res.json({
      success: true,
      data: pgRes.rows.map(r => ({
        id: String(r.request_id),
        requestId: Number(r.request_id),
        listingId: Number(r.listing_id),
        listingTitle: r.listing_title,
        buyerId: Number(r.buyer_id),
        buyerName: r.buyer_name,
        sellerId: Number(r.seller_id),
        sellerName: r.seller_name,
        lastMessage: '',
        lastMessageAt: r.updated_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/conversations/:requestId/messages
router.get('/:requestId/messages', authenticate, async (req, res, next) => {
  try {
    const data = await getMessagesForRequest(req.params.requestId, req.userId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/conversations/:requestId/messages
router.post('/:requestId/messages', authenticate, async (req, res, next) => {
  try {
    const data = await sendMessageForRequest(req.params.requestId, req.userId, req.body?.body);
    res.status(201).json({
      success: true,
      message: 'Message sent',
      data,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
