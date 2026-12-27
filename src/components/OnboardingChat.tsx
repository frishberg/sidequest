import React, { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { ClinkSplash } from './ClinkSplash';
import { ensureAnonymousFirebaseUser } from '../services/firebase';
import { saveUser, type SidequestUser } from '../services/userIdentity';

interface ChatMsg {
  id: number;
  sender: 'bot' | 'user';
  text: string;
}

interface OnboardingChatProps {
  onComplete: (user: SidequestUser) => void;
}

const sanitizeName = (raw: string) => raw.replace(/[^a-zA-Z\s'-]/g, '').slice(0, 40);

export const OnboardingChat: React.FC<OnboardingChatProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<'splash' | 'chat'>('splash');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [inputKind, setInputKind] = useState<'name' | 'gag'>('name');
  const [inputValue, setInputValue] = useState('');
  const [firstName, setFirstName] = useState('');
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const addMessage = (text: string, sender: ChatMsg['sender']) => {
    setMessages((current) => [...current, { id: current.length + 1, sender, text }]);
    window.setTimeout(() => threadEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
  };

  const enterChat = () => {
    setPhase('chat');
    setTyping(true);
    window.setTimeout(() => {
      setTyping(false);
      addMessage("what's your first name?", 'bot');
      window.setTimeout(() => inputRef.current?.focus(), 100);
    }, 700);
  };

  const finish = async (name: string) => {
    setBusy(true);
    setTyping(true);
    let uid: string | undefined;
    try {
      uid = (await ensureAnonymousFirebaseUser()).uid;
    } catch {
      uid = undefined;
    }
    const user = saveUser(name, uid);
    setTyping(false);
    addMessage('haha just kidding, worth a try', 'bot');
    window.setTimeout(() => {
      addMessage(`you're in, ${user.firstName.toLowerCase()}.`, 'bot');
      window.setTimeout(() => onComplete(user), 900);
    }, 500);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || !inputValue.trim()) return;
    const value = inputValue.trim();
    setInputValue('');
    if (inputKind === 'name') {
      const clean = sanitizeName(value).split(/\s+/)[0];
      if (clean.length < 2) {
        addMessage('give us a real name', 'bot');
        return;
      }
      setFirstName(clean);
      addMessage(clean, 'user');
      setInputKind('gag');
      setTyping(true);
      window.setTimeout(() => {
        setTyping(false);
        addMessage("what's your MySpace URL?", 'bot');
        window.setTimeout(() => inputRef.current?.focus(), 100);
      }, 550);
      return;
    }
    addMessage(value, 'user');
    void finish(firstName);
  };

  if (phase === 'splash') return <ClinkSplash onEnter={enterChat} />;

  return (
    <div className="onb-screen">
      <header className="onb-header onb-header-centered">
        <span className="onb-wordmark-centered">sidequest</span>
      </header>
      <div className="onb-thread onb-thread-gatsby" role="log" aria-live="polite">
        {messages.map((message) => (
          <div key={message.id} className={`onb-bubble-row ${message.sender === 'bot' ? 'app' : 'user'}`}>
            <div className={`onb-bubble ${message.sender === 'bot' ? 'app' : 'user'}`}>{message.text}</div>
          </div>
        ))}
        {typing && (
          <div className="onb-bubble-row app">
            <div className="onb-bubble app onb-typing" aria-label="Typing"><span /><span /><span /></div>
          </div>
        )}
        <div ref={threadEndRef} />
      </div>
      <form className="onb-gatsby-input-row" onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          autoComplete={inputKind === 'name' ? 'given-name' : 'off'}
          autoCapitalize={inputKind === 'name' ? 'words' : 'none'}
          autoCorrect="off"
          spellCheck={false}
          maxLength={inputKind === 'name' ? 40 : 80}
          placeholder={inputKind === 'name' ? 'Aron' : 'type one if you have it...'}
          value={inputValue}
          onChange={(event) => setInputValue(inputKind === 'name' ? sanitizeName(event.target.value) : event.target.value)}
          disabled={busy}
          data-testid={`onb-input-${inputKind}`}
        />
        <button type="submit" className="onb-gatsby-send" disabled={busy || !inputValue.trim()} aria-label="Send">
          <ArrowRight size={19} strokeWidth={2} />
        </button>
      </form>
      {inputKind === 'gag' && !busy && (
      <button type="button" className="onb-gag-skip" onClick={() => void finish(firstName)}>
          Skip
        </button>
      )}
    </div>
  );
};
