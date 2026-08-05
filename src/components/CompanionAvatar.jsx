/**
 * CompanionAvatar — the mascot rendered with mood + animation.
 *
 * Props:
 *   size        'sm'|'md'|'lg'|'hero'   — 36/56/72/96px
 *   mood        CompanionMood            — selects image variant + CSS transform
 *   animation   'idle'|'bounce'|'celebrate'|'wave'|'think'|'sleep'|'breathe'|'none'
 *   glow        bool                     — show mood-accent pulse ring
 *   interactive bool                     — hover/press feedback
 *   onClick     fn                       — optional click handler
 *   className   string                   — extra class names
 *   style       object                   — extra inline style
 */

import { useRef, useEffect } from 'react';
import {
  neutralImg,
  happyImg,
  contentImg,
  concernedImg,
  sleepyImg,
} from '../assets/companions';

// Map mood → imported image src
const MOOD_IMAGES = {
  happy:     happyImg,
  content:   contentImg,
  neutral:   neutralImg,
  concerned: concernedImg,
  worried:   concernedImg,  // worried uses same image as concerned; CSS shifts the tone
  sleepy:    sleepyImg,
};

// Size in pixels for the wrapper and image
const SIZE_MAP = {
  sm:   36,
  md:   56,
  lg:   72,
  hero: 96,
};

// CSS animation class per animation prop
const ANIM_CLASS = {
  idle:      'companion-anim-breathe',
  breathe:   'companion-anim-breathe',
  bounce:    'companion-anim-bounce',
  celebrate: 'companion-anim-celebrate',
  wave:      'companion-anim-wave',
  think:     'companion-anim-think',
  sleep:     'companion-anim-sleep',
  none:      '',
};

export function CompanionAvatar({
  size        = 'md',
  mood        = 'neutral',
  animation   = 'idle',
  glow        = false,
  interactive = false,
  onClick,
  className   = '',
  style       = {},
}) {
  const px      = SIZE_MAP[size]  ?? SIZE_MAP.md;
  const imgSrc  = MOOD_IMAGES[mood] ?? neutralImg;
  const animCls = ANIM_CLASS[animation] ?? '';

  const Tag = onClick || interactive ? 'button' : 'div';

  const btnProps = (onClick || interactive)
    ? {
        type:      'button',
        onClick:   onClick,
        'aria-label': 'Companion avatar',
      }
    : {};

  return (
    <Tag
      className={[
        'companion-avatar',
        `companion-avatar--${size}`,
        `companion-mood--${mood}`,
        glow ? 'companion-glow' : '',
        interactive ? 'companion-avatar--interactive' : '',
        className,
      ].filter(Boolean).join(' ')}
      style={{
        '--companion-size': `${px}px`,
        ...style,
      }}
      {...btnProps}
    >
      <img
        src={imgSrc}
        alt=""
        aria-hidden="true"
        className={['companion-img', animCls].filter(Boolean).join(' ')}
        draggable={false}
      />
    </Tag>
  );
}

export default CompanionAvatar;
