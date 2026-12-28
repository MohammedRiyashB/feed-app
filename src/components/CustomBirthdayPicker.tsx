import React, { useEffect, useMemo, useState } from 'react';
import { ChevronIcon, CloseIcon } from './Icons';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const CURRENT_YEAR = 2026;
const YEARS = Array.from({ length: 95 }, (_, i) => CURRENT_YEAR - 13 - i);

type PickerTab = 'month' | 'day' | 'year';

export function getDaysInMonth(monthName: string, yearStr: string): number {
  const mIdx = MONTHS.indexOf(monthName);
  if (mIdx < 0) return 31;
  const yr = Number(yearStr) || 2004; // default leap-safe year when year not chosen yet
  return new Date(yr, mIdx + 1, 0).getDate();
}

interface CustomBirthdayPickerProps {
  month: string;
  day: string;
  year: string;
  invalid?: boolean;
  onChange: (next: { month: string; day: string; year: string }) => void;
}

export const CustomBirthdayPicker: React.FC<CustomBirthdayPickerProps> = ({
  month,
  day,
  year,
  invalid = false,
  onChange,
}) => {
  const [openTab, setOpenTab] = useState<PickerTab | null>(null);

  const maxDay = useMemo(() => getDaysInMonth(month, year), [month, year]);
  const days = useMemo(() => Array.from({ length: maxDay }, (_, i) => i + 1), [maxDay]);

  useEffect(() => {
    if (!openTab) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenTab(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openTab]);

  const selectMonth = (m: string) => {
    const nextMax = getDaysInMonth(m, year);
    const clampedDay = day && Number(day) > nextMax ? String(nextMax) : day;
    onChange({ month: m, day: clampedDay, year });
    setOpenTab('day');
  };

  const selectDay = (d: number) => {
    onChange({ month, day: String(d), year });
    setOpenTab('year');
  };

  const selectYear = (y: number) => {
    const nextMax = getDaysInMonth(month, String(y));
    const clampedDay = day && Number(day) > nextMax ? String(nextMax) : day;
    onChange({ month, day: clampedDay, year: String(y) });
    if (month && clampedDay) {
      setOpenTab(null);
    } else if (!month) {
      setOpenTab('month');
    } else {
      setOpenTab('day');
    }
  };

  const shortMonth = month ? SHORT_MONTHS[MONTHS.indexOf(month)] || month.slice(0, 3) : 'Month';

  return (
    <>
      <div className={`tr-bday-row ${invalid ? 'is-invalid' : ''}`}>
        <button
          id="signup-month-btn"
          type="button"
          className={`tr-bday-chip ${month ? 'has-val' : ''} ${openTab === 'month' ? 'is-open' : ''}`}
          aria-haspopup="dialog"
          aria-expanded={openTab === 'month'}
          onClick={() => setOpenTab('month')}
        >
          <span className="tr-bday-val">{shortMonth}</span>
          <ChevronIcon dir="down" size={14} />
        </button>

        <button
          id="signup-day-btn"
          type="button"
          className={`tr-bday-chip ${day ? 'has-val' : ''} ${openTab === 'day' ? 'is-open' : ''}`}
          aria-haspopup="dialog"
          aria-expanded={openTab === 'day'}
          onClick={() => setOpenTab('day')}
        >
          <span className="tr-bday-val">{day || 'Day'}</span>
          <ChevronIcon dir="down" size={14} />
        </button>

        <button
          id="signup-year-btn"
          type="button"
          className={`tr-bday-chip ${year ? 'has-val' : ''} ${openTab === 'year' ? 'is-open' : ''}`}
          aria-haspopup="dialog"
          aria-expanded={openTab === 'year'}
          onClick={() => setOpenTab('year')}
        >
          <span className="tr-bday-val">{year || 'Year'}</span>
          <ChevronIcon dir="down" size={14} />
        </button>
      </div>

      {openTab && (
        <div
          className="tr-dp-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Select birthday"
          onClick={() => setOpenTab(null)}
        >
          <div className="tr-dp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="tr-dp-grabber" aria-hidden="true" />
            <div className="tr-dp-head">
              <strong>Select birthday</strong>
              <button
                type="button"
                className="tr-dp-close"
                aria-label="Close date picker"
                onClick={() => setOpenTab(null)}
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <div className="tr-dp-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={openTab === 'month'}
                className={`tr-dp-tab ${openTab === 'month' ? 'is-active' : ''}`}
                onClick={() => setOpenTab('month')}
              >
                {shortMonth}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={openTab === 'day'}
                className={`tr-dp-tab ${openTab === 'day' ? 'is-active' : ''}`}
                onClick={() => setOpenTab('day')}
              >
                {day ? `Day ${day}` : 'Day'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={openTab === 'year'}
                className={`tr-dp-tab ${openTab === 'year' ? 'is-active' : ''}`}
                onClick={() => setOpenTab('year')}
              >
                {year || 'Year'}
              </button>
            </div>

            <div className="tr-dp-body">
              {openTab === 'month' && (
                <div className="tr-dp-grid tr-dp-grid--months">
                  {MONTHS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`tr-dp-option ${month === m ? 'is-selected' : ''}`}
                      onClick={() => selectMonth(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}

              {openTab === 'day' && (
                <div className="tr-dp-grid tr-dp-grid--days">
                  {days.map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`tr-dp-option tr-dp-option--day ${day === String(d) ? 'is-selected' : ''}`}
                      onClick={() => selectDay(d)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              )}

              {openTab === 'year' && (
                <div className="tr-dp-grid tr-dp-grid--years">
                  {YEARS.map((y) => (
                    <button
                      key={y}
                      type="button"
                      className={`tr-dp-option ${year === String(y) ? 'is-selected' : ''}`}
                      onClick={() => selectYear(y)}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="tr-dp-foot">
              <button
                type="button"
                className="tr-dp-done"
                onClick={() => setOpenTab(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
