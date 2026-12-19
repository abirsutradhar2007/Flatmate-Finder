import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/authContext.js'
import { db } from '../firebase/firebase.js'
import { getChat } from '../services/chatService.js'
import { sendMessageNotification } from '../services/notificationService.js'
import Button from '../components/ui/Button.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import LoadingIndicator from '../components/ui/LoadingIndicator.jsx'
import ProfileAvatar from '../components/ui/ProfileAvatar.jsx'
import TextInput from '../components/ui/TextInput.jsx'

const MAX_MESSAGE_LENGTH = 2000

function formatMessageTime(timestamp) {
  if (!timestamp) {
    return null
  }
  const date = typeof timestamp.toDate === 'function'
    ? timestamp.toDate()
    : new Date(timestamp)
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString()
}

function listenerErrorMessage(error) {
  if (error.code === 'permission-denied') {
    return 'You do not have permission to read messages in this conversation.'
  }
  return error.message || 'Messages could not be loaded. Please try again.'
}

export default function ChatConversationPage() {
  const { conversationId } = useParams()
  const { user } = useAuth()
  const currentUserId = user?.uid
  const [reloadId, setReloadId] = useState(0)
  const [conversationState, setConversationState] = useState({
    conversationId: null,
    status: 'loading',
    chat: null,
    error: null,
  })
  const [messageState, setMessageState] = useState({
    conversationId: null,
    status: 'loading',
    messages: [],
    error: null,
  })
  const [draft, setDraft] = useState('')
  const [inputError, setInputError] = useState('')
  const [sendError, setSendError] = useState('')
  const [isSending, setIsSending] = useState(false)
  const sendLock = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    let unsubscribe = () => {}

    getChat(conversationId, { signal: controller.signal })
      .then((chat) => {
        if (!active) {
          return
        }

        setConversationState({
          conversationId,
          status: 'ready',
          chat,
          error: null,
        })
        setMessageState({
          conversationId,
          status: 'loading',
          messages: [],
          error: null,
        })

        const messagesQuery = query(
          collection(db, 'conversations', conversationId, 'messages'),
          orderBy('createdAt', 'asc'),
        )
        unsubscribe = onSnapshot(
          messagesQuery,
          (snapshot) => {
            if (!active) {
              return
            }
            setMessageState({
              conversationId,
              status: 'ready',
              messages: snapshot.docs.map((messageDocument) => ({
                id: messageDocument.id,
                ...messageDocument.data(),
              })),
              error: null,
            })
          },
          (error) => {
            if (!active) {
              return
            }
            setMessageState({
              conversationId,
              status: 'error',
              messages: [],
              error,
            })
          },
        )
      })
      .catch((error) => {
        if (active && error.code !== 'REQUEST_ABORTED') {
          setConversationState({
            conversationId,
            status: 'error',
            chat: null,
            error,
          })
        }
      })

    return () => {
      active = false
      controller.abort()
      unsubscribe()
    }
  }, [conversationId, currentUserId, reloadId])

  const hasLoadedMessages = (
    messageState.conversationId === conversationId
    && messageState.status === 'ready'
  )

  async function handleSubmit(event) {
    event.preventDefault()
    const text = draft.trim()
    const textLength = Array.from(text).length
    if (!text) {
      setInputError('Enter a message before sending.')
      return
    }
    if (textLength > MAX_MESSAGE_LENGTH) {
      setInputError(`Messages must be ${MAX_MESSAGE_LENGTH} characters or fewer.`)
      return
    }
    if (
      sendLock.current
      || !currentUserId
      || conversationState.conversationId !== conversationId
      || conversationState.status !== 'ready'
      || !hasLoadedMessages
    ) {
      return
    }

    sendLock.current = true
    setIsSending(true)
    setInputError('')
    setSendError('')
    try {
      await addDoc(
        collection(db, 'conversations', conversationId, 'messages'),
        {
          senderId: currentUserId,
          text,
          createdAt: serverTimestamp(),
        },
      )
      setDraft('')
      sendMessageNotification({ conversationId, preview: text }).catch(() => {})
    } catch (error) {
      setSendError(error.code === 'permission-denied'
        ? 'You are not allowed to send messages in this conversation.'
        : error.message || 'Message could not be sent. Please try again.')
    } finally {
      sendLock.current = false
      setIsSending(false)
    }
  }

  function retryConversation() {
    setConversationState({
      conversationId,
      status: 'loading',
      chat: null,
      error: null,
    })
    setMessageState({
      conversationId,
      status: 'loading',
      messages: [],
      error: null,
    })
    setReloadId((current) => current + 1)
  }

  const isCurrentConversation = conversationState.conversationId === conversationId
  const isVerified = isCurrentConversation && conversationState.status === 'ready'
  const chat = isVerified ? conversationState.chat : null
  const currentMessageState = messageState.conversationId === conversationId
    ? messageState
    : { status: 'loading', messages: [], error: null }
  const draftLength = Array.from(draft).length

  if (!isCurrentConversation || conversationState.status === 'loading') {
    return <LoadingIndicator fullScreen={false} label="Verifying conversation access..." />
  }

  if (conversationState.status === 'error') {
    return (
      <section className="space-y-4">
        <Link className="font-semibold text-accent underline" to="/chats">Back to chats</Link>
        <ErrorMessage>{conversationState.error.message}</ErrorMessage>
        <Button onClick={retryConversation} variant="outline">Try again</Button>
      </section>
    )
  }

  const otherParticipant = chat.otherParticipant

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link className="text-sm font-semibold text-accent underline" to="/chats">
            Back to chats
          </Link>
          <div className="mt-2 flex items-center gap-3">
            <ProfileAvatar
              name={otherParticipant.name}
              size="md"
              src={otherParticipant.photoUrl}
            />
            <h1 className="break-words text-2xl font-bold text-accent sm:text-3xl">
              {otherParticipant.name}
            </h1>
          </div>
        </div>
        <p className="max-w-full break-all text-xs text-text-secondary">
          Conversation reference: {conversationId}
        </p>
      </header>

      <div className="glass-panel flex h-[65vh] min-h-[26rem] flex-col overflow-hidden rounded-card">
        <div
          aria-live="polite"
          className="flex-1 space-y-3 overflow-y-auto bg-background/35 p-3 backdrop-blur-sm sm:p-5"
          role="log"
          aria-label="Conversation messages"
        >
          {currentMessageState.status === 'loading' && (
            <LoadingIndicator fullScreen={false} label="Loading messages..." />
          )}
          {currentMessageState.status === 'error' && (
            <div className="space-y-3">
              <ErrorMessage>{listenerErrorMessage(currentMessageState.error)}</ErrorMessage>
              <Button onClick={retryConversation} variant="outline">Reconnect</Button>
            </div>
          )}
          {currentMessageState.status === 'ready' && currentMessageState.messages.length === 0 && (
            <p className="py-10 text-center text-sm text-text-secondary">
              No messages yet. Start the conversation.
            </p>
          )}
          {currentMessageState.status === 'ready' && currentMessageState.messages.map((message) => {
            const isOwnMessage = message.senderId === user?.uid
            return (
              <article
                className={`max-w-[88%] break-words rounded-2xl px-4 py-3 shadow-sm sm:max-w-[75%] ${
                  isOwnMessage
                    ? 'ml-auto bg-primary text-accent'
                    : 'mr-auto bg-surface text-accent'
                }`}
                key={message.id}
              >
                <p className="mb-1 text-xs font-bold">
                  {isOwnMessage ? 'You' : otherParticipant.name}
                </p>
                <p className="whitespace-pre-wrap break-words text-sm">{message.text}</p>
                {formatMessageTime(message.createdAt) && (
                  <time className="mt-2 block text-right text-[0.68rem] text-text-secondary">
                    {formatMessageTime(message.createdAt)}
                  </time>
                )}
              </article>
            )
          })}
        </div>

        {sendError && <ErrorMessage className="mx-3 mt-3 sm:mx-5">{sendError}</ErrorMessage>}
        <form className="grid gap-2 border-t border-accent/10 bg-white/35 p-3 backdrop-blur-md sm:grid-cols-[1fr_auto] sm:p-4" onSubmit={handleSubmit}>
          <div>
            <TextInput
              autoComplete="off"
              disabled={!isVerified || !hasLoadedMessages || isSending}
              error={inputError}
              helperText={`${draftLength}/${MAX_MESSAGE_LENGTH} characters`}
              label="Message"
              onChange={(event) => {
                setDraft(event.target.value)
                setInputError('')
                setSendError('')
              }}
              placeholder="Write a message..."
              value={draft}
            />
          </div>
          <Button
            className="w-full sm:mt-7 sm:w-auto"
            disabled={!isVerified || !hasLoadedMessages || isSending}
            type="submit"
          >
            {isSending ? 'Sending...' : 'Send'}
          </Button>
        </form>
      </div>
    </section>
  )
}
