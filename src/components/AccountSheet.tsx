import React from 'react';
import { LogOut, Phone, X } from 'lucide-react';
import { useClosingTransition } from '../hooks/useClosingTransition';
import type { SidequestUser } from '../services/userIdentity';

interface AccountSheetProps {
  user: SidequestUser | null;
  onClose: () => void;
  onReplayOnboarding: () => void;
  onSignOut: () => void;
}

export const AccountSheet: React.FC<AccountSheetProps> = ({
  user,
  onClose,
  onReplayOnboarding,
  onSignOut,
}) => {
  const { closing, requestClose } = useClosingTransition(onClose, 140);

  return (
    <div
      className={`sheet-backdrop ${closing ? 'is-closing' : ''}`}
      onClick={requestClose}
      role="dialog"
      aria-modal="true"
      aria-label="Account"
    >
      <div className="account-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />

        <div className="account-sheet-head">
          <div className="account-sheet-user">
            <span className="account-avatar-lg">
              {(user?.firstName || 'G').slice(0, 1).toUpperCase()}
            </span>
            <div>
              <h3>{user ? user.firstName : 'Guest'}</h3>
              <p className="mono">
                {user ? user.phoneDisplay : 'Not signed in'}
              </p>
            </div>
          </div>
          <button type="button" className="icon-close-btn" onClick={requestClose} aria-label="Close">
            <X size={18} strokeWidth={2.4} />
          </button>
        </div>

        <div className="account-footer-actions">
          {user ? (
            <button type="button" className="account-link-btn danger" onClick={onSignOut}>
              <LogOut size={15} /> Sign out
            </button>
          ) : (
            <button type="button" className="account-link-btn" onClick={onReplayOnboarding}>
              <Phone size={15} /> Sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
