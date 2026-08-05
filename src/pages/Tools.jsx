import { Link } from 'react-router-dom';
import { Timer, Wind, CircleDot, ArrowRight, Sparkles, HeartPulse, Brain, Zap, Headphones } from 'lucide-react';
import { useCompanion } from '../context/CompanionContext';
import { CompanionMessage } from '../components/CompanionMessage';
import { getPageContext } from '../utils/companionDialogue';

export function Tools() {
  const companion = useCompanion();
  const tools = [
    {
      id: 'pomodoro',
      title: 'Pomodoro Focus Timer',
      subtitle: '25-minute deep focus sprints',
      description: 'Structure your daily tasks into focused 25-minute work intervals with 5-minute breaks. Directly links to your Daily Goals to track focus progress.',
      icon: <Timer size={32} color="#f59e0b" />,
      badge: 'Focus & Productivity',
      badgeColor: '#fef3c7',
      badgeText: '#92400e',
      link: '/tools/pomodoro',
      cta: 'Open Focus Timer'
    },
    {
      id: 'soundscapes',
      title: 'Ambient Soundscapes & Beats',
      subtitle: 'Procedural focus acoustics & neural tones',
      description: 'Synthesize custom study acoustics (rain, ocean waves, forest wind) combined with Alpha/Theta binaural beats for peak concentration.',
      icon: <Headphones size={32} color="#ec4899" />,
      badge: 'Acoustics & Neural Focus',
      badgeColor: 'rgba(236, 72, 153, 0.15)',
      badgeText: '#f472b6',
      link: '/tools/soundscapes',
      cta: 'Open Sound Engine'
    },
    {
      id: 'meditation',
      title: 'Guided Meditation',
      subtitle: 'Calm your mind and build mindfulness',
      description: 'Relaxing audio sessions, body scans, and mindfulness exercises designed to reduce anxiety and center your thoughts.',
      icon: <Wind size={32} color="#3b82f6" />,
      badge: 'Mindfulness',
      badgeColor: '#dbeafe',
      badgeText: '#1e40af',
      link: '/tools/meditation',
      cta: 'Open Meditation Studio'
    },
    {
      id: 'breathing',
      title: 'Breathing Exercises',
      subtitle: 'Nervous system regulation & stress relief',
      description: 'Interactive breathing guides including 4-7-8 relaxing breath, Box breathing for calm focus, and gentle belly breathing.',
      icon: <CircleDot size={32} color="#10b981" />,
      badge: 'Calm & Regulation',
      badgeColor: '#d1fae5',
      badgeText: '#065f46',
      link: '/tools/breathing',
      cta: 'Start Breathing Exercise'
    }
  ];

  return (
    <div className="fade-in-up page-shell">
      {/* Page Header */}
      <div className="page-header-row">
        <div className="page-header-block">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <Sparkles size={20} color="var(--primary-500)" />
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary-500)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              eBondhu Toolkit
            </span>
          </div>
          <h1 className="page-title">Wellness & Focus Tools</h1>
          <p className="page-subtitle">
            Practical instruments designed to regulate your nervous system, relieve stress, and cultivate deep academic focus.
          </p>
        </div>
      </div>

      {/* Companion Message */}
      <div style={{ marginBottom: '1.25rem' }}>
        <CompanionMessage
          text={getPageContext(
            companion.name,
            'tools',
            companion.mood,
            {
              hasRecommendation: !!companion.recommendation,
              recommendation: companion.recommendation?.copy,
            }
          )}
          type="tip"
          autoDismiss={0}
        />
      </div>
      <div 
        style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', 
          gap: '1.5rem', 
          marginTop: '1rem' 
        }}
      >
        {tools.map(tool => (
          <div 
            key={tool.id}
            className="glass-card" 
            style={{ 
              padding: '2rem', 
              display: 'flex', 
              flexDirection: 'column', 
              justifyContent: 'space-between',
              position: 'relative',
              overflow: 'hidden',
              transition: 'transform 0.25s ease, box-shadow 0.25s ease'
            }}
          >
            <div>
              {/* Badge & Icon Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
                <div 
                  style={{ 
                    padding: '0.75rem', 
                    borderRadius: 'var(--radius-lg)', 
                    background: 'var(--bg-surface)', 
                    border: '1px solid var(--glass-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {tool.icon}
                </div>
                <span 
                  style={{ 
                    background: tool.badgeColor, 
                    color: tool.badgeText, 
                    padding: '0.3rem 0.75rem', 
                    borderRadius: 'var(--radius-full)', 
                    fontSize: '0.75rem', 
                    fontWeight: 700 
                  }}
                >
                  {tool.badge}
                </span>
              </div>

              {/* Title & Subtitle */}
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                {tool.title}
              </h2>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary-600)', marginBottom: '1rem' }}>
                {tool.subtitle}
              </p>

              {/* Description */}
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '2rem' }}>
                {tool.description}
              </p>
            </div>

            {/* CTA Link */}
            <Link 
              to={tool.link} 
              className="btn btn-primary" 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'space-between', 
                width: '100%', 
                textDecoration: 'none' 
              }}
            >
              <span>{tool.cta}</span>
              <ArrowRight size={18} />
            </Link>
          </div>
        ))}
      </div>

      {/* Informational bottom footer card */}
      <div 
        className="glass-card" 
        style={{ 
          marginTop: '2rem', 
          padding: '1.5rem 2rem', 
          background: 'linear-gradient(135deg, rgba(13, 148, 136, 0.04) 0%, rgba(255, 255, 255, 0.04) 100%)',
          display: 'flex',
          alignItems: 'center',
          gap: '1.5rem',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <HeartPulse size={28} style={{ color: 'var(--primary-500)', flexShrink: 0 }} />
          <div>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
              Integrated Wellbeing & Focus
            </h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>
              Your sessions in each tool are logged in your telemetry profile and contribute to your daily check-in streaks and insights.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
export default Tools;
