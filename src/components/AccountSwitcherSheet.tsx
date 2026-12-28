import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useInstagram } from '../context/InstagramContext';
import {
  getSavedAccounts,
  rememberSavedAccount,
  removeSavedAccount,
  stageSwitchEmail,
  type SavedAccountEntry,
} from '../services/accountRegistry';
import { CheckIcon, CloseIcon, LogOutIcon, PlusIcon, VerifiedBadge } from './Icons';

interface AccountSwitcherSheetProps {
  open: boolean;
  onClose: () => void;
}

export const AccountSwitcherSheet: React.FC<AccountSwitcherSheetProps> = ({ open, onClose }) => {
  const { authUser, currentUser, signOutAccount, signInWithGoogle, showToast } = useInstagram();
  const [accounts, setAccounts] = useState<SavedAccountEntry[]>(() => getSavedAccounts());

  useEffect(() => {
    if (!authUser) return;
    const provider: 'google' | 'email' = authUser.providerData.some((p) => p.providerId === 'google.com')
      ? 'google'
      : 'email';
    rememberSavedAccount({
      uid: authUser.uid,
      username: currentUser.username,
      fullName: currentUser.fullName,
      avatar: currentUser.avatar,
      email: authUser.email || '',
      provider,
    });
    setAccounts(getSavedAccounts());
  }, [authUser, currentUser.username, currentUser.fullName, currentUser.avatar]);

  useEffect(() => {
    if (!open) return;
    setAccounts(getSavedAccounts());
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  if (!open) return null;

  const handleSwitch = async (acct: SavedAccountEntry) => {
    if (acct.uid === authUser?.uid) {
      onClose();
      return;
    }
    onClose();
    if (acct.provider === 'google') {
      await signOutAccount();
      showToast(`Choose ${acct.email || acct.username} in Google Sign-In`);
      await signInWithGoogle(acct.email || undefined);
    } else {
      stageSwitchEmail(acct.email);
      await signOutAccount();
      showToast(`Sign in as @${acct.username}`);
    }
  };

  const handleAddAccount = async () => {
    onClose();
    stageSwitchEmail('');
    await signOutAccount();
    showToast('Sign in or create another account');
  };

  const activeUid = authUser?.uid;
  const list: SavedAccountEntry[] = accounts.some((a) => a.uid === activeUid)
    ? accounts
    : authUser
    ? [
        {
          uid: authUser.uid,
          username: currentUser.username,
          fullName: currentUser.fullName,
          avatar: currentUser.avatar,
          email: authUser.email || '',
          provider: 'email',
          lastUsedMs: Date.now(),
        },
        ...accounts,
      ]
    : accounts;

  return createPortal(
    <div
      className="rb-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Switch accounts"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="rb-sheet tr-acct-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="rb-sheet-handle" />
        <h3 className="tr-sheet-title">Switch accounts</h3>

        <div className="tr-acct-list">
          {list.map((acct) => {
            const isActive = acct.uid === activeUid;
            return (
              <div key={acct.uid} className={`tr-acct-row ${isActive ? 'is-active' : ''}`}>
                <button
                  type="button"
                  className="tr-acct-row-btn"
                  onClick={() => void handleSwitch(acct)}
                >
                  <img src={acct.avatar} alt={acct.username} className="tr-acct-avatar" />
                  <span className="tr-acct-info">
                    <strong>
                      {acct.fullName || acct.username}
                      {isActive && currentUser.verified && <VerifiedBadge size={13} />}
                    </strong>
                    <small>@{acct.username}{acct.email ? ` · ${acct.provider === 'google' ? 'Google' : acct.email}` : ''}</small>
                  </span>
                </button>
                {isActive ? (
                  <span className="tr-acct-check" aria-label="Active account">
                    <CheckIcon size={14} />
                  </span>
                ) : (
                  <button
                    type="button"
                    className="tr-acct-rm"
                    aria-label={`Remove ${acct.username} from switcher`}
                    onClick={() => setAccounts(removeSavedAccount(acct.uid))}
                  >
                    <CloseIcon size={14} />
                  </button>
                )}
              </div>
            );
          })}

          <button type="button" className="tr-acct-add-row" onClick={() => void handleAddAccount()}>
            <span className="tr-acct-add-circle">
              <PlusIcon size={20} />
            </span>
            <span>Add Feed account</span>
          </button>
        </div>

        <button
          type="button"
          className="tr-acct-logout-row"
          onClick={() => {
            onClose();
            void signOutAccount();
          }}
        >
          <LogOutIcon size={18} />
          <span>Log out @{currentUser.username}</span>
        </button>
      </div>
    </div>,
    document.body
  );
};
