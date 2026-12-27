import React, { useMemo } from 'react';
import type { User } from '../types/instagram';
import { VerifiedBadge } from './Icons';

interface SmartAutocompleteProps {
  value: string;
  users: User[];
  hashtags: string[];
  onSelect: (nextValue: string) => void;
  position?: 'above' | 'below';
}

const DEFAULT_TAGS = [
  'feed',
  'tech',
  'design',
  'daily',
  'photography',
  'thoughts',
  'moments',
  'news',
  'india',
  'coding',
  'music',
  'travel',
];

function extractActiveToken(value: string): { trigger: '@' | '#'; query: string; start: number } | null {
  const match = value.match(/(?:^|\s)([@#])([a-zA-Z0-9._]*)$/);
  if (!match) return null;
  const trigger = match[1] as '@' | '#';
  const query = match[2].toLowerCase();
  const full = match[0];
  const start = value.length - (query.length + 1);
  if (full.length === 0 || start < 0) return null;
  return { trigger, query, start };
}

export const SmartAutocomplete: React.FC<SmartAutocompleteProps> = ({
  value,
  users,
  hashtags,
  onSelect,
  position = 'below',
}) => {
  const token = useMemo(() => extractActiveToken(value), [value]);

  const userMatches = useMemo(() => {
    if (!token || token.trigger !== '@') return [];
    const q = token.query;
    return users
      .filter(
        (u) =>
          !q ||
          u.username.toLowerCase().includes(q) ||
          u.fullName.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [token, users]);

  const tagMatches = useMemo(() => {
    if (!token || token.trigger !== '#') return [];
    const pool = Array.from(
      new Set([...hashtags.map((t) => t.replace(/^#/, '').toLowerCase()), ...DEFAULT_TAGS])
    );
    const q = token.query;
    return pool.filter((t) => !q || t.includes(q)).slice(0, 6);
  }, [token, hashtags]);

  if (!token) return null;
  if (token.trigger === '@' && userMatches.length === 0) return null;
  if (token.trigger === '#' && tagMatches.length === 0) return null;

  const insertToken = (replacement: string) => {
    const before = value.slice(0, token.start);
    onSelect(`${before}${token.trigger}${replacement} `);
  };

  return (
    <div
      className={`up-ac-menu ${position === 'above' ? 'is-above' : 'is-below'}`}
      role="listbox"
      aria-label={token.trigger === '@' ? 'Mention suggestions' : 'Hashtag suggestions'}
    >
      {token.trigger === '@'
        ? userMatches.map((u) => (
            <button
              key={u.id}
              type="button"
              role="option"
              className="up-ac-item"
              onMouseDown={(e) => {
                e.preventDefault();
                insertToken(u.username);
              }}
            >
              <img src={u.avatar} alt={u.username} className="up-ac-avatar" />
              <span className="up-ac-copy">
                <strong>
                  <span>{u.fullName}</span>
                  {u.verified && <VerifiedBadge size={12} />}
                </strong>
                <small>@{u.username}</small>
              </span>
            </button>
          ))
        : tagMatches.map((tag) => (
            <button
              key={tag}
              type="button"
              role="option"
              className="up-ac-item"
              onMouseDown={(e) => {
                e.preventDefault();
                insertToken(tag);
              }}
            >
              <span className="up-ac-hash">#</span>
              <span className="up-ac-copy">
                <strong>#{tag}</strong>
                <small>Topic</small>
              </span>
            </button>
          ))}
    </div>
  );
};
