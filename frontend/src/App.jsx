import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { 
  Send, 
  LogOut, 
  Users, 
  MessageSquare, 
  User, 
  CheckCheck,
  Loader2
} from 'lucide-react';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://127.0.0.1:5000'
    : `${window.location.protocol}//${window.location.hostname}:5000`);

function App() {
  const [username, setUsername] = useState(localStorage.getItem('chat_username') || '');
  const [loginInput, setLoginInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState({});
  const [connected, setConnected] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const socketRef = useRef(null);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  // Auto-scroll messages list to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, typingUsers]);

  // Fetch initial message history from the backend REST API
  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/messages`);
      if (response.ok) {
        const data = await response.json();
        setMessages(data);
      } else {
        console.error('Failed to fetch message history');
      }
    } catch (error) {
      console.error('Network error fetching history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  // Setup Socket Connection when username is active
  useEffect(() => {
    if (!username) return;

    // Fetch initial chat history
    fetchHistory();

    // Initialize socket connection with direct WebSocket transport for zero latency
    const socket = io(BACKEND_URL, {
      transports: ['websocket']
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      console.log('Connected to socket server');
      // Join chat room with username
      socket.emit('join', username);
    });

    socket.on('disconnect', () => {
      setConnected(false);
      console.log('Disconnected from socket server');
    });

    // Listen for new messages
    socket.on('message', (message) => {
      setMessages((prev) => [...prev, message]);
    });

    // Listen for online users lists
    socket.on('online_users', (users) => {
      // Filter out empty and current user from the listing if desired, 
      // but listing everyone (including self) is normal.
      setOnlineUsers(users);
    });

    // Listen for typing events
    socket.on('typing', ({ username: typingUser, isTyping }) => {
      setTypingUsers((prev) => {
        const updated = { ...prev };
        if (isTyping) {
          updated[typingUser] = true;
        } else {
          delete updated[typingUser];
        }
        return updated;
      });
    });

    // Clean up socket on component unmount / user logout
    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [username]);

  // Handle Login action
  const handleLogin = (e) => {
    e.preventDefault();
    const trimmed = loginInput.trim();
    if (!trimmed) return;
    
    localStorage.setItem('chat_username', trimmed);
    setUsername(trimmed);
  };

  // Handle Logout action
  const handleLogout = () => {
    if (socketRef.current && connected) {
      socketRef.current.emit('typing', { username, isTyping: false });
    }
    localStorage.removeItem('chat_username');
    setUsername('');
    setMessages([]);
    setOnlineUsers([]);
    setTypingUsers({});
  };

  // Handle Message Input Typing Events (with debounced typing indicator)
  const handleInputChange = (e) => {
    setInputText(e.target.value);

    if (!socketRef.current || !connected) return;

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socketRef.current.emit('typing', { username, isTyping: true });
    }

    // Debounce: Clear any existing timers, set a new timer
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      socketRef.current.emit('typing', { username, isTyping: false });
    }, 2000);
  };

  // Handle Send Message (via Socket.io for speed)
  const handleSendMessage = (e) => {
    e.preventDefault();
    const textToSend = inputText.trim();
    if (!textToSend || !socketRef.current || !connected) return;

    // Send via socket
    socketRef.current.emit('message', { username, text: textToSend });
    setInputText('');

    // Reset local typing indicator immediately
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    isTypingRef.current = false;
    socketRef.current.emit('typing', { username, isTyping: false });
  };

  // Helper to format timestamps beautifully
  const formatTime = (isoString) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  };

  // Helper to format dates for dividers
  const formatDate = (isoString) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
    } catch (e) {
      return '';
    }
  };

  // Login view
  if (!username) {
    return (
      <div className="auth-container">
        <div className="auth-card glass-panel">
          <div className="auth-logo">Message Aap</div>
          <div className="auth-subtitle">Real-Time Messaging Portal</div>
          
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label" htmlFor="username-input">Choose a Username</label>
              <div className="input-glow-wrapper">
                <User size={18} className="input-icon" />
                <input
                  type="text"
                  id="username-input"
                  className="form-input"
                  placeholder="Enter username..."
                  value={loginInput}
                  onChange={(e) => setLoginInput(e.target.value)}
                  maxLength={18}
                  required
                  autoFocus
                />
              </div>
            </div>
            
            <button type="submit" className="btn-primary">
              Enter Chat Room <Send size={16} />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Generate simple display string for typing indicator
  const getTypingText = () => {
    const activeTypers = Object.keys(typingUsers).filter((user) => user !== username);
    if (activeTypers.length === 0) return null;
    if (activeTypers.length === 1) return `${activeTypers[0]} is typing`;
    if (activeTypers.length === 2) return `${activeTypers[0]} and ${activeTypers[1]} are typing`;
    return 'Multiple users are typing';
  };

  // Main Chat Screen View
  return (
    <div className="chat-container glass-panel">
      {/* Sidebar - Online Users */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2 className="brand-title">Message Aap</h2>
          <div className="user-badge">
            <span className="online-dot pulsing"></span>
            <span>{username}</span>
          </div>
        </div>
        
        <div className="sidebar-content">
          <h3 className="section-title">Online Members ({onlineUsers.length})</h3>
          <ul className="user-list">
            {onlineUsers.map((user, idx) => (
              <li key={idx} className="user-item">
                <div className="user-avatar">
                  {user.substring(0, 2).toUpperCase()}
                </div>
                <div className="user-name">{user}</div>
                <span className="online-dot"></span>
              </li>
            ))}
          </ul>
        </div>
        
        <div className="logout-container">
          <button onClick={handleLogout} className="btn-secondary">
            <LogOut size={16} /> Disconnect
          </button>
        </div>
      </aside>

      {/* Main Room View */}
      <main className="chat-room">
        {/* Header bar */}
        <header className="chat-header">
          <div className="room-info">
            <div className="room-title"># global-chat</div>
            <div className="room-status">
              {connected ? 'Real-Time Connected' : 'Connecting...'}
            </div>
          </div>
          
          {/* Header Typing indicator */}
          {getTypingText() && (
            <div className="typing-indicator-header">
              {getTypingText()}
              <div className="typing-dots">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          )}
        </header>

        {/* Message Thread Scroll Container */}
        <div className="messages-list">
          {loadingHistory && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '1rem', color: 'var(--text-muted)' }}>
              <Loader2 size={24} className="animate-spin" /> Loading chat history...
            </div>
          )}
          
          {!loadingHistory && messages.length === 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', gap: '0.5rem' }}>
              <MessageSquare size={32} style={{ opacity: 0.4 }} />
              <p>No messages yet. Send a message to start the conversation!</p>
            </div>
          )}

          {messages.map((msg, index) => {
            const isMe = msg.username === username;
            
            // Check if we should render a date divider
            const prevMsg = index > 0 ? messages[index - 1] : null;
            const showDivider = !prevMsg || formatDate(prevMsg.timestamp) !== formatDate(msg.timestamp);

            return (
              <React.Fragment key={msg.id || index}>
                {showDivider && (
                  <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    margin: '1rem 0',
                    fontSize: '0.75rem',
                    color: 'var(--text-muted)',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em'
                  }}>
                    <span style={{ background: 'var(--glass-bg)', padding: '0.3rem 0.8rem', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
                      {formatDate(msg.timestamp)}
                    </span>
                  </div>
                )}
                
                <div className={`message-wrapper ${isMe ? 'me' : 'other'}`}>
                  {!isMe && <div className="message-meta">{msg.username}</div>}
                  <div className="message-bubble">
                    {msg.text}
                  </div>
                  <div className="message-footer">
                    <span>{formatTime(msg.timestamp)}</span>
                    {isMe && (
                      <span className="status-icon" title="Delivered">
                        <CheckCheck size={13} style={{ color: 'var(--primary)' }} />
                      </span>
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
          
          {getTypingText() && (
            <div className="message-wrapper other" style={{ margin: '0.2rem 0' }}>
              <div className="message-bubble" style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px dashed var(--glass-border)', padding: '0.6rem 1rem', display: 'flex', alignItems: 'center', gap: '0.6rem', borderBottomLeftRadius: '4px' }}>
                <span className="online-dot pulsing" style={{ width: '6px', height: '6px' }}></span>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{getTypingText()}</span>
                <div className="typing-dots">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar Footer */}
        <footer className="chat-footer">
          <form onSubmit={handleSendMessage} className="input-form">
            <div className="input-wrapper">
              <input
                type="text"
                className="chat-input"
                placeholder="Type a message..."
                value={inputText}
                onChange={handleInputChange}
                maxLength={400}
                required
              />
            </div>
            
            <button 
              type="submit" 
              className="btn-send"
              disabled={!inputText.trim() || !connected}
            >
              <Send size={18} />
            </button>
          </form>
        </footer>
      </main>
    </div>
  );
}

export default App;
