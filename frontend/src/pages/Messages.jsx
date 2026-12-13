import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { chatSocket } from '../services/chatSocket.js';

function MessageBubbleIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function ItemTagIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    </svg>
  );
}

export default function Messages() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/conversations')
      .then((data) => {
        setConversations(data || []);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load conversations');
      })
      .finally(() => {
        setLoading(false);
      });

    const unsub = chatSocket.subscribe((event) => {
      if (event.type === 'message:new' && event.conversation) {
        setConversations((prev) => {
          const idx = prev.findIndex((c) => Number(c.requestId) === Number(event.requestId));
          if (idx === -1) {
            return [event.conversation, ...prev];
          }
          const updated = { ...prev[idx], ...event.conversation };
          const rest = prev.filter((_, i) => i !== idx);
          return [updated, ...rest];
        });
      } else if (event.type === 'conversation:new' && event.conversation) {
        setConversations((prev) => {
          const exists = prev.some((c) => Number(c.requestId) === Number(event.conversation.requestId));
          if (exists) return prev;
          return [event.conversation, ...prev];
        });
      }
    });

    return unsub;
  }, []);

  return (
    <div className="messages-page">
      <div className="messages-header">
        <h1>Private Messages</h1>
        <p className="muted">
          Real-time conversations for your accepted marketplace requests.
        </p>
      </div>

      {error && <p className="error">{error}</p>}

      {loading && <p className="muted">Loading conversations...</p>}

      {!loading && conversations.length === 0 && (
        <div className="state messages-empty">
          <div className="messages-empty-icon">
            <MessageBubbleIcon />
          </div>
          <h3>No Active Conversations</h3>
          <p className="muted">
            Private chat unlocks as soon as an item request is accepted by the seller.
          </p>
          <Link to="/requests" className="btn">
            View My Requests
          </Link>
        </div>
      )}

      <div className="messages-list">
        {conversations.map((c) => {
          const isBuyer = user?.id === c.buyerId;
          const peerName = isBuyer ? c.sellerName : c.buyerName;
          const roleBadge = isBuyer ? 'Seller' : 'Buyer';
          const timeStr = c.lastMessageAt
            ? new Date(c.lastMessageAt).toLocaleDateString([], {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : '';

          return (
            <Link
              key={c.id || c.requestId}
              to={`/chat/${c.requestId}`}
              className="conversation-card"
            >
              <div className="conversation-top">
                <div className="conversation-peer">
                  <span className="conversation-name">{peerName}</span>
                  <span className="role-badge">{roleBadge}</span>
                </div>
                {timeStr && <span className="conversation-time">{timeStr}</span>}
              </div>

              <div className="conversation-listing">
                <ItemTagIcon />
                <span>{c.listingTitle}</span>
              </div>

              <p className="conversation-preview">
                {c.lastMessage ? c.lastMessage : 'Tap to open chat and coordinate exchange...'}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
