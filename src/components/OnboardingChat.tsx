import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Check, MessageSquare, Sparkles } from 'lucide-react';
import {
  formatPhoneDisplay,
  isValidPhone,
  saveUser,
  type SidequestUser,
} from '../services/userIdentity';

interface ChatMsg {
  id: string;
  sender: 'bot' | 'user';
  text: string;
}

type Step = 'name' | 'phone' | 'code' | 'done';
type BotMood = 'wave' | 'curious' | 'sms' | 'happy';

interface OnboardingChatProps {
  onComplete: (user: SidequestUser) => void;
  onSkipGuest?: () => void;
}

function SidequestBuddy({ mood }: { mood: BotMood }) {
  return (
    <div className={`sq-buddy mood-${mood}`} aria-hidden="true">
      <div className="sq-buddy-antenna" />
      <div className="sq-buddy-bezel">
        <div className="sq-buddy-screen">
          {mood === 'happy' ? (
            <svg viewBox="0 0 36 22" width="36" height="22">
              <path d="M6 12 L10 8 L14 12" fill="none" stroke="#D9DDA2" strokeWidth="2.8" strokeLinecap="square" />
              <path d="M22 12 L26 8 L30 12" fill="none" stroke="#D9DDA2" strokeWidth="2.8" strokeLinecap="square" />
              <rect x="13" y="16" width="10" height="2.6" rx="1" fill="#D9DDA2" />
            </svg>
          ) : mood === 'sms' ? (
            <svg viewBox="0 0 36 22" width="36" height="22">
              <rect x="7" y="6" width="5" height="6" rx="1" fill="#D9DDA2" />
              <rect x="24" y="6" width="5" height="6" rx="1" fill="#D9DDA2" />
              <rect x="15" y="15" width="6" height="3" rx="1" fill="#A6B279" />
            </svg>
          ) : mood === 'curious' ? (
            <svg viewBox="0 0 36 22" width="36" height="22">
              <rect x="7" y="6" width="5.5" height="6.5" rx="1.2" fill="#D9DDA2" />
              <rect x="23.5" y="5" width="5.5" height="7.5" rx="1.2" fill="#D9DDA2" />
              <rect x="15" y="15.5" width="6" height="2.5" rx="1" fill="#D9DDA2" />
            </svg>
          ) : (
            <svg viewBox="0 0 36 22" width="36" height="22">
              <rect x="8" y="6" width="5" height="6" rx="1.2" fill="#D9DDA2" />
              <rect x="23" y="6" width="5" height="6" rx="1.2" fill="#D9DDA2" />
              <rect x="13" y="15" width="10" height="2.4" rx="1" fill="#A6B279" />
            </svg>
          )}
        </div>
      </div>
      <div className="sq-buddy-leds">
        <span className="led-dot led-red" />
        <span className="led-dot led-lime" />
      </div>
    </div>
  );
}

export const OnboardingChat: React.FC<OnboardingChatProps> = ({ onComplete, onSkipGuest }) => {
  const [step, setStep] = useState<Step>('name');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [typing, setTyping] = useState(true);
  const [inputValue, setInputValue] = useState('');
  const [firstName, setFirstName] = useState('');
  const [phoneRaw, setPhoneRaw] = useState('');
  const [smsCode] = useState(() => String(Math.floor(100000 + Math.random() * 900000)));
  const [showSmsBanner, setShowSmsBanner] = useState(false);
  const [createdUser, setCreatedUser] = useState<SidequestUser | null>(null);
  const [errorHint, setErrorHint] = useState('');

  const threadEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const mood: BotMood =
    step === 'done' ? 'happy' : step === 'code' ? 'sms' : step === 'phone' ? 'curious' : 'wave';

  useEffect(() => {
    const t1 = window.setTimeout(() => {
      setMessages([{ id: 'b1', sender: 'bot', text: "hey! welcome to sidequest." }]);
    }, 320);
    const t2 = window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        { id: 'b2', sender: 'bot', text: "no emails, no passwords. what's your first name?" },
      ]);
      setTyping(false);
    }, 880);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing, step]);

  const queueBotReplies = (lines: string[], nextStep: Step, after?: () => void) => {
    setTyping(true);
    lines.forEach((line, idx) => {
      window.setTimeout(() => {
        setMessages((prev) => [...prev, { id: `b_${Date.now()}_${idx}`, sender: 'bot', text: line }]);
        if (idx === lines.length - 1) {
          setTyping(false);
          setStep(nextStep);
          after?.();
        }
      }, 480 + idx * 520);
    });
  };

  const finishVerification = (codeUsed: string) => {
    setShowSmsBanner(false);
    setMessages((prev) => [...prev, { id: `u_code_${Date.now()}`, sender: 'user', text: codeUsed }]);
    setInputValue('');
    const user = saveUser(firstName, phoneRaw);
    setCreatedUser(user);
    queueBotReplies(
      [
        `locked in, ${user.firstName}.`,
        "you're all set for Two Bites, Palshi, Pub Golf & Roll Call.",
      ],
      'done'
    );
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorHint('');
    if (typing) return;

    if (step === 'name') {
      const clean = inputValue.trim().split(/\s+/)[0];
      if (!clean || clean.length < 2) {
        setErrorHint('Drop your first name to continue');
        return;
      }
      setFirstName(clean);
      setMessages((prev) => [...prev, { id: `u_name_${Date.now()}`, sender: 'user', text: clean }]);
      setInputValue('');
      queueBotReplies(
        [
          `good to meet you, ${clean}.`,
          'drop your phone number so we can save your nights & keep room codes synced.',
        ],
        'phone'
      );
      return;
    }

    if (step === 'phone') {
      if (!isValidPhone(inputValue)) {
        setErrorHint('Enter a 10-digit US phone number');
        return;
      }
      const formatted = formatPhoneDisplay(inputValue);
      setPhoneRaw(inputValue);
      setMessages((prev) => [...prev, { id: `u_phone_${Date.now()}`, sender: 'user', text: formatted }]);
      setInputValue('');
      queueBotReplies(
        [`just texted a 6-digit code to ${formatted}. tap it above or type it below.`],
        'code',
        () => {
          window.setTimeout(() => setShowSmsBanner(true), 420);
        }
      );
      return;
    }

    if (step === 'code') {
      const digits = inputValue.replace(/\D/g, '');
      if (digits.length < 4) {
        setErrorHint('Enter the 6-digit code from Messages');
        return;
      }
      finishVerification(digits);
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
        window.setTimeout(() => finishVerification(clean), 140);
      }
    } else {
      setInputValue(val.slice(0, 24));
    }
  };

  return (
    <div className="onb-screen">
      {/* Simulated native iOS SMS Autofill Banner */}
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

      {/* Top hardware bar */}
      <header className="onb-header">
        <div className="onb-brand">
          <span className="onb-brand-dot" />
          <span className="onb-wordmark">sidequest</span>
        </div>
        {onSkipGuest && (
          <button type="button" className="onb-skip-btn" onClick={onSkipGuest}>
            Skip
          </button>
        )}
      </header>

      {/* Whimsical Devin-Bots-inspired hardware hero */}
      <div className="onb-buddy-stage">
        <SidequestBuddy mood={mood} />
        <div className="onb-step-pills" aria-label="Signup progress">
          <span className={`onb-pill ${step === 'name' ? 'active' : 'done'}`}>Name</span>
          <span className={`onb-pill ${step === 'phone' ? 'active' : step === 'code' || step === 'done' ? 'done' : ''}`}>
            Phone
          </span>
          <span className={`onb-pill ${step === 'code' ? 'active' : step === 'done' ? 'done' : ''}`}>
            Verify
          </span>
        </div>
      </div>

      {/* Texting thread */}
      <div className="onb-thread" role="log" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={`onb-bubble-row ${m.sender}`}>
            <div className={`onb-bubble ${m.sender}`}>{m.text}</div>
          </div>
        ))}
        {typing && (
          <div className="onb-bubble-row bot">
            <div className="onb-bubble bot onb-typing" aria-label="Typing">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}
        <div ref={threadEndRef} />
      </div>

      {/* Bottom iMessage-style composer or final CTA */}
      <div className="onb-composer-wrap">
        {errorHint && <p className="onb-error-hint">{errorHint}</p>}
        {step === 'done' && createdUser ? (
          <button
            type="button"
            className="onb-enter-btn"
            onClick={() => onComplete(createdUser)}
            data-testid="onb-enter-app"
          >
            <Sparkles size={16} strokeWidth={2.4} />
            <span>Enter Sidequest</span>
            <Check size={16} strokeWidth={2.6} />
          </button>
        ) : (
          <form className="onb-composer" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type={step === 'phone' ? 'tel' : 'text'}
              inputMode={step === 'phone' ? 'tel' : step === 'code' ? 'numeric' : 'text'}
              autoComplete={step === 'name' ? 'given-name' : step === 'phone' ? 'tel' : 'one-time-code'}
              placeholder={
                step === 'name'
                  ? 'First name...'
                  : step === 'phone'
                  ? '(555) 234-5678'
                  : '6-digit code...'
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
              <ArrowUp size={18} strokeWidth={2.6} />
            </button>
          </form>
        )}
        <p className="onb-privacy-note">
          First name + phone only. Zero email, zero spam.
        </p>
      </div>
    </div>
  );
};
