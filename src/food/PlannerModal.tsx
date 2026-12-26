import React, { useState } from 'react';
import { Sparkles, X, MapPin, Users, Utensils } from 'lucide-react';
import { useClosingTransition } from '../hooks/useClosingTransition';
import type { FoodCrawl } from './types';
import { generateAiFoodCrawl } from './planner';

interface PlannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (crawl: FoodCrawl) => void;
}

const QUICK_CUISINES = ['Thai', 'Pizza', 'Tacos', 'Ramen', 'Bagels', 'Burgers', 'Ice Cream', 'Coffee'];
const QUICK_CITIES = ['NYC', 'Chicago', 'LA', 'SF', 'Austin', 'Tokyo'];

export const PlannerModal: React.FC<PlannerModalProps> = ({ isOpen, onClose, onCreated }) => {
  const [cuisine, setCuisine] = useState('Thai');
  const [city, setCity] = useState('NYC');
  const [stopCountInput, setStopCountInput] = useState<string>('');
  const [crewInput, setCrewInput] = useState('Aron, Josh, Maya');
  const [isPlanning, setIsPlanning] = useState(false);
  const { closing, requestClose } = useClosingTransition(onClose, 140, isOpen);

  if (!isOpen) return null;

  const parsedCount = stopCountInput.trim() === '' ? 5 : Number(stopCountInput);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cuisine.trim() || !city.trim()) return;
    setIsPlanning(true);

    setTimeout(() => {
      const crewNames = crewInput
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean);
      const crawl = generateAiFoodCrawl({
        cuisine,
        city,
        stopCount: Number.isFinite(parsedCount) && parsedCount >= 3 ? parsedCount : 5,
        crewNames: crewNames.length ? crewNames : ['Aron', 'Josh'],
      });
      setIsPlanning(false);
      onCreated(crawl);
      requestClose();
    }, 650);
  };

  return (
    <div
      className={`modal-backdrop ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="planner-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div className="box modal-sheet planner-sheet fade-up">
        <div className="sheet-header">
          <div>
            <span className="sheet-kicker">
              <Sparkles size={13} /> LOCAL AI CRAWL PLANNER
            </span>
            <h3 id="planner-title">Plan a Food Day</h3>
          </div>
          <button type="button" className="icon-close-btn" onClick={requestClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="planner-form">
          <div className="field-group">
            <label htmlFor="cuisine-input">
              <Utensils size={14} /> What are you craving?
            </label>
            <input
              id="cuisine-input"
              type="text"
              className="text-input"
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              placeholder="e.g. Thai, Tacos, Ramen, Dumplings..."
              required
            />
            <div className="chip-row">
              {QUICK_CUISINES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`pick-chip ${cuisine.toLowerCase() === item.toLowerCase() ? 'active' : ''}`}
                  onClick={() => setCuisine(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="city-input">
              <MapPin size={14} /> Which city?
            </label>
            <input
              id="city-input"
              type="text"
              className="text-input"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. NYC, Chicago, LA, Austin..."
              required
            />
            <div className="chip-row">
              {QUICK_CITIES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`pick-chip ${city.toLowerCase() === item.toLowerCase() ? 'active' : ''}`}
                  onClick={() => setCity(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="field-row-2">
            <div className="field-group">
              <label htmlFor="stops-input">Number of stops (optional)</label>
              <input
                id="stops-input"
                type="number"
                min={3}
                max={8}
                className="text-input mono"
                value={stopCountInput}
                onChange={(e) => setStopCountInput(e.target.value)}
                placeholder="Default: 5"
              />
            </div>

            <div className="field-group">
              <label htmlFor="crew-input">
                <Users size={14} /> Crew (comma-separated)
              </label>
              <input
                id="crew-input"
                type="text"
                className="text-input"
                value={crewInput}
                onChange={(e) => setCrewInput(e.target.value)}
                placeholder="Aron, Josh, Maya"
              />
            </div>
          </div>

          <div className="planner-hint">
            Builds a walkable route with signature orders, transit hops, and custom weighted
            scoring criteria tailored to <strong>{cuisine || 'your food'}</strong>. Runs locally
            with zero API keys needed.
          </div>

          <div className="sheet-actions">
            <button type="button" className="btn ghost" onClick={requestClose}>
              Cancel
            </button>
            <button type="submit" className="btn" disabled={isPlanning}>
              <Sparkles size={16} />
              <span>{isPlanning ? 'Mapping your crawl...' : `Generate ${parsedCount || 5}-Stop Crawl`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
