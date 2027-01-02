import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { TextField } from './ui'

interface Question {
  title: string
  text?: string
  /** What the main button says. */
  action: string
  /** What the other button says, when "Cancel" could be misread. */
  keep?: string
  danger?: boolean
  /** Asks for a line of text, and starts with this value. */
  input?: { label: string; value: string }
}

const useQuestion = create<{ question: Question | null; answer: (value: string | null) => void }>()(() => ({ question: null, answer: () => {} }))

/** Opens a dialog. Gives the text that was typed, or an empty string when there is no text field, or null when it was cancelled. */
function open(question: Question) {
  useQuestion.getState().answer(null)
  return new Promise<string | null>((resolve) => {
    const answer = (value: string | null) => {
      useQuestion.setState({ question: null, answer: () => {} })
      resolve(value)
    }
    useQuestion.setState({ question, answer })
  })
}

export const ask = async (question: Omit<Question, 'input'>) => (await open(question)) !== null
export const askFor = (question: Question & { input: { label: string; value: string } }) => open(question)

export function Ask() {
  const question = useQuestion((s) => s.question)
  return question && <Dialog key={question.title} {...question} />
}

function Dialog({ title, text, action, keep = 'Cancel', danger, input }: Question) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const [value, setValue] = useState(input?.value ?? '')
  const { answer } = useQuestion.getState()
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    const field = element.querySelector('input')
    if (field) field.select()
    // So that a stray Enter never deletes anything.
    else if (danger) cancel.current?.focus()
    return () => element.close()
  }, [])
  const empty = !!input && !value.trim()
  return (
    <dialog
      ref={dialog}
      aria-labelledby="question"
      onCancel={(event) => {
        event.preventDefault()
        answer(null)
      }}
      onPointerDown={(event) => event.target === dialog.current && answer(null)}
      className="m-auto w-96 rounded-xl bg-white text-neutral-900 shadow-2xl backdrop:bg-black/30"
    >
      <form
        className="flex flex-col gap-3 p-5"
        onSubmit={(event) => {
          event.preventDefault()
          if (!empty) answer(value.trim())
        }}
      >
        <h2 id="question" className="text-base font-semibold">{title}</h2>
        {text && <p className="text-neutral-600">{text}</p>}
        {input && <TextField label={input.label} value={value} onChange={setValue} />}
        <div className="mt-2 flex justify-end gap-2">
          <button ref={cancel} type="button" onClick={() => answer(null)} className="h-9 rounded-md border border-neutral-200 px-3.5 font-medium hover:bg-neutral-50">{keep}</button>
          <button type="submit" disabled={empty} className={`h-9 rounded-md px-3.5 font-medium disabled:opacity-40 ${danger ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-neutral-900 text-white hover:bg-neutral-700'}`}>{action}</button>
        </div>
      </form>
    </dialog>
  )
}
