import { Check as Tick, ChevronRight, Copy, RefreshCw } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { connectAgent, disconnectAgent, showNewCode, useAgent, wasSetUp } from '../lib/agent'
import { useStore } from '../lib/store'
import { Check, IconButton } from './ui'

const STATUS = {
  off: { dot: 'bg-neutral-300', text: 'Off' },
  starting: { dot: 'bg-neutral-300', text: 'Getting a code' },
  waiting: { dot: 'animate-pulse bg-amber-500 motion-reduce:animate-none', text: 'Waiting for an agent' },
  connected: { dot: 'bg-green-600', text: 'Connected' },
}

/** The connector runs next to the app. */
const ADDRESS = new URL('api/mcp', document.baseURI).href
const isLocal = /^(.+\.)?localhost$|^127\./.test(location.hostname)

export function AgentPanel() {
  const { status, code, notice } = useAgent()
  const { dot, text } = STATUS[status]
  const shown = code && `${code.slice(0, 4)}-${code.slice(4)}`
  return (
    <>
      <Check label="Let an AI agent edit" hint="Claude, or any app that supports MCP connectors. It cannot see your computer, and it cannot delete or export anything." checked={status !== 'off'} onChange={(on) => (on ? connectAgent() : disconnectAgent())} />
      <div className="flex flex-col gap-2 pl-5">
        <div className="flex h-6 items-center">
          <p role="status" className="flex items-center gap-2 font-medium"><span aria-hidden className={`mx-1 size-2 shrink-0 rounded-full ${dot}`} />{text}</p>
          {status === 'connected' && <IconButton icon={RefreshCw} label="Connect another chat. The current one is disconnected." className="-mr-2 ml-auto" onClick={() => void showNewCode()} />}
        </div>
        {notice && <p className="text-xs text-neutral-500">{notice}</p>}
        {shown && (
          <>
            <Copyable label="Copy a message with the code" copy={`Edit my customer announcement. The code is ${shown}.`}>
              <span className="font-mono text-base font-medium tracking-wider">{shown}</span>
            </Copyable>
            <p className="text-xs text-neutral-500">Give this code to Claude. The button copies it as a message. It works once, for one chat.</p>
          </>
        )}
        {status !== 'off' && <p className="text-xs text-neutral-500">While this is on, the clip’s settings and pictures of it pass through the server of this app, which deletes them within minutes.</p>}
      </div>
      <SetUp />
    </>
  )
}

/** Folded away once it has worked. */
function SetUp() {
  const [open] = useState(() => !wasSetUp())
  return (
    <details open={open} className="group/setup pl-5">
      <summary className="flex h-6 list-none items-center gap-1 text-neutral-600 hover:text-neutral-900">
        <ChevronRight size={14} className="-ml-1 text-neutral-400 transition-transform group-open/setup:rotate-90" /> Set up Claude
      </summary>
      <div className="flex flex-col gap-2 pt-1">
        <ol className="flex list-decimal flex-col gap-1 pl-4 text-neutral-600">
          <li>In Claude, open Connectors, press Add, and choose a custom connector.</li>
          <li>Paste this address:</li>
        </ol>
        <Copyable label="Copy the address" copy={ADDRESS}><span className="truncate" title={ADDRESS}>{ADDRESS}</span></Copyable>
        <p className="text-xs text-neutral-500">
          {isLocal ? 'This is an address on your computer, which only Claude Code can reach. For the Claude app, use the online version of this page.' : 'You do this once. In a Team or Enterprise plan, an owner adds it for everyone.'}
        </p>
      </div>
    </details>
  )
}

/** Text with a button that copies it, or something that goes with it. */
function Copyable({ label, copy, children }: { label: string; copy: string; children: ReactNode }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])
  const onClick = () => void navigator.clipboard.writeText(copy).then(() => setCopied(true), () => useStore.setState({ error: 'This browser did not allow copying. Select the text and copy it yourself.' }))
  return (
    <div className="flex h-9 items-center justify-between gap-1 rounded-md border border-neutral-200 pr-0.5 pl-2.5 select-text">
      {children}
      <IconButton icon={copied ? Tick : Copy} label={copied ? 'Copied' : label} onClick={onClick} />
    </div>
  )
}
