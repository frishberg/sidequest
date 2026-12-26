import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, MessageSquare, X } from 'lucide-react';
import { ClinkSplash } from './ClinkSplash';
import {
  formatPhoneDisplay,
  isValidPhone,
  normalizePhoneE164,
  saveUser,
  type SidequestUser,
} from '../services/userIdentity';
import {
  clearRecaptchaVerifier,
  confirmPhoneSmsCode,
  sendPhoneSmsCode,
} from '../services/firebase';
import type { ConfirmationResult } from 'firebase/auth';
import { useClosingTransition } from '../hooks/useClosingTransition';

interface ChatMsg {
  id: number;
  sender: 'bot' | 'user';
  text: string;
}

type InputKind = 'name' | 'phone' | 'code' | 'gag';

interface InputConfig {
  kind: InputKind;
  placeholder: string;
  maxLength: number;
  inputMode: 'text' | 'tel' | 'numeric';
  autoComplete: string;
}

interface OnboardingChatProps {
  onComplete: (user: SidequestUser) => void;
  onSkipGuest?: (user: SidequestUser) => void;
  verifyOnly?: boolean;
  initialName?: string;
  initialPhone?: string;
  allowSinglePhone?: boolean;
  onCancel?: () => void;
}

const TYPING_MS = 1600;
const MSG_DELAY = 250;

const sanitizeName = (raw: string) => raw.replace(/[^a-zA-Z\s'-]/g, '').slice(0, 40);

export const OnboardingChat: React.FC<OnboardingChatProps> = ({
  onComplete,
  onSkipGuest,
  verifyOnly = false,
  initialName = '',
  initialPhone = '',
  allowSinglePhone = true,
  onCancel,
}) => {
  const { closing, requestClose } = useClosingTransition(
    () => onCancel?.(),
    140,
    verifyOnly && Boolean(onCancel)
  );
  const initialPhoneValue = initialPhone
    ? initialPhone.includes('(') ? initialPhone : formatPhoneDisplay(initialPhone)
    : '';
  const [phase, setPhase] = useState<'splash' | 'chat'>(verifyOnly ? 'chat' : 'splash');
  const [messages, setMessages] = useState<ChatMsg[]>(() =>
    verifyOnly ? [{ id: 1, sender: 'bot', text: 'Verify your phone to play together.' }] : []
  );
  const [typing, setTyping] = useState(false);
  const [inputVisible, setInputVisible] = useState(verifyOnly);
  const [inputConfig, setInputConfig] = useState<InputConfig>({
    kind: verifyOnly ? 'phone' : 'name',
    placeholder: verifyOnly ? '(555) 000-0000' : 'Aron',
    maxLength: verifyOnly ? 14 : 40,
    inputMode: verifyOnly ? 'tel' : 'text',
    autoComplete: verifyOnly ? 'tel' : 'given-name',
  });
  const [inputValue, setInputValue] = useState(initialPhoneValue);
  const [busy, setBusy] = useState(false);
  const [smsCode] = useState(() => String(Math.floor(100000 + Math.random() * 900000)));
  const [showSmsBanner, setShowSmsBanner] = useState(false);

  const stepRef = useRef(verifyOnly ? 1 : 0);
  const userDataRef = useRef({ firstName: initialName, phone: initialPhone });
  const msgCounterRef = useRef(verifyOnly ? 1 : 0);
  const busyRef = useRef(false);
  const cancelledRef = useRef(false);
  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const isLiveFirebaseSmsRef = useRef(false);
  const inputValueRef = useRef(initialPhoneValue);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
      clearRecaptchaVerifier();
    };
  }, []);

  const delay = (ms: number) =>
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, ms);
    });

  const scrollToBottom = () => {
    window.setTimeout(() => threadEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
    window.setTimeout(() => threadEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 220);
  };

  const addMessage = (text: string, sender: 'bot' | 'user') => {
    if (cancelledRef.current) return;
    const id = ++msgCounterRef.current;
    setMessages((prev) => [...prev, { id, sender, text }]);
    scrollToBottom();
  };

  const showTypingThen = async (ms = TYPING_MS) => {
    if (cancelledRef.current) return;
    setTyping(true);
    scrollToBottom();
    await delay(ms);
    if (cancelledRef.current) return;
    setTyping(false);
  };

  const showInput = (config: InputConfig) => {
    if (cancelledRef.current) return;
    setInputValue('');
    inputValueRef.current = '';
    setInputConfig(config);
    setInputVisible(true);
    window.setTimeout(() => {
      inputRef.current?.focus();
      scrollToBottom();
    }, 150);
  };

  const dismissInput = () => {
    setInputVisible(false);
    inputRef.current?.blur();
  };

  const runStep = async (step: number) => {
    stepRef.current = step;
    if (cancelledRef.current) return;

    if (step === 0) {
      await delay(500);
      await showTypingThen(TYPING_MS);
      addMessage("what's your first name?", 'bot');
      await delay(MSG_DELAY);
      showInput({
        kind: 'name',
        placeholder: 'Aron',
        maxLength: 40,
        inputMode: 'text',
        autoComplete: 'given-name',
      });
      return;
    }

    if (step === 1) {
      await showTypingThen(TYPING_MS);
      addMessage("beautiful. what's your number?", 'bot');
      await delay(MSG_DELAY);
      showInput({
        kind: 'phone',
        placeholder: '(555) 000-0000',
        maxLength: 14,
        inputMode: 'tel',
        autoComplete: 'tel',
      });
      return;
    }

    if (step === 2) {
      await showTypingThen(1400);
      addMessage('we just texted you a code, type it in', 'bot');
      await delay(MSG_DELAY);
      showInput({
        kind: 'code',
        placeholder: '6-digit code',
        maxLength: 6,
        inputMode: 'numeric',
        autoComplete: 'one-time-code',
      });
      if (!isLiveFirebaseSmsRef.current) {
        window.setTimeout(() => {
          if (!cancelledRef.current && stepRef.current === 2) {
            setShowSmsBanner(true);
          }
        }, 900);
      }
    }
  };

  const startChat = () => {
    if (phase !== 'splash') return;
    setPhase('chat');
    void runStep(0);
  };

  const completeVerification = async (enteredCode: string) => {
    let firebaseUid: string | undefined;

    if (confirmationRef.current) {
      const check = await confirmPhoneSmsCode(
        confirmationRef.current,
        enteredCode,
        userDataRef.current.firstName,
        formatPhoneDisplay(userDataRef.current.phone)
      );
      if (!check.ok) {
        await delay(250);
        await showTypingThen(900);
        addMessage("that code didn't work, try again", 'bot');
        await delay(MSG_DELAY);
        showInput({
          kind: 'code',
          placeholder: '6-digit code',
          maxLength: 6,
          inputMode: 'numeric',
          autoComplete: 'one-time-code',
        });
        return;
      }
      firebaseUid = check.uid;
    }

    stepRef.current = 3;
    setShowSmsBanner(false);
    dismissInput();
    const saved = saveUser(userDataRef.current.firstName, userDataRef.current.phone, firebaseUid);
    if (verifyOnly) {
      onComplete(saved);
      return;
    }

    // Gatsby WaitlistSheet MySpace gag right after code verification
    await delay(400);
    await showTypingThen(1200);
    addMessage("what's your myspace url?", 'bot');
    await delay(MSG_DELAY);
    showInput({
      kind: 'gag',
      placeholder: 'type one if you have it...',
      maxLength: 80,
      inputMode: 'text',
      autoComplete: 'off',
    });

    await delay(3300);
    if (cancelledRef.current) return;

    stepRef.current = 4;
    dismissInput();
    setInputValue('');
    inputValueRef.current = '';
    await showTypingThen(1400);
    addMessage('haha just kidding, worth a try', 'bot');
    await delay(1400);
    await showTypingThen(1000);
    addMessage(`you're in, ${saved.firstName.toLowerCase()}.`, 'bot');
    await delay(2400);
    if (!cancelledRef.current) {
      onComplete(saved);
    }
  };

  const handleSkipOnePhone = () => {
    if (!allowSinglePhone || !onSkipGuest || !isValidPhone(userDataRef.current.phone)) return;
    const saved = saveUser(userDataRef.current.firstName, userDataRef.current.phone);
    onSkipGuest(saved);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (inputConfig.kind === 'gag') return;
    if (busyRef.current) return;
    const val = inputValue.trim();
    if (!val) return;

    busyRef.current = true;
    setBusy(true);
    setInputValue('');
    inputValueRef.current = '';

    const step = stepRef.current;

    if (step === 0) {
      addMessage(val, 'user');
      const clean = val.split(/\s+/)[0];
      if (clean.length < 2) {
        await delay(300);
        await showTypingThen(1200);
        addMessage('give us a real name', 'bot');
        await delay(MSG_DELAY);
        showInput({
          kind: 'name',
          placeholder: 'Aron',
          maxLength: 40,
          inputMode: 'text',
          autoComplete: 'given-name',
        });
        busyRef.current = false;
        setBusy(false);
        return;
      }
      userDataRef.current.firstName = clean;
      await delay(500);
      await runStep(1);
      busyRef.current = false;
      setBusy(false);
      return;
    }

    if (step === 1) {
      addMessage(val, 'user');
      const digits = val.replace(/\D/g, '');
      if (digits.length !== 10) {
        await delay(300);
        await showTypingThen(1200);
        addMessage("that doesn't look right, try again", 'bot');
        await delay(MSG_DELAY);
        showInput({
          kind: 'phone',
          placeholder: '(555) 000-0000',
          maxLength: 14,
          inputMode: 'tel',
          autoComplete: 'tel',
        });
        busyRef.current = false;
        setBusy(false);
        return;
      }
      userDataRef.current.phone = val;
      const phoneE164 = normalizePhoneE164(val);
      const smsRes = await sendPhoneSmsCode(phoneE164, 'sq-recaptcha-container');
      if (smsRes.ok && smsRes.confirmation) {
        confirmationRef.current = smsRes.confirmation;
        isLiveFirebaseSmsRef.current = true;
      } else {
        await delay(300);
        await showTypingThen(700);
        addMessage("Couldn't send a code. Check the number and try again.", 'bot');
        await delay(MSG_DELAY);
        showInput({
          kind: 'phone',
          placeholder: '(555) 000-0000',
          maxLength: 14,
          inputMode: 'tel',
          autoComplete: 'tel',
        });
        setInputValue(formatPhoneDisplay(val));
        inputValueRef.current = formatPhoneDisplay(val);
        busyRef.current = false;
        setBusy(false);
        return;
      }
      await delay(300);
      await runStep(2);
      busyRef.current = false;
      setBusy(false);
      return;
    }

    if (step === 2) {
      addMessage('••••••', 'user');
      await completeVerification(val);
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleInputChange = (raw: string) => {
    if (busyRef.current && inputConfig.kind !== 'gag') return;
    let next = raw;
    if (inputConfig.kind === 'phone') {
      next = formatPhoneDisplay(raw);
      userDataRef.current.phone = next;
    } else if (inputConfig.kind === 'code') {
      next = raw.replace(/\D/g, '').slice(0, 6);
    } else if (inputConfig.kind === 'name') {
      next = sanitizeName(raw);
    }
    setInputValue(next);
    inputValueRef.current = next;

    // Auto-submit on 6 digits just like Gatsby's WaitlistSheet
    if (inputConfig.kind === 'code' && next.length === 6 && !busyRef.current) {
      busyRef.current = true;
      setBusy(true);
      setInputValue('');
      addMessage('••••••', 'user');
      window.setTimeout(() => {
        void completeVerification(next).finally(() => {
          busyRef.current = false;
          setBusy(false);
        });
      }, 100);
    }
  };

  const handleAutofillBanner = () => {
    if (busyRef.current || stepRef.current !== 2) return;
    busyRef.current = true;
    setBusy(true);
    setInputValue('');
    inputValueRef.current = '';
    addMessage('••••••', 'user');
    void completeVerification(smsCode).finally(() => {
      busyRef.current = false;
      setBusy(false);
    });
  };

  /* 1. MINIMAL TWO-DRINKS CLINK SPLASH (GATSBY KNOCK-INSPIRED) */
  if (phase === 'splash') {
    return <ClinkSplash onEnter={startChat} />;
  }

  /* 2. GATSBY-FAITHFUL TEXTING SHEET (TOP-DOWN THREAD, HAIRLINE COMPOSER) */
  return (
    <div className={`onb-screen ${verifyOnly ? 'is-auth-gate' : ''} ${closing ? 'is-closing' : ''}`}>
      {showSmsBanner && stepRef.current === 2 && (
        <button
          type="button"
          className="onb-sms-banner"
          onClick={handleAutofillBanner}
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

      <header className="onb-header onb-header-centered">
        <span className="onb-wordmark-centered">sidequest</span>
        {verifyOnly && onCancel && (
          <button type="button" className="onb-close-btn" onClick={requestClose} aria-label="Close">
            <X size={20} strokeWidth={1.8} />
          </button>
        )}
      </header>

      <div className="onb-thread onb-thread-gatsby" role="log" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={`onb-bubble-row ${m.sender === 'bot' ? 'app' : 'user'}`}>
            <div className={`onb-bubble ${m.sender === 'bot' ? 'app' : 'user'}`}>{m.text}</div>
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

      {inputVisible && (
        <form className="onb-gatsby-input-row" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type={inputConfig.kind === 'phone' ? 'tel' : 'text'}
            inputMode={inputConfig.inputMode}
            autoComplete={inputConfig.autoComplete}
            autoCapitalize={inputConfig.kind === 'name' ? 'words' : 'none'}
            autoCorrect="off"
            spellCheck={false}
            maxLength={inputConfig.maxLength}
            placeholder={inputConfig.placeholder}
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            disabled={busy && inputConfig.kind !== 'gag'}
            data-testid={`onb-input-${inputConfig.kind}`}
          />
          <button
            type="submit"
            className="onb-gatsby-send"
            disabled={(busy && inputConfig.kind !== 'gag') || !inputValue.trim()}
            aria-label="Send"
            data-testid="onb-send-btn"
          >
            <ArrowRight size={19} strokeWidth={2} />
          </button>
        </form>
      )}
      {inputVisible && inputConfig.kind === 'phone' && allowSinglePhone && onSkipGuest && (
        <button
          type="button"
          className="onb-single-phone-link"
          onClick={handleSkipOnePhone}
          disabled={!isValidPhone(inputValue) || busy}
        >
          Skip, play on one phone
        </button>
      )}
      <div id="sq-recaptcha-container" style={{ display: 'none' }} />
    </div>
  );
};
