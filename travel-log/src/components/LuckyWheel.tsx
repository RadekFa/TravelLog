import React, { useRef, useState } from "react";
import { useLanguage } from "../context/LanguageContext";

const SIZE = 280;
const R = SIZE / 2;
// barvy výsečí v paletě aplikace (navy a azurová se střídají)
const FILLS = ["#042940", "#2bc3ff", "#0b3b5c", "#7fdcff", "#042940", "#2bc3ff", "#0b3b5c", "#ffd166"];
const TEXT = ["#ffffff", "#042940", "#ffffff", "#042940", "#ffffff", "#042940", "#ffffff", "#042940"];

const point = (angleDeg: number, radius: number) => {
  const a = (angleDeg - 90) * (Math.PI / 180);
  return [R + radius * Math.cos(a), R + radius * Math.sin(a)];
};

interface Props {
  segments: number[];
  spinsLeft: number;
  // točení na serveru; vrací index výseče, na které kolo zastaví
  onSpin: () => Promise<number>;
  onFinished: (segment: number) => void;
}

// kolo štěstí: výseč losuje server, kolo se k ní dotočí s animací
const LuckyWheel: React.FC<Props> = ({ segments, spinsLeft, onSpin, onFinished }) => {
  const { t } = useLanguage();
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const rotationRef = useRef(0);
  const step = 360 / segments.length;

  const spin = async () => {
    setSpinning(true);
    try {
      const segment = await onSpin();
      // střed výseče má skončit nahoře pod ukazatelem; přidáme několik celých otáček
      const current = rotationRef.current;
      const target = 360 - segment * step;
      const delta = ((target - (current % 360)) + 360) % 360;
      const next = current + 360 * 5 + delta;
      rotationRef.current = next;
      setRotation(next);
      window.setTimeout(() => {
        setSpinning(false);
        onFinished(segment);
      }, 4300);
    } catch {
      setSpinning(false);
    }
  };

  return (
    <div className="lucky-wheel">
      <div className="lucky-wheel-stage">
        <span className="lucky-wheel-pointer" aria-hidden />
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} className="lucky-wheel-disc"
             style={{ transform: `rotate(${rotation}deg)` }} role="img" aria-label={t('rewards.wheel_title')}>
          {segments.map((value, i) => {
            const start = i * step - step / 2;
            const [x1, y1] = point(start, R - 4);
            const [x2, y2] = point(start + step, R - 4);
            const [tx, ty] = point(i * step, R * 0.66);
            return (
              <g key={i}>
                <path d={`M${R},${R} L${x1},${y1} A${R - 4},${R - 4} 0 0 1 ${x2},${y2} Z`} fill={FILLS[i % FILLS.length]} />
                <text x={tx} y={ty} fill={TEXT[i % TEXT.length]} textAnchor="middle" dominantBaseline="middle"
                      transform={`rotate(${i * step} ${tx} ${ty})`} className="lucky-wheel-label">
                  {value > 0 ? value : "✈"}
                </text>
              </g>
            );
          })}
          <circle cx={R} cy={R} r={R - 3} fill="none" stroke="#ffffff" strokeWidth="5" />
          <circle cx={R} cy={R} r={26} fill="#ffffff" />
          <circle cx={R} cy={R} r={18} fill="#2bc3ff" />
        </svg>
      </div>
      <button type="button" className="btn btn-primary btn-lg" onClick={spin} disabled={spinning || spinsLeft <= 0}>
        {spinning ? t('rewards.wheel_spinning') : spinsLeft > 0 ? t('rewards.wheel_spin') : t('rewards.wheel_tomorrow')}
      </button>
    </div>
  );
};

export default LuckyWheel;
