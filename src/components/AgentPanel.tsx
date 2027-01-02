import { Check as Tick, ChevronRight, Copy, RefreshCw } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { connectAgent, disconnectAgent, showNewCode, useAgent, wasSetUp } from '../lib/agent'
import { useStore } from '../lib/store'
import { IconButton, Toggle } from './ui'

/** The connector runs next to the app. */
const ADDRESS = new URL('api/mcp', document.baseURI).href
const isLocal = /^(.+\.)?localhost$|^127\./.test(location.hostname)

const WAITING = 'animate-pulse bg-amber-500 motion-reduce:animate-none'

const STATUS = {
  off: { text: 'Off', dot: 'bg-neutral-300' },
  starting: { text: 'Starting', dot: WAITING },
  waiting: { text: 'Waiting', dot: WAITING },
  connected: { text: 'Connected', dot: 'bg-green-600' },
}

/** For the title of the section, so that it can be seen without opening it. */
export function AgentStatus() {
  const { text, dot } = STATUS[useAgent((s) => s.status)]
  return <span role="img" aria-label={text} title={text} className={`mx-1 block size-2 rounded-full ${dot}`} />
}

export function AgentPanel() {
  const { status, code, notice } = useAgent()
  const shown = code && `${code.slice(0, 4)}-${code.slice(4)}`
  return (
    <>
      <Toggle
        label="Connect to Claude"
        hint={status === 'off' ? 'Get a code to edit this clip by chatting.' : undefined}
        checked={status !== 'off'}
        onChange={(on) => (on ? connectAgent() : disconnectAgent())}
      />
      <div role="status" className="flex flex-col gap-2 pl-5 empty:hidden">
        {notice && <p>{notice}</p>}
        {shown && (
          <>
            <p>Paste this code into a Claude chat:</p>
            <Copyable label="Copy a message with the code" copy={`Edit my customer announcement. The code is ${shown}.`}>
              <span className="font-mono font-medium tracking-wider">{shown}</span>
            </Copyable>
          </>
        )}
        {status === 'connected' && (
          <div className="flex items-start gap-2">
            <p>Go to your chat and name the customer. Claude finds the logo and photos, and lines them up. You can also ask for any change, and undo it here.</p>
            <IconButton icon={RefreshCw} label="Get a code for another chat. This one is disconnected." className="-mt-1.5 -mr-2" onClick={() => void showNewCode()} />
          </div>
        )}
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
      <summary className="flex h-6 list-none items-center gap-1">
        <ChevronRight size={14} className="-ml-1 text-neutral-400 transition-transform group-open/setup:rotate-90" /> Setup instructions
      </summary>
      <div className="flex flex-col gap-2 pt-1">
        <ol className="flex list-decimal flex-col gap-1 pl-4 text-neutral-600">
          <li>In Claude, open Connectors, press Add, and choose a custom connector.</li>
          <li>Paste this address:</li>
        </ol>
        <Copyable label="Copy the address" copy={ADDRESS}><span className="truncate" title={ADDRESS}>{ADDRESS}</span></Copyable>
        <ol start={3} className="list-decimal pl-4 text-neutral-600">
          <li>Turn on <strong className="font-medium">Connect to Claude</strong> above, and paste the code into a chat.</li>
        </ol>
        {!isLocal && <p className="text-xs text-neutral-500">You only do this once. On a Team or Enterprise plan, an owner does it.</p>}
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
