import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageCircle, X, Send, Sparkles, Bot, User } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import './ChatWidget.css';

export default function ChatWidget() {
    const { state, dispatch, api } = useApp();
    const navigate = useNavigate();
    const [message, setMessage] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [state.chatMessages, isTyping]);

    // Initialize chat on first open
    useEffect(() => {
        if (state.isChatOpen && state.chatMessages.length === 0) {
            if (!state.isAuthenticated) {
                dispatch({
                    type: 'ADD_CHAT_MESSAGE',
                    payload: {
                        role: 'assistant',
                        content: '⚠️ **Please login to use the chatbot service!**\n\nCreate an account to get personalized career advice, CV reviews, and skill roadmaps.',
                        timestamp: new Date().toISOString(),
                    }
                });
            } else {
                dispatch({
                    type: 'ADD_CHAT_MESSAGE',
                    payload: {
                        role: 'assistant',
                        content: '👋 Hi! I\'m GradLink AI, your personal career advisor.\n\nAsk me anything! I can help with career readiness, coding questions, general advice, or CV tips.',
                        timestamp: new Date().toISOString(),
                    }
                });
            }
        }
    }, [state.isChatOpen, state.isAuthenticated, state.chatMessages.length, dispatch]);

    const handleSend = async () => {
        const text = message.trim();
        if (!text || isTyping) return;

        // Add user message
        dispatch({
            type: 'ADD_CHAT_MESSAGE',
            payload: { role: 'user', content: text, timestamp: new Date().toISOString() },
        });
        setMessage('');
        setIsTyping(true);

        try {
            const data = await api.sendChatMessage(text, state.chatMessages);
            if (data.success) {
                dispatch({
                    type: 'ADD_CHAT_MESSAGE',
                    payload: { role: 'assistant', content: data.response, timestamp: data.timestamp },
                });
            }
        } catch (err) {
            dispatch({
                type: 'ADD_CHAT_MESSAGE',
                payload: {
                    role: 'assistant',
                    content: `⚠️ ${err.message || 'Failed to get AI response. Please check your internet connection and try again.'}`,
                    timestamp: new Date().toISOString(),
                },
            });
        }

        setIsTyping(false);
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const suggestions = [
        'What\'s my career readiness?',
        'What should I learn next?',
        'Give me CV tips',
        'Show my progress',
    ];

    const renderMarkdown = (text) => {
        if (!text) return '';
        // Escape HTML entities first to prevent XSS
        const escaped = text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
        
        // Handle custom navigation links [Label](nav:/path)
        const withNavLinks = escaped.replace(/\[(.*?)\]\(nav:(.*?)\)/g, '<button class="chat-nav-link" onclick="window.location.hash=\'#$2\'; window.dispatchEvent(new CustomEvent(\'chat-navigate\', {detail: \'$2\'}))">$1</button>');

        // Then apply safe markdown formatting
        return withNavLinks
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\n/g, '<br/>');
    };

    useEffect(() => {
        const handleChatNav = (e) => {
            const path = e.detail;
            navigate(path);
            if (window.innerWidth < 768) {
                dispatch({ type: 'TOGGLE_CHAT' });
            }
        };
        window.addEventListener('chat-navigate', handleChatNav);
        return () => window.removeEventListener('chat-navigate', handleChatNav);
    }, [navigate, dispatch]);

    return (
        <>
            <button
                className={`chat-toggle ${state.isChatOpen ? 'open' : ''}`}
                onClick={() => dispatch({ type: 'TOGGLE_CHAT' })}
                id="chat-toggle-btn"
            >
                {state.isChatOpen ? <X size={22} /> : <MessageCircle size={22} />}
            </button>

            {state.isChatOpen && (
                <div className="chat-panel">
                    <div className="chat-header">
                        <div className="chat-header-info">
                            <div className="chat-avatar"><Bot size={20} /></div>
                            <div>
                                <div className="chat-header-name">AI Career Advisor</div>
                                <div className="chat-header-status">
                                    <span className="status-dot" /> Online
                                </div>
                            </div>
                        </div>
                        <button className="btn btn-ghost btn-sm" onClick={() => dispatch({ type: 'TOGGLE_CHAT' })}>
                            <X size={18} />
                        </button>
                    </div>

                    <div className="chat-messages">
                        {state.chatMessages.map((msg, i) => (
                            <div key={i} className={`chat-message ${msg.role}`}>
                                <div className="chat-message-avatar">
                                    {msg.role === 'assistant' ? <Bot size={16} /> : <User size={16} />}
                                </div>
                                <div className="chat-message-content">
                                    <div
                                        className="chat-message-text"
                                        dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }}
                                    />
                                    <div className="chat-message-time">
                                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                </div>
                            </div>
                        ))}

                        {isTyping && (
                            <div className="chat-message assistant">
                                <div className="chat-message-avatar"><Bot size={16} /></div>
                                <div className="chat-typing">
                                    <span /><span /><span />
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {state.isAuthenticated && state.chatMessages.length <= 1 && (
                        <div className="chat-suggestions">
                            {suggestions.map((s, i) => (
                                <button key={i} className="chat-suggestion-btn" onClick={() => setMessage(s)}>
                                    {s}
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="chat-input-area">
                        <input
                            ref={inputRef}
                            type="text"
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder={!state.isAuthenticated ? "Please login to chat" : "Ask me anything..."}
                            className="chat-input"
                            disabled={isTyping || !state.isAuthenticated}
                        />
                        <button
                            className="chat-send-btn"
                            onClick={handleSend}
                            disabled={!message.trim() || isTyping || !state.isAuthenticated}
                        >
                            <Send size={18} />
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}
