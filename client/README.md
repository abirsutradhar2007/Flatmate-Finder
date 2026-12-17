# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## Firestore chat

Set the Firebase **web app** values in `.env` with the `VITE_` prefix shown in `.env.example` (for example, rename `FIREBASE_API_KEY` to `VITE_FIREBASE_API_KEY`). These are Firebase client configuration values, not Admin credentials. Keep Firebase Admin credentials in the server environment only. The initialized client Firestore and Auth instances are exported from `src/firebase/firebase.js`.

The backend creates conversations at `conversations/{connectionId}` after an accepted connection. It returns `conversationId` from `GET /api/chats`; message documents live at `conversations/{conversationId}/messages/{messageId}` and contain only `senderId`, `text`, and `createdAt`.

Example React component for subscribing and sending messages:

```jsx
import { useEffect, useState } from 'react'
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore'
import { auth, db } from '../firebase/firebase.js'

export function ChatMessages({ conversationId }) {
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!conversationId) {
      setLoading(false)
      return undefined
    }

    setLoading(true)
    setError('')
    const messagesQuery = query(
      collection(db, 'conversations', conversationId, 'messages'),
      orderBy('createdAt', 'asc'),
    )
    const unsubscribe = onSnapshot(
      messagesQuery,
      (snapshot) => {
        setMessages(snapshot.docs.map((message) => ({
          id: message.id,
          ...message.data(),
        })))
        setLoading(false)
      },
      (listenerError) => {
        setError(listenerError.message)
        setLoading(false)
      },
    )

    return unsubscribe
  }, [conversationId])

  async function sendMessage(event) {
    event.preventDefault()
    const currentUser = auth.currentUser
    const trimmedText = text.trim()

    if (!currentUser) {
      setError('Sign in before sending a message.')
      return
    }
    if (!trimmedText || trimmedText.length > 2000) {
      setError('Messages must contain 1-2000 non-whitespace characters.')
      return
    }

    setSending(true)
    setError('')
    try {
      await addDoc(
        collection(db, 'conversations', conversationId, 'messages'),
        {
          senderId: currentUser.uid,
          text: trimmedText,
          createdAt: serverTimestamp(),
        },
      )
      setText('')
    } catch (sendError) {
      setError(sendError.message)
    } finally {
      setSending(false)
    }
  }

  if (loading) {
    return <p>Loading messages...</p>
  }

  return (
    <section>
      {error && <p role="alert">{error}</p>}
      <ol>
        {messages.map((message) => (
          <li key={message.id}>
            <strong>{message.senderId}</strong>: {message.text}
          </li>
        ))}
      </ol>
      <form onSubmit={sendMessage}>
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={2000}
          aria-label="Message"
        />
        <button type="submit" disabled={sending || !text.trim()}>
          {sending ? 'Sending...' : 'Send'}
        </button>
      </form>
    </section>
  )
}
```

The listener is unsubscribed when the component unmounts or `conversationId` changes. Firestore Security Rules reject non-participants, sender impersonation, invalid message fields, and client changes to conversation metadata. `lastMessage` and `lastMessageAt` remain server-controlled and are not updated by this client example.

Deploy the rules with `firebase deploy --only firestore:rules`.

## Backend emulator integration test

The end-to-end test starts the Auth and Firestore emulators and uses Firebase client SDK sessions to exercise the deployed rules. It also starts the backend against `MONGODB_TEST_URI`, which must point to a dedicated database whose name contains `test`; the test drops that database before and after the run.

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017/flatmate_finder_test'
npm run test:e2e
```

The Firebase CLI and a local MongoDB server must be available. The test fails immediately if `MONGODB_TEST_URI` is unset or does not name a database containing `test`; it never falls back to `MONGODB_URI`.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
