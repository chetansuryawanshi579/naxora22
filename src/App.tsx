import { FormEvent, useEffect, useMemo, useRef, useState } from "react"
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom"
import type { Session } from "@supabase/supabase-js"
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, AudioLines, BarChart3, Check,
  ChevronDown, CircleHelp, Clipboard, Clock3, FileText, Globe2, Languages,
  LockKeyhole, LogOut, Menu, MessageSquare, MoreHorizontal, Paperclip, Plus, Search, Send,
  Eye, EyeOff, Settings2, ShieldCheck, Sparkles, WandSparkles, X, Zap,
} from "lucide-react"
import { createPortal } from "react-dom"
import { GlassButton } from "./components/ui/glass-button"
import { ensureWorkspaceSession, isSupabaseConfigured, supabase } from "./lib/supabase"
import "./usage.css"

type TaskId = "chat" | "translate" | "documents" | "guide" | "research" | "create" | "data"
type Message = { role: "user" | "assistant"; content: string; createdAt: number }
type SavedChat = { id: string; title: string; updatedAt: number; messages: Message[] }
type Attachment = { file: File; preview?: string }
type UsageSnapshot = { allowed: boolean; tier: "preview" | "free"; used: number; limit: number; remaining: number; code?: string }

const taskItems: { id: TaskId; label: string; description: string; icon: typeof MessageSquare; placeholder: string }[] = [
  { id: "chat", label: "AI Chat", description: "Ask anything, in your own words.", icon: MessageSquare, placeholder: "Ask anything…" },
  { id: "translate", label: "Translation", description: "Move between languages with context intact.", icon: Languages, placeholder: "Paste text to translate…" },
  { id: "documents", label: "Document assistant", description: "Summarize, simplify, and ask about files.", icon: FileText, placeholder: "Ask a question about your document…" },
  { id: "guide", label: "Smart task guide", description: "Turn an unfamiliar task into clear steps.", icon: Clipboard, placeholder: "What would you like help completing?" },
  { id: "research", label: "Research assistant", description: "Explore a topic and structure your findings.", icon: Search, placeholder: "What would you like to research?" },
  { id: "create", label: "Creation studio", description: "Draft, plan, and shape your next idea.", icon: WandSparkles, placeholder: "What would you like to create?" },
  { id: "data", label: "Data analysis", description: "Find patterns in a table or dataset.", icon: BarChart3, placeholder: "What would you like to learn from your data?" },
]

const plans = [
  { name: "Free", price: "$0", detail: "Free for as long as you need it", features: ["100 AI messages each day", "Chat, translate, and plan", "Basic document summaries", "A personal workspace"] },
  { name: "Pro", price: "$12", detail: "For your ideas in motion", features: ["More room to explore", "Advanced document help", "Research and planning", "Data analysis tools"] },
  { name: "Business", price: "Let’s talk", detail: "For teams building together", features: ["Flexible usage", "Productivity toolkit", "Team features, coming soon", "Dedicated support"] },
]

function getAccountName(user: Session["user"]) {
  for (const key of ["full_name", "name"]) {
    const value = user.user_metadata?.[key]
    if (typeof value === "string" && value.trim()) return value.trim()
  }
  return user.email?.split("@")[0] || "Free account"
}

function Logo({ compact = false }: { compact?: boolean }) {
  return <Link className={`brand ${compact ? "brand-compact" : ""}`} to="/" aria-label="Nexora AI home"><span className="brand-mark"><span /></span><span>NEXORA <b>AI</b></span></Link>
}

function PlanetScene() {
  return <div className="planet-scene" aria-hidden="true"><div className="starwash" /><div className="orbit orbit-back" /><div className="planet"><div className="planet-craters" /></div><div className="orbit orbit-front" /><div className="orbit-grain" /></div>
}

function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  return <header className="site-header"><div className="nav-shell"><Logo /><button className="mobile-menu" aria-label="Toggle navigation" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={19} /> : <Menu size={19} />}</button><nav className={menuOpen ? "nav-links nav-open" : "nav-links"}>
    <a href="/#features" onClick={() => setMenuOpen(false)}>Features</a><a href="/#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a><Link to="/pricing" onClick={() => setMenuOpen(false)}>Pricing</Link><a href="/#about" onClick={() => setMenuOpen(false)}>About</a>
  </nav><div className="nav-actions"><Link to="/login" className="nav-login">Log in</Link><GlassButton to="/app" kind="primary" className="nav-cta">Get started <ArrowUpRight size={15} /></GlassButton></div></div></header>
}

function Landing() {
  return <><SiteHeader /><main>
    <section className="hero-section"><PlanetScene /><div className="hero-copy"><div className="eyebrow"><span className="status-dot" /> YOUR DAY, IN A NEW ORBIT</div><h1>One AI.<br /><span>Infinite possibilities.</span></h1><p className="hero-lede">A little more clarity for whatever’s on your mind. Translate, understand, plan, and create—all in one calm workspace.</p><div className="hero-actions"><GlassButton to="/app" kind="primary">Start creating <ArrowRight size={16} /></GlassButton><a href="#features" className="text-link">Explore features <ArrowDown size={15} /></a></div><div className="hero-note"><ShieldCheck size={15} /> Your ideas stay yours. Connect your own AI workspace.</div></div><div className="hero-caption"><span>01 / A CLEARER KIND OF AI</span><span>MOVE YOUR CURSOR TO EXPLORE</span></div></section>
    <section className="ticker"><span>THOUGHTFUL BY DESIGN</span><i /><span>BUILT FOR EVERYDAY MOMENTS</span><i /><span>MADE TO MOVE WITH YOU</span></section>
    <section className="section-wrap features-section" id="features"><div className="section-heading"><div><span className="section-kicker">A SPACE FOR EVERY KIND OF THINKING</span><h2>From “where do I start?”<br /><em>to “that’s just right.”</em></h2></div><p>One flexible assistant, ready to meet the task in front of you. Start with a question and find your way forward.</p></div><div className="feature-grid">{taskItems.slice(1).map((item, i) => { const Icon = item.icon; return <Link to="/app" className={`feature-card feature-${i + 1}`} key={item.id}><div className="feature-top"><span className="feature-icon"><Icon size={19} /></span><span className="feature-index">0{i + 1}</span></div><h3>{item.label}</h3><p>{item.description}</p><span className="feature-arrow"><ArrowUpRight size={17} /></span></Link> })}</div></section>
    <section className="how-section" id="how-it-works"><div className="section-wrap how-inner"><div><span className="section-kicker">A SIMPLE WAY TO BEGIN</span><h2>Less setup.<br /><em>More momentum.</em></h2><p>Bring a question, a file, or a half-formed thought. Nexora gives it a place to go.</p><GlassButton to="/app" kind="secondary">Open your workspace <ArrowRight size={15} /></GlassButton></div><div className="steps-list"><div className="step-row"><span>01</span><div><h3>Choose your starting point</h3><p>Chat, translate, simplify a document, or start a draft.</p></div><Sparkles size={17} /></div><div className="step-row"><span>02</span><div><h3>Bring the context</h3><p>Share a prompt or attach a file when it helps.</p></div><Paperclip size={17} /></div><div className="step-row"><span>03</span><div><h3>Keep the useful bits</h3><p>Your connected workspace can save conversations for later.</p></div><Clock3 size={17} /></div></div></div></section>
    <section className="pricing-preview section-wrap" id="about"><div className="pricing-copy"><span className="section-kicker">ROOM TO GROW</span><h2>Good ideas deserve<br /><em>good tools.</em></h2><p>Start with the essentials. Find the right plan as your work takes shape.</p><Link to="/pricing" className="text-link">See plans <ArrowRight size={15} /></Link></div><div className="mini-plan"><div className="mini-plan-top"><span>THE STARTING POINT</span><span className="mini-tag">FREE</span></div><h3>Free</h3><p>Everyday help, right when you need it.</p><div className="mini-plan-bottom"><span><b>$0</b> / forever</span><Link to="/pricing" aria-label="Explore plans"><ArrowUpRight size={18} /></Link></div></div></section>
    <section className="closing-cta"><div className="closing-glow" /><span className="section-kicker">YOUR NEXT THING STARTS HERE</span><h2>A little help can<br />go a long way.</h2><GlassButton to="/app" kind="primary">Step inside <ArrowRight size={15} /></GlassButton></section>
  </main><SiteFooter /></>
}

function SiteFooter() {
  return <footer className="site-footer"><div className="footer-main"><Logo /><p>Make room for your next thought.</p><div className="footer-links"><Link to="/pricing">Plans</Link><a href="/#features">Features</a><Link to="/login">Log in</Link><a href="mailto:hello@nexora.ai">Contact</a></div></div><div className="footer-bottom"><span>© 2026 NEXORA AI</span><span>MADE FOR THE MANY THINGS YOU DO</span></div></footer>
}

function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const navigate = useNavigate()
  const [notice, setNotice] = useState("")
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const signup = mode === "signup"
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) {
      setNotice("Sign-in needs VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the frontend environment.")
      return
    }
    const form = new FormData(event.currentTarget)
    const email = String(form.get("email") ?? "").trim()
    const password = String(form.get("password") ?? "")
    const name = String(form.get("name") ?? "").trim()
    setBusy(true)
    setNotice("")
    try {
      if (signup) {
        const { data: sessionData } = await supabase.auth.getSession()
        if (sessionData.session?.user.is_anonymous) {
          const { error } = await supabase.auth.updateUser({ email, password, data: { full_name: name } }, { emailRedirectTo: `${window.location.origin}/app` })
          if (error) throw error
          const { data: updated, error: refreshError } = await supabase.auth.refreshSession()
          if (refreshError) throw refreshError
          if (updated.session && !updated.session.user.is_anonymous) navigate("/app")
          else setNotice("Check your email to confirm the address and finish creating your free account.")
        } else {
          const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: `${window.location.origin}/app` } })
          if (error) throw error
          if (data.session) navigate("/app")
          else setNotice("Check your email to confirm the address and finish creating your free account.")
        }
      } else {
        const { data: current } = await supabase.auth.getSession()
        if (current.session?.user.is_anonymous) await supabase.auth.signOut()
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        navigate("/app")
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Account access could not be completed. Please try again.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="auth-page">
      <div className="auth-side">
        <Link to="/" className="back-home"><ArrowLeft size={15} /> Back to home</Link>
        <PlanetScene />
        <div className="auth-quote"><span className="section-kicker">A CALMER WAY TO GET THINGS DONE</span><h2>Everyday help,<br /><em>in your own orbit.</em></h2></div>
      </div>
      <section className="auth-form-side"><div className="auth-box">
        <Logo />
        <span className="section-kicker">{signup ? "YOUR WORKSPACE STARTS HERE" : "GOOD TO SEE YOU AGAIN"}</span>
        <h1>{signup ? "Create your space" : "Welcome back"}</h1>
        <p className="auth-subtitle">{signup ? "Keep Nexora free forever, with 100 messages each day." : "Pick up where your ideas left off."}</p>
        <form onSubmit={submit} className="auth-form">
          <label>Email address<input name="email" type="email" placeholder="you@example.com" autoComplete="email" required /></label>
          {signup && <label>Your name<input name="name" type="text" placeholder="How should we call you?" autoComplete="name" required /></label>}
          <label>Password<div className="password-wrap"><input name="password" type={passwordVisible ? "text" : "password"} placeholder="At least 8 characters" autoComplete={signup ? "new-password" : "current-password"} minLength={8} required /><button type="button" className="password-toggle" aria-label={passwordVisible ? "Hide password" : "Show password"} aria-pressed={passwordVisible} onClick={() => setPasswordVisible(value => !value)}>{passwordVisible ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
          <GlassButton kind="primary" type="submit" disabled={busy} className="full-button">{busy ? "Please wait…" : signup ? "Create free account" : "Log in"}<ArrowRight size={16} /></GlassButton>
        </form>
        {notice && <div className="inline-notice" role="status"><CircleHelp size={16} /><span>{notice}</span></div>}
        <div className="auth-switch">{signup ? "Already have an account?" : "New to Nexora?"} <Link to={signup ? "/login" : "/signup"}>{signup ? "Log in" : "Create an account"}</Link></div>
        <p className="auth-privacy"><LockKeyhole size={13} /> Sign-in is handled by your connected Supabase project.</p>
      </div></section>
    </main>
  )
}

function Pricing() {
  const [yearly, setYearly] = useState(false)
  const [selected, setSelected] = useState("")
  return <><SiteHeader /><main className="pricing-page section-wrap"><div className="pricing-intro"><span className="section-kicker">PLANS THAT KEEP THINGS SIMPLE</span><h1>Find your <em>flow.</em></h1><p>Start small. Choose more room when you need it.</p><div className="billing-switch"><button className={!yearly ? "active" : ""} onClick={() => setYearly(false)}>Monthly</button><button className={yearly ? "active" : ""} onClick={() => setYearly(true)}>Yearly <span>Save 20%</span></button></div></div><div className="plans-grid">{plans.map((plan, index) => { const price = index === 1 && yearly ? "$9" : plan.price; return <article className={`plan-card ${index === 1 ? "plan-featured" : ""}`} key={plan.name}><div className="plan-card-top"><span>{plan.name.toUpperCase()}</span>{index === 1 && <span className="popular-tag">MOST FLEXIBLE</span>}</div><div className="plan-price">{price}<small>{index === 1 ? "/ month" : index === 0 ? "/ forever" : ""}</small></div><p className="plan-detail">{plan.detail}</p><button className="plan-choose" onClick={() => setSelected(plan.name)}>{index === 2 ? "Talk to us" : index === 0 ? "Start with Free" : "Choose Pro"}<ArrowRight size={15} /></button><div className="plan-divider" /><span className="includes-label">WHAT’S INCLUDED</span><ul>{plan.features.map(feature => <li key={feature}><Check size={14} />{feature}</li>)}</ul></article> })}</div><p className="pricing-footnote"><ShieldCheck size={14} /> Plan selection is a preview. Checkout and subscription management aren’t connected.</p>{selected && <div className="notice-overlay" role="presentation" onClick={() => setSelected("")}><div className="notice-modal" role="dialog" aria-modal="true" aria-labelledby="plan-title" onClick={event => event.stopPropagation()}><button className="modal-close" onClick={() => setSelected("")} aria-label="Close"><X size={17} /></button><span className="feature-icon"><Zap size={18} /></span><span className="section-kicker">{selected.toUpperCase()} PLAN</span><h2 id="plan-title">A good place to start.</h2><p>Plan selection is ready to connect. No payment has been taken and no subscription was created.</p><GlassButton kind="primary" to="/app" onClick={() => setSelected("")}>Explore the workspace <ArrowRight size={15} /></GlassButton></div></div>}</main><SiteFooter /></>
}

function readSavedChats(userId: string): SavedChat[] {
  try { const value = localStorage.getItem(`nexora.chats.${userId}`); return value ? JSON.parse(value) as SavedChat[] : [] } catch { return [] }
}

function toBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "")
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`))
    reader.readAsDataURL(file)
  })
}

function Workspace() {
  const navigate = useNavigate()
  const [task, setTask] = useState<TaskId>("chat")
  const [chats, setChats] = useState<SavedChat[]>([])
  const [chatId, setChatId] = useState<string>(() => crypto.randomUUID())
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState("")
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [language, setLanguage] = useState("English")
  const [sourceLanguage, setSourceLanguage] = useState("Auto-detect")
  const [targetLanguage, setTargetLanguage] = useState("English")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const [authReady, setAuthReady] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [usage, setUsage] = useState<UsageSnapshot | null>(null)
  const [copied, setCopied] = useState(-1)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [profileError, setProfileError] = useState("")
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const currentTask = useMemo(() => taskItems.find(item => item.id === task) ?? taskItems[0], [task])
  const languages = ["English", "Hindi", "Spanish", "French", "German", "Japanese", "Arabic", "Portuguese"]

  useEffect(() => {
    let active = true
    async function initializeWorkspace() {
      if (!isSupabaseConfigured || !supabase) {
        setNotice("Add the Supabase URL and anon key to this environment to enable the free preview.")
        setAuthReady(true)
        return
      }
      try {
        const currentSession = await ensureWorkspaceSession()
        if (!active) return
        setSession(currentSession)
        setChats(readSavedChats(currentSession.user.id))
        const response = await fetch("/api/usage", { headers: { Authorization: `Bearer ${currentSession.access_token}` } })
        const result = await response.json() as { usage?: UsageSnapshot; error?: string }
        if (!response.ok || !result.usage) throw new Error(result.error ?? "Usage tracking could not be loaded.")
        if (active) setUsage(result.usage)
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Your preview session could not be started.")
      } finally {
        if (active) setAuthReady(true)
      }
    }
    void initializeWorkspace()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!session) return
    try { localStorage.setItem(`nexora.chats.${session.user.id}`, JSON.stringify(chats)) } catch { /* Private browsing or full storage should not block the workspace. */ }
  }, [chats, session?.user.id])
  useEffect(() => { if (inputRef.current) { inputRef.current.style.height = "auto"; inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 180)}px` } }, [draft])

  function startNewChat() { setChatId(crypto.randomUUID()); setMessages([]); setTask("chat"); setDraft(""); setAttachments([]); setNotice(""); setSidebarOpen(false) }
  function openChat(chat: SavedChat) { setChatId(chat.id); setMessages(chat.messages); setTask("chat"); setNotice(""); setSidebarOpen(false) }
  function saveChat(nextMessages: Message[]) {
    if (!nextMessages.length) return
    const firstUser = nextMessages.find(message => message.role === "user")?.content ?? "New conversation"
    const title = firstUser.length > 38 ? `${firstUser.slice(0, 38).trim()}…` : firstUser
    const saved = { id: chatId, title, updatedAt: Date.now(), messages: nextMessages }
    setChats(previous => [saved, ...previous.filter(chat => chat.id !== chatId)].slice(0, 20))
  }

  async function sendMessage(event?: FormEvent, content = draft, files = attachments) {
    event?.preventDefault()
    const clean = content.trim()
    if ((!clean && files.length === 0) || busy) return
    if (!session) { setNotice("Your free preview session is not ready. Check the Supabase setup and try again."); return }
    setBusy(true); setNotice("")
    const userMessage: Message = { role: "user", content: clean || `Shared ${files.length} file${files.length === 1 ? "" : "s"}`, createdAt: Date.now() }
    const next = [...messages, userMessage]
    setMessages(next); setDraft(""); setAttachments([])
    try {
      const payloadFiles = await Promise.all(files.map(async ({ file }) => ({ name: file.name, type: file.type, size: file.size, data: await toBase64(file) })))
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ conversationId: chatId, message: clean, selectedLanguage: language, sourceLanguage, targetLanguage, taskType: task, history: messages.map(({ role, content }) => ({ role, content })), attachments: payloadFiles }) })
      const result = await response.json() as { reply?: string; error?: string; code?: string; usage?: UsageSnapshot }
      if (result.usage) setUsage(result.usage)
      if (!response.ok) throw new Error(result.error ?? `The assistant returned an error (${response.status}). Please try again.`)
      if (typeof result.reply !== "string" || !result.reply.trim()) throw new Error("The assistant returned an empty reply. Please try again.")
      const assistantMessage: Message = { role: "assistant", content: result.reply, createdAt: Date.now() }
      const complete = [...next, assistantMessage]
      setMessages(complete); saveChat(complete)
    } catch (error) {
      setMessages(messages); setDraft(clean); setAttachments(files)
      setNotice(error instanceof Error ? error.message : "The assistant could not be reached. Check the connection and try again.")
    } finally { setBusy(false) }
  }

  async function regenerate() {
    if (!session || busy) { if (!session) setNotice("Your free preview session is not ready. Check the Supabase setup and try again."); return }
    const lastUser = [...messages].reverse().find(message => message.role === "user")
    if (!lastUser) return
    const context = messages[messages.length - 1]?.role === "assistant" ? messages.slice(0, -1) : messages
    setBusy(true); setNotice("")
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ conversationId: chatId, message: lastUser.content, selectedLanguage: language, sourceLanguage, targetLanguage, taskType: task, history: context.slice(0, -1).map(({ role, content }) => ({ role, content })), attachments: [] }) })
      const result = await response.json() as { reply?: string; error?: string; usage?: UsageSnapshot }
      if (result.usage) setUsage(result.usage)
      if (!response.ok) throw new Error(result.error ?? `The assistant returned an error (${response.status}). Please try again.`)
      if (typeof result.reply !== "string" || !result.reply.trim()) throw new Error("The assistant returned an empty reply. Please try again.")
      const complete = [...context, { role: "assistant" as const, content: result.reply, createdAt: Date.now() }]
      setMessages(complete); saveChat(complete)
    } catch (error) { setNotice(error instanceof Error ? error.message : "The assistant could not be reached. Check the connection and try again.") }
    finally { setBusy(false) }
  }

  function addFiles(list: FileList | null) {
    if (!list) return
    const allowed = ["application/pdf", "text/plain", "text/csv", "application/json", "image/png", "image/jpeg", "image/webp"]
    const next: Attachment[] = []
    for (const file of Array.from(list)) {
      if (!allowed.includes(file.type)) { setNotice(`${file.name} isn’t a supported file type. Choose PDF, TXT, CSV, JSON, PNG, JPG, or WebP.`); continue }
      if (file.size > 2_400_000) { setNotice(`${file.name} is over the 2.4 MB total attachment limit.`); continue }
      const currentSize = attachments.reduce((sum, item) => sum + item.file.size, 0)
      const incomingSize = next.reduce((sum, item) => sum + item.file.size, 0)
      if (currentSize + incomingSize + file.size > 2_400_000) { setNotice("Attachments must stay under 2.4 MB total for this preview."); continue }
      next.push({ file, preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined })
    }
    setAttachments(previous => [...previous, ...next].slice(0, 5))
    if (next.length) setNotice("")
    if (fileRef.current) fileRef.current.value = ""
  }

  async function copyMessage(content: string, index: number) { await navigator.clipboard.writeText(content); setCopied(index); window.setTimeout(() => setCopied(-1), 1600) }
  function clearConversation() { if (!messages.length && !draft) return; if (!window.confirm("Clear this conversation from the workspace?")) return; setMessages([]); setDraft(""); setNotice(""); setChats(previous => previous.filter(chat => chat.id !== chatId)); setChatId(crypto.randomUUID()) }

  async function signOut() {
    if (!supabase) return
    setSigningOut(true)
    setProfileError("")
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      setProfileOpen(false)
      setSession(null)
      setUsage(null)
      setChats([])
      setMessages([])
      navigate("/login")
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : "Could not log out. Please try again.")
    } finally {
      setSigningOut(false)
    }
  }

  const usageLabel = usage
    ? usage.tier === "preview" ? `GUEST PREVIEW · ${usage.remaining}/50 LEFT` : "FREE · UP TO 100 MESSAGES"
    : authReady ? "SETUP REQUIRED" : "CONNECTING"
  const accountName = session
    ? session.user.is_anonymous ? "Guest workspace" : getAccountName(session.user)
    : "Nexora workspace"

  return <div className="workspace-shell"><aside className={`workspace-sidebar ${sidebarOpen ? "sidebar-open" : ""}`}><div className="sidebar-top"><Logo compact /><button className="sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={17} /></button></div><GlassButton kind="primary" className="new-chat" onClick={startNewChat}><Plus size={16} /> New chat <span>⌘ K</span></GlassButton><div className="side-section-label">YOUR WORKSPACE</div><nav className="workspace-nav">{taskItems.map(item => { const Icon = item.icon; return <button className={task === item.id ? "workspace-nav-item active" : "workspace-nav-item"} key={item.id} onClick={() => { setTask(item.id); setNotice(""); setSidebarOpen(false) }}><Icon size={17} /><span>{item.label}</span>{item.id === "chat" && task === "chat" && <span className="nav-active-dot" />}</button> })}</nav><div className="sidebar-history"><div className="history-heading"><span>RECENT</span><button onClick={() => setNotice(chats.length ? "Recent chats are saved only in this browser. Open one from the list below." : "Completed conversations will appear here when the AI connection is enabled.")} aria-label="More about recent chats"><MoreHorizontal size={17} /></button></div>{chats.length ? chats.slice(0, 5).map(chat => <button key={chat.id} className={`history-item ${chatId === chat.id ? "history-selected" : ""}`} onClick={() => openChat(chat)}><MessageSquare size={14} /><span>{chat.title}</span></button>) : <p className="history-empty">Your conversations will live here.</p>}</div><div className="sidebar-bottom"><Link className="sidebar-link" to="/pricing"><Zap size={16} /><span>Plans & pricing</span><ArrowUpRight size={13} /></Link><button className="sidebar-link" onClick={() => setNotice("Account preferences will be saved here when available.")}><Settings2 size={16} /><span>Settings</span></button><button className="profile-row" aria-haspopup="dialog" aria-expanded={profileOpen} onClick={() => { setProfileError(""); setProfileOpen(true) }}><span className="avatar">{accountName.charAt(0).toUpperCase()}</span><span><b>{accountName}</b><small>{session?.user.is_anonymous ? "50-message preview" : session ? "Free forever" : "Account setup"}</small></span><ChevronDown size={14} /></button></div></aside>
    <div className="workspace-main"><header className="workspace-topbar"><button className="workspace-menu" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={19} /></button><div className="workspace-crumb"><span>Workspace</span><span>/</span><b>{currentTask.label}</b></div><div className="topbar-right"><span className="preview-pill"><i /> {usageLabel}</span><button className="help-button" onClick={() => setNotice("Guest preview includes up to 50 messages. A free account has 100 messages each day, with no trial expiry.")} aria-label="Usage limits"><CircleHelp size={17} /></button><Link to={session?.user.is_anonymous ? "/signup" : "/pricing"} className="upgrade-button"><Zap size={14} /> {session?.user.is_anonymous ? "Create account" : "Plans"}</Link></div></header>
      <main className={`chat-stage ${messages.length ? "has-messages" : ""}`}><div className="chat-column">{messages.length === 0 ? <div className="welcome-state"><div className="welcome-symbol"><span className="welcome-orbit" /><Sparkles size={23} /></div><span className="section-kicker">A FRESH PAGE, A LITTLE POSSIBILITY</span><h1>{task === "chat" ? <>What can I help you<br /><em>accomplish today?</em></> : <>{currentTask.label}<br /><em>starts here.</em></>}</h1><p>{currentTask.description} Start with a question, a thought, or something you’re working through.</p><div className="prompt-chips">{(task === "chat" ? ["Help me make a plan", "Explain a tricky idea", "Draft a thoughtful email"] : task === "translate" ? ["Translate a short note", "Keep the tone friendly", "Help with a phrase"] : task === "documents" ? ["Summarize a document", "Find the key points", "Explain a passage"] : task === "guide" ? ["Break a task into steps", "Make a simple checklist", "Help me get started"] : task === "research" ? ["Explore a new topic", "Compare two ideas", "Outline a report"] : task === "create" ? ["Brainstorm a project", "Start a first draft", "Shape an idea"] : ["Review a CSV", "Spot a pattern", "Explain these numbers"]).map(suggestion => <button key={suggestion} onClick={() => { setDraft(suggestion); inputRef.current?.focus() }}>{suggestion}<ArrowUpRight size={13} /></button>)}</div></div> : <div className="message-list">{messages.map((message, index) => <article className={`message-row ${message.role}`} key={`${message.createdAt}-${index}`}><div className="message-avatar">{message.role === "assistant" ? <span className="mini-mark">✳</span> : "Y"}</div><div className="message-body"><div className="message-name">{message.role === "assistant" ? "Nexora" : "You"}</div><p>{message.content}</p>{message.role === "assistant" && <div className="message-tools"><button onClick={() => copyMessage(message.content, index)}>{copied === index ? <Check size={13} /> : <Clipboard size={13} />}{copied === index ? "Copied" : "Copy"}</button>{index === messages.length - 1 && <button onClick={() => void regenerate()}><AudioLines size={13} /> Regenerate</button>}</div>}</div></article>)}{busy && <div className="assistant-loading"><span className="mini-mark">✳</span><span className="loading-dots"><i /><i /><i /></span><span>Thinking through it…</span></div>}</div>}
        {notice && <div className="workspace-notice" role="status"><CircleHelp size={16} /><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss message"><X size={14} /></button></div>}
        {usage?.remaining === 0 && <div className="usage-limit-card" role="status"><span>{usage.tier === "preview" ? "Your 50-message preview is complete." : "You’ve reached today’s free message limit."}</span>{usage.tier === "preview" && <Link to="/signup">Create a free account for 100 messages each day <ArrowRight size={14} /></Link>}</div>}
        <form className="composer" onSubmit={event => sendMessage(event)}><div className="composer-top"><textarea ref={inputRef} rows={1} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage() } }} placeholder={currentTask.placeholder} aria-label="Write your message" /><button type="submit" className="send-button" disabled={busy || !authReady || !session || !usage || usage.remaining === 0 || (!draft.trim() && attachments.length === 0)} aria-label="Send message">{busy ? <span className="button-spinner" /> : <Send size={17} />}</button></div>{attachments.length > 0 && <div className="attachment-list">{attachments.map((item, index) => <div className="attachment-chip" key={`${item.file.name}-${index}`}>{item.preview && <img src={item.preview} alt="" />}<FileText size={14} /><span>{item.file.name}</span><button type="button" onClick={() => setAttachments(previous => previous.filter((_, i) => i !== index))} aria-label={`Remove ${item.file.name}`}><X size={13} /></button></div>)}</div>}<div className="composer-bottom"><div className="composer-tools"><input ref={fileRef} type="file" hidden multiple accept=".pdf,.txt,.csv,.json,.png,.jpg,.jpeg,.webp" onChange={event => addFiles(event.target.files)} /><button type="button" onClick={() => fileRef.current?.click()}><Paperclip size={15} /><span>Attach</span></button><span className="composer-divider" />{task === "translate" ? <><label className="language-picker"><span className="language-hint">From</span><select value={sourceLanguage} onChange={event => setSourceLanguage(event.target.value)} aria-label="Source language"><option>Auto-detect</option>{languages.map(item => <option key={item}>{item}</option>)}</select><ChevronDown size={12} /></label><ArrowRight size={12} className="language-arrow" /><label className="language-picker"><span className="language-hint">To</span><select value={targetLanguage} onChange={event => setTargetLanguage(event.target.value)} aria-label="Target language">{languages.map(item => <option key={item}>{item}</option>)}</select><ChevronDown size={12} /></label></> : <label className="language-picker"><Globe2 size={15} /><select value={language} onChange={event => setLanguage(event.target.value)} aria-label="Response language">{languages.map(item => <option key={item}>{item}</option>)}</select><ChevronDown size={12} /></label>}</div><span className="composer-hint">Enter to send · Shift + Enter for a new line</span></div></form><div className="chat-disclaimer"><ShieldCheck size={13} /> {usage?.tier === "free" ? `Free forever · ${usage.remaining} of ${usage.limit} messages left today.` : usage ? `Guest preview · ${usage.remaining} of 50 messages left.` : "Usage is securely tracked by your account."}{messages.length > 0 && <button onClick={clearConversation}>Clear chat</button>}</div></div></main>
    </div><button className={`sidebar-backdrop ${sidebarOpen ? "visible" : ""}`} aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />{profileOpen && createPortal(<div className="profile-overlay" role="presentation" onClick={() => setProfileOpen(false)}><section className="profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-dialog-title" onClick={event => event.stopPropagation()}><button className="profile-dialog-close" onClick={() => setProfileOpen(false)} aria-label="Close profile"><X size={17} /></button><div className="profile-identity"><span className="profile-dialog-avatar">{accountName.charAt(0).toUpperCase()}</span><div><span className="section-kicker">ACCOUNT PROFILE</span><h2 id="profile-dialog-title">{accountName}</h2><p>{session?.user.email ?? (session?.user.is_anonymous ? "Guest preview session" : "Not signed in")}</p></div></div><div className="profile-details"><div><span>Account</span><b>{session?.user.is_anonymous ? "Guest preview" : session ? "Free account" : "Not signed in"}</b></div><div><span>Messages today</span><b>{usage ? `${usage.used} of ${usage.limit}` : "Usage unavailable"}</b></div></div>{profileError && <p className="profile-error" role="alert">{profileError}</p>}{session ? <button className="profile-logout" onClick={() => void signOut()} disabled={signingOut}><LogOut size={15} />{signingOut ? "Logging out…" : "Log out"}</button> : <Link className="profile-logout" to="/login" onClick={() => setProfileOpen(false)}>Sign in</Link>}</section></div>, document.body)}</div>
}

export default function App() {
  const location = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [location.pathname])
  return <Routes><Route path="/" element={<Landing />} /><Route path="/login" element={<AuthPage mode="login" />} /><Route path="/signup" element={<AuthPage mode="signup" />} /><Route path="/pricing" element={<Pricing />} /><Route path="/app" element={<Workspace />} /><Route path="*" element={<Navigate to="/" replace />} /></Routes>
}
