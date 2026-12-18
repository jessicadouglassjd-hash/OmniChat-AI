import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github-dark.css";
import type { Conversation, Message } from "./types";
import {
  createConversation as createConversationApi,
  deleteConversation,
  fetchConversation,
  fetchConversations,
  fetchModels,
  renameConversation,
  streamChat,
  updateConversationModel,
} from "./api/chat";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Bot,
  Check,
  ChevronDown,
  Code2,
  Command,
  Globe,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  Settings,
  Sparkles,
  Square,
  SquarePen,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import "./styles.css";

const suggestions = [
  {
    icon: Code2,
    title: "Write code",
    description: "Build, debug, and improve your code.",
    prompt: "Help me build a modern application using React and TypeScript.",
  },
  {
    icon: Sparkles,
    title: "Explore ideas",
    description: "Turn your ideas into something real.",
    prompt: "Give me five innovative AI startup ideas.",
  },
  {
    icon: Globe,
    title: "Learn something",
    description: "Understand complex topics simply.",
    prompt: "Explain how large language models work.",
  },
  {
    icon: Zap,
    title: "Work smarter",
    description: "Improve your productivity.",
    prompt: "Help me create a productive daily workflow.",
  },
];

function createId() {
  return crypto.randomUUID();
}

function createConversation(): Conversation {
  return {
    id: createId(),
    title: "New conversation",
    messages: [],
  };
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [input, setInput] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState("llama3.2");
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");
  const [showScrollButton, setShowScrollButton] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesAreaRef = useRef<HTMLDivElement>(null);
  const autoScrollRef = useRef(true);
  const initializationStartedRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const modelChangeInProgressRef = useRef(false);

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeId
  );

  const messages = activeConversation?.messages ?? [];

  useEffect(() => {
    if (initializationStartedRef.current) return;

    initializationStartedRef.current = true;

    loadModels();

    async function initializeConversations() {
      try {
        const savedConversations = await fetchConversations();

        if (savedConversations.length > 0) {
          setConversations(savedConversations);
          setActiveId(savedConversations[0].id);

          const selectedConversation = await fetchConversation(
            savedConversations[0].id
          );

          setConversations((current) =>
            current.map((conversation) =>
              conversation.id === selectedConversation.id
                ? {
                    ...conversation,
                    ...selectedConversation,
                    messages: selectedConversation.messages ?? [],
                  }
                : conversation
            )
          );

          if (savedConversations[0].model) {
            setSelectedModel(savedConversations[0].model);
          }
        } else {
          const created = await createConversationApi(
            "New chat",
            "llama3.2"
          );

          setConversations([{ ...created, messages: [] }]);
          setActiveId(created.id);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not initialize conversations."
        );
      }
    }

    void initializeConversations();
  }, []);

  useEffect(() => {
    const element = messagesAreaRef.current;

    if (element && autoScrollRef.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [messages, loading]);

  async function loadModels() {
    try {
      const availableModels = await fetchModels();

      setModels(availableModels);
      setConnected(true);

      if (availableModels.length > 0) {
        setSelectedModel((current) =>
          availableModels.includes(current)
            ? current
            : availableModels[0]
        );
      }
    } catch {
      setConnected(false);
    }
  }
  
  async function handleModelChange(model: string) {
    const conversationId = activeId;
    const previousModel = selectedModel;

    if (!conversationId || modelChangeInProgressRef.current) {
      return;
    }

    // Update the UI immediately.
    setSelectedModel(model);
    setModelMenuOpen(false);
    setError("");

    modelChangeInProgressRef.current = true;

    try {
      await updateConversationModel(conversationId, model);

      // Save the selected model in the local conversation state.
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? { ...conversation, model }
            : conversation
        )
      );
    } catch (err) {
      // Restore the previous selection if saving fails.
      if (activeId === conversationId) {
        setSelectedModel(previousModel);
      }

      setError(
        err instanceof Error
          ? err.message
          : "Could not update the selected model."
      );
    } finally {
      modelChangeInProgressRef.current = false;
    }
  }


  function updateMessages(nextMessages: Message[]) {
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === activeId
          ? { ...conversation, messages: nextMessages }
          : conversation
      )
    );
  }

  async function newChat() {
    try {
      const created = await createConversationApi(
        "New chat",
        selectedModel
      );

      const conversation: Conversation = {
        ...created,
        messages: [],
      };

      setConversations((current) => [conversation, ...current]);
      setActiveId(conversation.id);
      setInput("");
      setError("");
      setSidebarOpen(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create a new conversation."
      );
    }
  }

  async function selectChat(id: string) {
    setActiveId(id);
    setInput("");
    setError("");
    setSidebarOpen(false);

    try {
      const conversation = await fetchConversation(id);

      setConversations((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                ...conversation,
                messages: conversation.messages ?? [],
              }
            : item
        )
      );

      if (conversation.model) {
        setSelectedModel(conversation.model);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load this conversation."
      );
    }
  }

  async function deleteChat(id: string) {
    try {
      await deleteConversation(id);

      const remaining = conversations.filter((item) => item.id !== id);

      if (remaining.length === 0) {
        const created = await createConversationApi(
          "New chat",
          selectedModel
        );

        setConversations([{ ...created, messages: [] }]);
        setActiveId(created.id);
      } else {
        setConversations(remaining);

        if (activeId === id) {
          const nextConversation = await fetchConversation(remaining[0].id);

          setConversations((current) =>
            current.map((item) =>
              item.id === nextConversation.id
                ? {
                    ...item,
                    ...nextConversation,
                    messages: nextConversation.messages ?? [],
                  }
                : item
            )
          );

          setActiveId(remaining[0].id);

          if (nextConversation.model) {
            setSelectedModel(nextConversation.model);
          }
        }
      }

      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not delete conversation."
      );
    }
  }

  async function sendMessage(customPrompt?: string) {
    const prompt = (customPrompt ?? input).trim();

    if (!prompt || loading || !activeId) return;

    if (!connected) {
      setError(
        "Backend is not connected. Start your FastAPI server and try again."
      );
      return;
    }

    setInput("");
    setError("");
    setLoading(true);

    const userMessage: Message = {
      id: createId(),
      role: "user",
      content: prompt,
    };

    const assistantMessage: Message = {
      id: createId(),
      role: "assistant",
      content: "",
    };

    const currentMessages = activeConversation?.messages ?? [];

    const nextMessages = [
      ...currentMessages,
      userMessage,
      assistantMessage,
    ];

    updateMessages(nextMessages);

    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === activeId
          ? {
              ...conversation,
              title:
                conversation.messages.length === 0
                  ? prompt.slice(0, 42) +
                    (prompt.length > 42 ? "..." : "")
                  : conversation.title,
              messages: nextMessages,
            }
          : conversation
      )
    );

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      if (currentMessages.length === 0) {
        const title =
          prompt.slice(0, 42) + (prompt.length > 42 ? "..." : "");

        await renameConversation(activeId, title);
      }

      await streamChat(
        [...currentMessages, userMessage],
        selectedModel,
        activeId,
        (token) => {
          setConversations((current) =>
            current.map((conversation) =>
              conversation.id === activeId
                ? {
                    ...conversation,
                    messages: conversation.messages.map((message) =>
                      message.id === assistantMessage.id
                        ? {
                            ...message,
                            content: message.content + token,
                          }
                        : message
                    ),
                  }
                : conversation
            )
          );
        },
        controller.signal
      );

      setConnected(true);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }

      const message =
        err instanceof Error ? err.message : "Something went wrong.";

      setError(message);

      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === activeId
            ? {
                ...conversation,
                messages: conversation.messages.map((item) =>
                  item.id === assistantMessage.id
                    ? {
                        ...item,
                        content:
                          item.content ||
                          "I couldn't complete that request. Please try again.",
                      }
                    : item
                ),
              }
            : conversation
        )
      );
    } finally {
      abortControllerRef.current = null;
      setLoading(false);
      textareaRef.current?.focus();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  function handleScroll() {
    const element = messagesAreaRef.current;
    if (!element) return;

    const distance =
      element.scrollHeight - element.scrollTop - element.clientHeight;

    autoScrollRef.current = distance < 120;

    setShowScrollButton(distance > 300);
  }

  const filteredConversations = conversations.filter((conversation) =>
    conversation.title.toLowerCase().includes(search.toLowerCase())
  );

  
  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div
          className="mobile-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-header">
          <div className="brand">
            <div className="brand-mark">
              <OrbitLogo />
            </div>
            <div className="brand-text">
              <span className="brand-name">OmniChat</span>
              <span className="brand-version">INTELLIGENCE WORKSPACE</span>
            </div>
          </div>

          <button
            className="icon-button mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <button className="new-chat-button" onClick={newChat}>
          <SquarePen size={17} />
          <span>New conversation</span>
          <span className="shortcut">⌘ K</span>
        </button>

        <div className="sidebar-search">
          <Search size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations..."
          />
        </div>

        <div className="history-heading">
          <span>YOUR WORKSPACE</span>
          <MoreHorizontal size={17} />
        </div>

        <div className="conversation-list">
          {filteredConversations.length === 0 && (
            <p className="empty-history">No conversations found.</p>
          )}

          {filteredConversations.map((conversation) => (
            <div
              key={conversation.id}
              className={`conversation-item ${
                activeId === conversation.id ? "active" : ""
              }`}
            >
              <button
                className="conversation-select"
                onClick={() => selectChat(conversation.id)}
              >
                <MessageSquare size={16} />
                <span>{conversation.title}</span>
              </button>

              <button
                className="delete-chat"
                onClick={() => deleteChat(conversation.id)}
                title="Delete conversation"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="sidebar-bottom">
          <div className="connection-card">
            <div className="connection-top">
              <div className="connection-icon">
                <Activity size={16} />
              </div>
              <div className="connection-copy">
                <strong>AI Engine</strong>
                <span>{connected ? "Connected" : "Not connected"}</span>
              </div>
              <span
                className={`status-dot ${connected ? "online" : "offline"}`}
              />
            </div>
            <div className="connection-description">
              {connected
                ? "Your local AI engine is ready."
                : "Waiting for your AI backend."}
            </div>
            <button className="refresh-link" onClick={loadModels}>
              Refresh connection
            </button>
          </div>

          <button className="profile-button">
            <div className="profile-avatar">O</div>
            <div className="profile-copy">
              <strong>OmniChat Workspace</strong>
              <span>Personal environment</span>
            </div>
            <Settings size={17} />
          </button>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button menu-button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu size={19} />
            </button>

            <div className="workspace-label">
              <span className="workspace-eyebrow">WORKSPACE</span>
              <strong>AI Assistant</strong>
            </div>
          </div>

          <div className="topbar-right">
            <div className="engine-indicator">
              <span
                className={`status-dot ${connected ? "online" : "offline"}`}
              />
              {connected ? "Engine online" : "Engine offline"}
            </div>

            <div className="model-selector-wrapper">
              <button
                className="model-selector"
                onClick={() => setModelMenuOpen(!modelMenuOpen)}
              >
                <Bot size={16} />
                <span>{selectedModel}</span>
                <ChevronDown size={14} />
              </button>

              {modelMenuOpen && (
                <div className="model-dropdown">
                  <div className="dropdown-heading">SELECT MODEL</div>
                  {models.length === 0 && (
                    <div className="dropdown-empty">
                      No models available
                    </div>
                  )}
                  {models.map((model) => (
                    <button
                      key={model}
                      className={`model-option ${
                        selectedModel === model ? "selected" : ""
                      }`}
                      onClick={() => handleModelChange(model)}
                    >
                      <Bot size={15} />
                      <span>{model}</span>
                      {selectedModel === model && (
                        <Check size={15} />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        <section
          className="messages-area"
          ref={messagesAreaRef}
          onScroll={handleScroll}
        >
          {messages.length === 0 ? (
            <div className="welcome-container">
              <div className="welcome-orb-wrapper">
                <div className="orb-ring orb-ring-one" />
                <div className="orb-ring orb-ring-two" />
                <div className="welcome-orb">
                  <OrbitLogo />
                </div>
                <div className="orb-spark orb-spark-one">
                  <Sparkles size={15} />
                </div>
                <div className="orb-spark orb-spark-two">
                  <Zap size={13} />
                </div>
              </div>

              <div className="welcome-label">
                <span className="welcome-label-dot" />
                YOUR INTELLIGENT WORKSPACE
              </div>

              <h1>
                Intelligence,
                <br />
                <span>without limits.</span>
              </h1>

              <p className="welcome-description">
                Think bigger, create faster, and explore new possibilities.
                What would you like to work on today?
              </p>

              <div className="suggestion-grid">
                {suggestions.map((suggestion) => {
                  const Icon = suggestion.icon;

                  return (
                    <button
                      className="suggestion-card"
                      key={suggestion.title}
                      onClick={() => sendMessage(suggestion.prompt)}
                    >
                      <div className="suggestion-icon">
                        <Icon size={19} />
                      </div>
                      <div className="suggestion-content">
                        <strong>{suggestion.title}</strong>
                        <span>{suggestion.description}</span>
                      </div>
                      <ArrowUp
                        className="suggestion-arrow"
                        size={16}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="welcome-footer">
                <span className="footer-line" />
                <span>ONE WORKSPACE. ENDLESS POSSIBILITIES.</span>
                <span className="footer-line" />
              </div>
            </div>
          ) : (
            <div className="conversation-content">
              <div className="conversation-heading">
                <span>CONVERSATION</span>
                <span>{messages.length} messages</span>
              </div>

              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`message-row ${message.role}`}
                >
                  <div
                    className={`message-avatar ${
                      message.role === "assistant" ? "ai-avatar" : "user-avatar"
                    }`}
                  >
                    {message.role === "assistant" ? (
                      <OrbitLogo />
                    ) : (
                      "U"
                    )}
                  </div>

                  <div className="message-body">
                    <div className="message-meta">
                      <strong>
                        {message.role === "assistant"
                          ? "OmniChat AI"
                          : "You"}
                      </strong>
                      {message.role === "assistant" && (
                        <span className="ai-label">AI ASSISTANT</span>
                      )}
                    </div>

                    <div className="message-text">
                      {message.content ? (
                        message.role === "assistant" ? (
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            rehypePlugins={[rehypeHighlight]}
                          >
                            {message.content}
                          </ReactMarkdown>
                        ) : (
                          message.content
                        )
                      ) : (
                        <span className="typing-indicator">
                          <i />
                          <i />
                          <i />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {loading && (
                <div className="streaming-label">
                  <span className="streaming-dot" />
                  OmniChat is thinking...
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}

          {showScrollButton && (
            <button
              className="scroll-bottom-button"
              onClick={() => {
                autoScrollRef.current = true;

                messagesAreaRef.current?.scrollTo({
                  top: messagesAreaRef.current.scrollHeight,
                  behavior: "smooth",
                });

                setShowScrollButton(false);
              }}
              aria-label="Scroll to bottom"
            >
              <ArrowDown size={18} />
            </button>
          )}
        </section>

        <footer className="composer-area">
          {error && (
            <div className="error-message">
              <span>{error}</span>
              <button onClick={() => setError("")}>
                <X size={15} />
              </button>
            </div>
          )}

          <div className="composer">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Message OmniChat AI..."
              rows={1}
              disabled={loading}
            />

            <div className="composer-bottom">
              <div className="composer-tools">
                <span className="composer-model">
                  <Bot size={14} />
                  {selectedModel}
                </span>
                <span className="composer-hint">
                  <Command size={12} /> Enter to send
                </span>
              </div>

              <button
                className="send-button"
                disabled={!loading && !input.trim()}
                onClick={() => {
                  if (loading) {
                    abortControllerRef.current?.abort();
                  } else {
                    sendMessage();
                  }
                }}
                aria-label={loading ? "Stop generation" : "Send message"}
                title={loading ? "Stop generation" : "Send message"}
              >
                {loading ? <Square size={14} fill="currentColor" /> : <Send size={17} />}
              </button>
            </div>
          </div>

          <div className="composer-disclaimer">
            OmniChat AI can make mistakes. Verify important information.
          </div>
        </footer>
      </main>
    </div>
  );
}

function OrbitLogo() {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="orbit-logo"
    >
      <circle
        cx="20"
        cy="20"
        r="12"
        stroke="currentColor"
        strokeWidth="2"
        opacity=".8"
      />
      <ellipse
        cx="20"
        cy="20"
        rx="17"
        ry="7"
        transform="rotate(-42 20 20)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle cx="29" cy="10" r="3" fill="currentColor" />
      <circle cx="20" cy="20" r="3" fill="currentColor" />
    </svg>
  );
}
