import React from 'react';
import { ACTIVITY_MODES, type ActivityMode } from '../golf/types';

const modes: ActivityMode[] = ['none', 'constant_random', 'totally_random', 'preset'];
const labels: Record<ActivityMode, string> = {
  none: 'None',
  constant_random: 'One rule',
  totally_random: 'Per bar',
  preset: 'Custom',
};

interface RuleStylePickerProps {
  value: ActivityMode;
  onChange: (mode: ActivityMode) => void;
}

export const RuleStylePicker: React.FC<RuleStylePickerProps> = ({ value, onChange }) => {
  const activeIndex = modes.indexOf(value);

  return (
    <div className="setup-group rule-style-picker">
      <label>Rule style</label>
      <div className="rule-style-segmented" role="group" aria-label="Rule style" data-active-index={activeIndex}>
        <span className="rule-style-thumb" aria-hidden="true" />
        {modes.map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={value === mode}
            className={value === mode ? 'is-active' : ''}
            onClick={() => onChange(mode)}
          >
            {labels[mode]}
          </button>
        ))}
      </div>
      <p className="rule-style-description" key={value}>{ACTIVITY_MODES[value].description}</p>
    </div>
  );
};
