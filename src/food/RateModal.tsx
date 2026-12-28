import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { X, Minus, Plus, Camera, Check } from 'lucide-react';
import { useClosingTransition } from '../hooks/useClosingTransition';
import type { CrawlStop, FoodCrawl, StopRating } from './types';
import { computeRatingScore } from './planner';
import { loadUser } from '../services/userIdentity';

function resolveReviewerId(crawl: FoodCrawl, fallbackId: string | null): string {
  const user = loadUser();
  if (user?.firstName) {
    const match = crawl.crew.find(
      (m) => m.name.trim().toLowerCase() === user.firstName.trim().toLowerCase()
    );
    if (match) return match.id;
  }
  return fallbackId || crawl.crew[0]?.id || '';
}

export interface RateModalHandle {
  open: (stopId: string, reviewerId: string | null) => void;
}

interface RateModalProps {
  crawl: FoodCrawl;
  allowedReviewerIds: string[];
  showReviewerSelect: boolean;
  onSaveRating: (stopId: string, rating: StopRating) => void;
}

export const RateModal = forwardRef<RateModalHandle, RateModalProps>(({
  crawl,
  allowedReviewerIds,
  showReviewerSelect,
  onSaveRating,
}, ref) => {
  const backdropRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [stopId, setStopId] = useState(crawl.stops[0]?.id || '');
  const initialReviewer = resolveReviewerId(crawl, null);
  const initialStop = crawl.stops.find((stop) => stop.id === stopId);
  const initialRating = initialStop?.ratings[initialReviewer];
  const initialScores = initialRating?.scores || Object.fromEntries(
    crawl.criteria.map((criterion) => [criterion.key, Math.round(criterion.max * 0.8 * 10) / 10])
  );
  const [reviewerId, setReviewerId] = useState<string>(initialReviewer);
  const [scores, setScores] = useState<Record<string, number>>(initialScores);
  const [activeCriterionKey, setActiveCriterionKey] = useState(crawl.criteria[0]?.key ?? '');
  const [actualDish, setActualDish] = useState(initialRating?.actualDish || '');
  const [notes, setNotes] = useState(initialRating?.notes || '');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(initialRating?.photoDataUrl);
  const { closing, requestClose } = useClosingTransition(() => setIsOpen(false), 120, isOpen);

  useImperativeHandle(ref, () => ({
    open: (nextStopId, requestedReviewerId) => {
      backdropRef.current?.style.removeProperty('display');
      backdropRef.current?.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const nextReviewerId = resolveReviewerId(crawl, requestedReviewerId);
        const nextStop = crawl.stops.find((stop) => stop.id === nextStopId);
        const rating = nextStop?.ratings[nextReviewerId];
        setStopId(nextStopId);
        setReviewerId(nextReviewerId);
        setScores(rating?.scores || Object.fromEntries(
          crawl.criteria.map((criterion) => [criterion.key, Math.round(criterion.max * 0.8 * 10) / 10])
        ));
        setActiveCriterionKey(crawl.criteria[0]?.key ?? '');
        setActualDish(rating?.actualDish || '');
        setNotes(rating?.notes || '');
        setPhotoDataUrl(rating?.photoDataUrl);
        setIsOpen(true);
      }));
    },
  }), [crawl]);

  const activeStop: CrawlStop | undefined = crawl.stops.find((s) => s.id === stopId);
  const { raw, maxPossible, score10 } = computeRatingScore(crawl.criteria, scores);
  const activeCriterion = crawl.criteria.find((criterion) => criterion.key === activeCriterionKey) ?? crawl.criteria[0];

  const selectReviewer = (nextReviewerId: string) => {
    const rating = activeStop?.ratings[nextReviewerId];
    setReviewerId(nextReviewerId);
    setScores(rating?.scores || Object.fromEntries(
      crawl.criteria.map((criterion) => [criterion.key, Math.round(criterion.max * 0.8 * 10) / 10])
    ));
    setActiveCriterionKey(crawl.criteria[0]?.key ?? '');
    setActualDish(rating?.actualDish || '');
    setNotes(rating?.notes || '');
    setPhotoDataUrl(rating?.photoDataUrl);
  };

  const updateCriterion = (key: string, val: number, max: number) => {
    const clamped = Math.min(max, Math.max(0, Math.round(val * 10) / 10));
    setScores((prev) => ({ ...prev, [key]: clamped }));
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStop || !reviewerId || !allowedReviewerIds.includes(reviewerId)) return;
    requestClose();
    onSaveRating(activeStop.id, {
      reviewerId,
      scores,
      raw,
      maxPossible,
      score10,
      actualDish: actualDish.trim() || undefined,
      notes: notes.trim(),
      photoDataUrl,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div
      ref={backdropRef}
      className={`modal-backdrop ${closing ? 'is-closing' : ''}`}
      style={{ display: isOpen ? undefined : 'none' }}
      role="dialog"
      aria-modal="true"
      aria-hidden={!isOpen}
      aria-labelledby="rate-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div className="box modal-sheet rate-sheet fade-up">
        <div className="sheet-header">
          <div>
            <h3 id="rate-title" className="rate-stop-title">{activeStop?.name || 'Rate a Stop'}</h3>
            <span className="sheet-kicker">
              Stop {activeStop?.number ?? 1} · {activeStop?.neighborhood}
            </span>
          </div>
          <button type="button" className="icon-close-btn" onClick={requestClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="rate-form">
          <div className="rate-scroll-body">
          <div className="rate-pickers">
            {showReviewerSelect && (
              <div className="field-group">
                <label htmlFor="rate-reviewer-select">Rate for</label>
                <select
                  id="rate-reviewer-select"
                  className="text-input"
                  value={reviewerId}
                  onChange={(e) => selectReviewer(e.target.value)}
                >
                  {crawl.crew
                    .filter((member) => allowedReviewerIds.includes(member.id))
                    .map((member) => (
                      <option key={member.id} value={member.id}>{member.name}</option>
                    ))}
                </select>
              </div>
            )}
            <div className="field-group">
              <label htmlFor="rate-actual-dish">What did you actually get?</label>
              <input
                id="rate-actual-dish"
                type="text"
                className="text-input"
                value={actualDish}
                onChange={(e) => setActualDish(e.target.value)}
                placeholder={activeStop?.order ? `e.g. ${activeStop.order}` : 'Actual dish ordered...'}
                maxLength={80}
              />
            </div>
          </div>

          <div className="sliders-stack">
            {activeCriterion && <p className="rate-active-hint" key={activeCriterion.key}><strong>{activeCriterion.label}</strong> — {activeCriterion.hint}</p>}
            {crawl.criteria.map((c) => {
              const val = scores[c.key] ?? 0;
              return (
                <div key={c.key} className="slider-row" onPointerDown={() => setActiveCriterionKey(c.key)} onFocusCapture={() => setActiveCriterionKey(c.key)}>
                  <div className="slider-top">
                    <div>
                      <strong>{c.label}</strong>
                    </div>
                    <div className="slider-controls">
                      <button
                        type="button"
                        className="nudge-btn"
                        onClick={() => { setActiveCriterionKey(c.key); updateCriterion(c.key, val - c.nudge, c.max); }}
                        aria-label={`Decrease ${c.label}`}
                      >
                        <Minus size={13} />
                      </button>
                      <span className="mono slider-val">
                        {val.toFixed(1)}
                        <small>/{c.max}</small>
                      </span>
                      <button
                        type="button"
                        className="nudge-btn"
                        onClick={() => { setActiveCriterionKey(c.key); updateCriterion(c.key, val + c.nudge, c.max); }}
                        aria-label={`Increase ${c.label}`}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={c.max}
                    step={c.step}
                    value={val}
                    onChange={(e) => { setActiveCriterionKey(c.key); updateCriterion(c.key, parseFloat(e.target.value), c.max); }}
                    className="tactile-range"
                  />
                </div>
              );
            })}
          </div>

          <div className="field-group">
            <label htmlFor="rate-notes">Tasting note</label>
            <input
              id="rate-notes"
              type="text"
              className="text-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Crisp char, wild spice level, worth the wait..."
            />
          </div>

          <div className="photo-upload-row">
            <label className="btn small ghost photo-label">
              <Camera size={15} />
              <span>{photoDataUrl ? 'Change Photo' : 'Add Bite Photo'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                style={{ display: 'none' }}
              />
            </label>
            {photoDataUrl && (
              <div className="photo-thumb-wrap">
                <img src={photoDataUrl} alt="Uploaded dish" className="photo-thumb" />
                <button
                  type="button"
                  className="photo-clear-btn"
                  onClick={() => setPhotoDataUrl(undefined)}
                >
                  Remove
                </button>
              </div>
            )}
          </div>
          </div>

          <div className="sheet-actions">
            <button type="button" className="btn ghost" onClick={requestClose}>
              Cancel
            </button>
            <button type="submit" className="btn">
              <Check size={16} />
              <span>Save {score10.toFixed(1)}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
