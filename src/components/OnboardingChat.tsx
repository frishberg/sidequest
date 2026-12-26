import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Check, MessageSquare } from 'lucide-react';
import { ManhattanSubwayMap } from './ManhattanSubwayMap';
import {
  formatPhoneDisplay,
  isValidPhone,
  saveUser,
  type SidequestUser,
} from '../services/userIdentity';

interface ChatMsg {
  id: string;
  sender: 'app' | 'user';
  text: string;
}

type Step = 'knock' | 'name' | 'phone' | 'code' | 'done';

interface OnboardingChatProps {
  onComplete: (user: SidequestUser) => void;
  onSkipGuest?: () => void;
}

export const OnboardingChat: React.FC<OnboardingChatProps> = ({ onComplete, onSkipGuest }) => {
  const [step, setStep] = useState<Step>('knock');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [typing, setTyping] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [firstName, setFirstName] = useState('');
  const [phoneRaw, setPhoneRaw] = useState('');
  const [smsCode] = useState(() => String(Math.floor(100000 + Math.random() * 900000)));
  const [showSmsBanner, setShowSmsBanner] = useState(false);
  const [createdUser, setCreatedUser] = useState<SidequestUser | null>(null);
  const [errorHint, setErrorHint] = useState('');

  const threadEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing, step]);

  useEffect(() => {
    if (step !== 'knock' && step !== 'done' && !typing) {
      inputRef.current?.focus();
    }
  }, [step, typing]);

  const startChat = () => {
    if (step !== 'knock') return;
    setStep('name');
    setTyping(true);
    window.setTimeout(() => {
      setMessages([{ id: 'm1', sender: 'app', text: 'hey.' }]);
    }, 620);
    window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        { id: 'm2', sender: 'app', text: "what's your first name?" },
      ]);
      setTyping(false);
    }, 1780);
  };

  const queueReplies = (lines: string[], nextStep: Step, after?: () => void) => {
    // Natural human pause: read the user's message (~420ms), then type each reply based on length
    window.setTimeout(() => {
      setTyping(true);
      let elapsed = 0;
      lines.forEach((line, idx) => {
        const typeMs = Math.min(1350, Math.max(760, 480 + line.length * 26));
        elapsed += typeMs;
        const pauseBetween = idx > 0 ? 340 : 0;
        elapsed += pauseBetween;
        window.setTimeout(() => {
          setMessages((prev) => [...prev, { id: `m_${Date.now()}_${idx}`, sender: 'app', text: line }]);
          if (idx === lines.length - 1) {
            setTyping(false);
            setStep(nextStep);
            after?.();
          }
        }, elapsed);
      });
    }, 420);
  };

  const finishVerification = (codeUsed: string) => {
    setShowSmsBanner(false);
    setMessages((prev) => [...prev, { id: `u_code_${Date.now()}`, sender: 'user', text: codeUsed }]);
    setInputValue('');
    const user = saveUser(firstName, phoneRaw);
    setCreatedUser(user);
    window.setTimeout(() => {
      setStep('done');
    }, 340);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorHint('');
    if (typing) return;

    if (step === 'name') {
      const clean = inputValue.trim().split(/\s+/)[0];
      if (!clean || clean.length < 2) {
        setErrorHint('first name please');
        return;
      }
      setFirstName(clean);
      setMessages((prev) => [...prev, { id: `u_name_${Date.now()}`, sender: 'user', text: clean }]);
      setInputValue('');
      queueReplies(
        [`hey, ${clean.toLowerCase()}.`, 'drop your number?'],
        'phone'
      );
      return;
    }

    if (step === 'phone') {
      if (!isValidPhone(inputValue)) {
        setErrorHint('enter a 10-digit number');
        return;
      }
      const formatted = formatPhoneDisplay(inputValue);
      setPhoneRaw(inputValue);
      setMessages((prev) => [...prev, { id: `u_phone_${Date.now()}`, sender: 'user', text: formatted }]);
      setInputValue('');
      queueReplies(
        [`texted a code to ${formatted}.`],
        'code',
        () => {
          window.setTimeout(() => setShowSmsBanner(true), 1150);
        }
      );
      return;
    }

    if (step === 'code') {
      const code = inputValue.trim();
      if (!code) {
        setErrorHint('enter any code to continue');
        return;
      }
      finishVerification(code);
    }
  };

  const handleInputChange = (val: string) => {
    setErrorHint('');
    if (step === 'phone') {
      setInputValue(formatPhoneDisplay(val));
    } else if (step === 'code') {
      const clean = val.replace(/\D/g, '').slice(0, 6);
      setInputValue(clean);
      if (clean.length === 6) {
        window.setTimeout(() => finishVerification(clean), 120);
      }
    } else {
      setInputValue(val.slice(0, 24));
    }
  };

  /* 1. MINIMAL NYC MANHATTAN SUBWAY OPENING SPLASH */
  if (step === 'knock') {
    return (
      <div
        role="button"
        tabIndex={0}
        className="onb-splash onb-splash-nyc"
        onClick={startChat}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            startChat();
          }
        }}
        data-testid="onb-knock-enter"
      >
        <div className="onb-splash-top">
          <span className="onb-splash-wordmark">sidequest</span>
        </div>
        <ManhattanSubwayMap />
        <div className="onb-splash-bottom">
          <span className="onb-splash-cue">TAP TO ENTER</span>
        </div>
      </div>
    );
  }

  /* 3. GATSBY-STYLE MINIMAL CONFIRMATION ("you're in, aron") */
  if (step === 'done' && createdUser) {
    return (
      <div
        role="button"
        tabIndex={0}
        className="onb-done-screen"
        onClick={() => onComplete(createdUser)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onComplete(createdUser);
          }
        }}
        data-testid="onb-enter-app"
      >
        <div className="onb-done-center">
          <span className="onb-done-circle">
            <Check size={28} strokeWidth={2.3} />
          </span>
          <p className="onb-done-title">you&apos;re in, {createdUser.firstName.toLowerCase()}</p>
          <span className="onb-done-sub mono">{createdUser.phoneDisplay}</span>
        </div>
        <span className="onb-done-cue">TAP TO CONTINUE</span>
      </div>
    );
  }

  /* 2. ULTRA-CLEAN TEXTING THREAD (ZERO BOT, ZERO PROGRESS BAR) */
  return (
    <div className="onb-screen">
      {showSmsBanner && step === 'code' && (
        <button
          type="button"
          className="onb-sms-banner"
          onClick={() => finishVerification(smsCode)}
          data-testid="sms-autofill-banner"
        >
          <span className="onb-sms-icon">
            <MessageSquare size={15} strokeWidth={2.4} />
          </span>
          <span className="onb-sms-copy">
            <strong>Messages · Sidequest</strong>
            <span>
              Your code is <b className="mono">{smsCode}</b> · tap to autofill
            </span>
          </span>
        </button>
      )}

      <header className="onb-header">
        <span className="onb-wordmark">sidequest</span>
        {onSkipGuest && (
          <button type="button" className="onb-skip-btn" onClick={onSkipGuest}>
            skip
          </button>
        )}
      </header>

      <div className="onb-thread" role="log" aria-live="polite">
        <div className="onb-thread-spacer" />
        {messages.map((m) => (
          <div key={m.id} className={`onb-bubble-row ${m.sender}`}>
            <div className={`onb-bubble ${m.sender}`}>{m.text}</div>
          </div>
        ))}
        {typing && (
          <div className="onb-bubble-row app">
            <div className="onb-bubble app onb-typing" aria-label="Typing">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}
        <div ref={threadEndRef} />
      </div>

      <div className="onb-composer-wrap">
        {errorHint && <p className="onb-error-hint">{errorHint}</p>}
        <form className="onb-composer" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type={step === 'phone' ? 'tel' : 'text'}
            inputMode={step === 'phone' ? 'tel' : step === 'code' ? 'numeric' : 'text'}
            autoComplete={step === 'name' ? 'given-name' : step === 'phone' ? 'tel' : 'one-time-code'}
            placeholder={
              step === 'name'
                ? 'first name'
                : step === 'phone'
                ? '(555) 234-5678'
                : '6-digit code'
            }
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            disabled={typing}
            data-testid={`onb-input-${step}`}
          />
          <button
            type="submit"
            className="onb-send-btn"
            disabled={typing || !inputValue.trim()}
            aria-label="Send"
            data-testid="onb-send-btn"
          >
            <ArrowUp size={17} strokeWidth={2.5} />
          </button>
        </form>
      </div>
    </div>
  );
};
