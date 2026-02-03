import React, { useState, useEffect } from 'react';

// Melt Design System Showcase
export default function MeltDesignShowcase() {
  const [activeTab, setActiveTab] = useState('colors');
  const [darkMode, setDarkMode] = useState(false);
  const [celebrationActive, setCelebrationActive] = useState(false);
  const [taskCompleted, setTaskCompleted] = useState(false);

  const theme = {
    light: {
      bg: '#FAFAF9',
      surface: '#FFFFFF',
      text: '#1C1917',
      textSecondary: '#78716C',
      border: '#E8E6E3',
    },
    dark: {
      bg: '#1A1A2E',
      surface: '#252542',
      text: '#F5F5F5',
      textSecondary: '#A0A0B0',
      border: '#3D3D5C',
    }
  };

  const colors = darkMode ? theme.dark : theme.light;

  const handleTaskComplete = () => {
    setTaskCompleted(true);
    setCelebrationActive(true);
    setTimeout(() => setCelebrationActive(false), 2000);
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: darkMode 
        ? 'linear-gradient(180deg, #1A1A2E 0%, #252542 100%)'
        : 'linear-gradient(180deg, #FFF5F5 0%, #F0FFFF 100%)',
      fontFamily: "'Nunito', -apple-system, sans-serif",
      color: colors.text,
      transition: 'all 0.3s ease',
    }}>
      {/* Header */}
      <header style={{
        padding: '20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: `1px solid ${colors.border}`,
        background: colors.surface,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '32px' }}>🫟</span>
          <div>
            <h1 style={{ 
              fontSize: '24px', 
              fontWeight: '700', 
              margin: 0,
              background: 'linear-gradient(135deg, #FF6B6B, #4ECDC4)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}>
              melt
            </h1>
            <p style={{ 
              fontSize: '12px', 
              color: colors.textSecondary,
              margin: 0,
            }}>
              mess → magic ✨
            </p>
          </div>
        </div>
        
        <button
          onClick={() => setDarkMode(!darkMode)}
          style={{
            background: colors.surface,
            border: `2px solid ${colors.border}`,
            borderRadius: '50px',
            padding: '8px 16px',
            cursor: 'pointer',
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            color: colors.text,
          }}
        >
          {darkMode ? '☀️ Light' : '🌙 Dark'}
        </button>
      </header>

      {/* Navigation Tabs */}
      <nav style={{
        display: 'flex',
        gap: '8px',
        padding: '16px 20px',
        overflowX: 'auto',
        borderBottom: `1px solid ${colors.border}`,
      }}>
        {['colors', 'typography', 'components', 'characters', 'demo'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '10px 20px',
              borderRadius: '50px',
              border: 'none',
              cursor: 'pointer',
              fontWeight: '600',
              fontSize: '14px',
              transition: 'all 0.2s ease',
              background: activeTab === tab 
                ? 'linear-gradient(135deg, #FF6B6B 0%, #FFA07A 25%, #FFE66D 50%, #4ECDC4 75%, #95E1D3 100%)'
                : colors.surface,
              color: activeTab === tab ? 'white' : colors.text,
              boxShadow: activeTab === tab 
                ? '0 4px 12px rgba(255, 107, 107, 0.3)' 
                : 'none',
            }}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </nav>

      {/* Content */}
      <main style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
        
        {/* Colors Section */}
        {activeTab === 'colors' && (
          <div style={{ animation: 'fadeIn 0.3s ease' }}>
            <h2 style={{ marginBottom: '20px' }}>🎨 Color Palette - "The Goop"</h2>
            
            {/* Primary Colors */}
            <div style={{ marginBottom: '32px' }}>
              <h3 style={{ color: colors.textSecondary, fontSize: '14px', marginBottom: '12px' }}>
                PRIMARY BRAND COLORS
              </h3>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                {[
                  { name: 'Coral', color: '#FF6B6B', desc: 'Primary' },
                  { name: 'Teal', color: '#4ECDC4', desc: 'Secondary' },
                  { name: 'Sunny', color: '#FFE66D', desc: 'Accent' },
                  { name: 'Sage', color: '#95E1D3', desc: 'Soft' },
                  { name: 'Peachy', color: '#F38181', desc: 'Warm' },
                ].map(c => (
                  <div key={c.name} style={{ 
                    textAlign: 'center',
                    transition: 'transform 0.2s ease',
                  }}>
                    <div style={{
                      width: '80px',
                      height: '80px',
                      borderRadius: '20px',
                      background: c.color,
                      boxShadow: `0 4px 12px ${c.color}40`,
                      marginBottom: '8px',
                    }} />
                    <div style={{ fontWeight: '600', fontSize: '14px' }}>{c.name}</div>
                    <div style={{ fontSize: '11px', color: colors.textSecondary }}>{c.color}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* The Melt Gradient */}
            <div style={{ marginBottom: '32px' }}>
              <h3 style={{ color: colors.textSecondary, fontSize: '14px', marginBottom: '12px' }}>
                THE SIGNATURE GRADIENT
              </h3>
              <div style={{
                height: '100px',
                borderRadius: '20px',
                background: 'linear-gradient(135deg, #FF6B6B 0%, #FFA07A 25%, #FFE66D 50%, #4ECDC4 75%, #95E1D3 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontWeight: '700',
                fontSize: '18px',
                textShadow: '0 2px 4px rgba(0,0,0,0.2)',
              }}>
                ✨ The Melt Gradient ✨
              </div>
            </div>

            {/* Entity Colors */}
            <div style={{ marginBottom: '32px' }}>
              <h3 style={{ color: colors.textSecondary, fontSize: '14px', marginBottom: '12px' }}>
                ENTITY COLORS
              </h3>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                {[
                  { name: 'Message', color: '#6C5CE7', emoji: '💬' },
                  { name: 'Task', color: '#00B894', emoji: '📋' },
                  { name: 'Decision', color: '#FDCB6E', emoji: '⚡' },
                  { name: 'Note', color: '#E17055', emoji: '📝' },
                  { name: 'File', color: '#74B9FF', emoji: '📁' },
                ].map(c => (
                  <div key={c.name} style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '12px 16px',
                    background: `${c.color}15`,
                    borderRadius: '12px',
                    border: `2px solid ${c.color}30`,
                  }}>
                    <span style={{ fontSize: '20px' }}>{c.emoji}</span>
                    <div>
                      <div style={{ fontWeight: '600', fontSize: '14px' }}>{c.name}</div>
                      <div style={{ fontSize: '11px', color: c.color }}>{c.color}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Priority Colors */}
            <div>
              <h3 style={{ color: colors.textSecondary, fontSize: '14px', marginBottom: '12px' }}>
                PRIORITY LEVELS
              </h3>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[
                  { name: 'Chill', color: '#81ECEC', emoji: '😌' },
                  { name: 'Soonish', color: '#74B9FF', emoji: '🙂' },
                  { name: 'Spicy', color: '#FFEAA7', emoji: '😬' },
                  { name: 'FIRE', color: '#FF7675', emoji: '🔥' },
                ].map(p => (
                  <div key={p.name} style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 14px',
                    background: `${p.color}30`,
                    borderRadius: '50px',
                    fontSize: '13px',
                    fontWeight: '600',
                  }}>
                    <span>{p.emoji}</span>
                    <span>{p.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Typography Section */}
        {activeTab === 'typography' && (
          <div style={{ animation: 'fadeIn 0.3s ease' }}>
            <h2 style={{ marginBottom: '20px' }}>✍️ Typography</h2>
            
            <div style={{ 
              background: colors.surface, 
              borderRadius: '20px', 
              padding: '24px',
              marginBottom: '24px',
            }}>
              <h3 style={{ color: colors.textSecondary, fontSize: '12px', marginBottom: '16px' }}>
                NUNITO - PRIMARY FONT
              </h3>
              
              {[
                { size: '36px', weight: '800', label: 'Display / H1', text: 'From goop to greatness' },
                { size: '24px', weight: '700', label: 'Page Title / H2', text: 'Creative chaos awaits' },
                { size: '17px', weight: '600', label: 'Section / H3', text: 'Tasks for today' },
                { size: '15px', weight: '400', label: 'Body', text: 'The quick brown fox jumps over the lazy dog. Ideas flow like honey.' },
                { size: '13px', weight: '400', label: 'Secondary', text: 'Updated 5 minutes ago • 3 comments' },
              ].map((t, i) => (
                <div key={i} style={{ marginBottom: '20px' }}>
                  <div style={{ 
                    fontSize: '11px', 
                    color: colors.textSecondary, 
                    marginBottom: '4px',
                  }}>
                    {t.label} ({t.size}, {t.weight})
                  </div>
                  <div style={{ 
                    fontSize: t.size, 
                    fontWeight: t.weight,
                  }}>
                    {t.text}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ 
              background: colors.surface, 
              borderRadius: '20px', 
              padding: '24px',
            }}>
              <h3 style={{ color: colors.textSecondary, fontSize: '12px', marginBottom: '16px' }}>
                FUN FONT - FOR PERSONALITY MOMENTS
              </h3>
              <div style={{ 
                fontSize: '32px', 
                fontWeight: '700',
                fontFamily: '"Baloo 2", cursive',
                textAlign: 'center',
                padding: '20px',
                background: 'linear-gradient(135deg, #FF6B6B, #4ECDC4)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}>
                You did it! 🎉
              </div>
            </div>
          </div>
        )}

        {/* Components Section */}
        {activeTab === 'components' && (
          <div style={{ animation: 'fadeIn 0.3s ease' }}>
            <h2 style={{ marginBottom: '20px' }}>🧱 Components</h2>
            
            {/* Buttons */}
            <div style={{ 
              background: colors.surface, 
              borderRadius: '20px', 
              padding: '24px',
              marginBottom: '24px',
            }}>
              <h3 style={{ color: colors.textSecondary, fontSize: '12px', marginBottom: '16px' }}>
                BUTTONS
              </h3>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                <button style={{
                  background: 'linear-gradient(135deg, #FF6B6B 0%, #FFA07A 25%, #FFE66D 50%, #4ECDC4 75%, #95E1D3 100%)',
                  backgroundSize: '200% 200%',
                  color: 'white',
                  border: 'none',
                  padding: '14px 28px',
                  borderRadius: '50px',
                  fontWeight: '600',
                  fontSize: '15px',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(255, 107, 107, 0.3)',
                  animation: 'gradientShift 3s ease infinite',
                }}>
                  Primary Action
                </button>
                
                <button style={{
                  background: colors.border,
                  color: colors.text,
                  border: 'none',
                  padding: '14px 28px',
                  borderRadius: '50px',
                  fontWeight: '600',
                  fontSize: '15px',
                  cursor: 'pointer',
                }}>
                  Secondary
                </button>
                
                <button style={{
                  background: 'transparent',
                  color: '#FF6B6B',
                  border: 'none',
                  padding: '14px 28px',
                  borderRadius: '50px',
                  fontWeight: '600',
                  fontSize: '15px',
                  cursor: 'pointer',
                }}>
                  Ghost
                </button>

                <button style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #FF6B6B, #4ECDC4)',
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(255, 107, 107, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '24px',
                }}>
                  +
                </button>
              </div>
            </div>

            {/* Input */}
            <div style={{ 
              background: colors.surface, 
              borderRadius: '20px', 
              padding: '24px',
              marginBottom: '24px',
            }}>
              <h3 style={{ color: colors.textSecondary, fontSize: '12px', marginBottom: '16px' }}>
                INPUT FIELDS
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <input 
                  placeholder="What's on your mind?"
                  style={{
                    background: darkMode ? '#2D2D4A' : '#F5F4F3',
                    border: '2px solid transparent',
                    borderRadius: '12px',
                    padding: '14px 16px',
                    fontSize: '15px',
                    outline: 'none',
                    color: colors.text,
                  }}
                />
                <div style={{ position: 'relative' }}>
                  <input 
                    placeholder="Type a message..."
                    style={{
                      width: '100%',
                      background: colors.surface,
                      border: `2px solid ${colors.border}`,
                      borderRadius: '24px',
                      padding: '12px 48px 12px 16px',
                      fontSize: '15px',
                      outline: 'none',
                      color: colors.text,
                      boxSizing: 'border-box',
                    }}
                  />
                  <span style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: '20px',
                  }}>
                    📤
                  </span>
                </div>
              </div>
            </div>

            {/* Cards */}
            <div style={{ 
              background: colors.surface, 
              borderRadius: '20px', 
              padding: '24px',
              marginBottom: '24px',
            }}>
              <h3 style={{ color: colors.textSecondary, fontSize: '12px', marginBottom: '16px' }}>
                CARDS
              </h3>
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                {/* Task Card */}
                <div style={{
                  flex: '1',
                  minWidth: '200px',
                  background: `linear-gradient(135deg, rgba(0, 184, 148, 0.05) 0%, ${colors.surface} 50%)`,
                  borderRadius: '16px',
                  padding: '16px',
                  border: `1px solid ${colors.border}`,
                }}>
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                    <span style={{
                      background: '#00B89420',
                      color: '#00B894',
                      padding: '4px 10px',
                      borderRadius: '20px',
                      fontSize: '11px',
                      fontWeight: '600',
                    }}>
                      📋 Task
                    </span>
                    <span style={{
                      background: '#FFEAA730',
                      padding: '4px 10px',
                      borderRadius: '20px',
                      fontSize: '11px',
                    }}>
                      😬 Spicy
                    </span>
                  </div>
                  <h4 style={{ margin: '0 0 8px 0', fontWeight: '600' }}>
                    Design the logo
                  </h4>
                  <p style={{ 
                    margin: 0, 
                    fontSize: '13px', 
                    color: colors.textSecondary,
                  }}>
                    Due tomorrow • Assigned to you
                  </p>
                </div>

                {/* Decision Card */}
                <div style={{
                  flex: '1',
                  minWidth: '200px',
                  background: `linear-gradient(135deg, rgba(253, 203, 110, 0.08) 0%, ${colors.surface} 50%)`,
                  borderRadius: '16px',
                  padding: '16px',
                  border: `1px solid ${colors.border}`,
                }}>
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                    <span style={{
                      background: '#FDCB6E20',
                      color: '#D68910',
                      padding: '4px 10px',
                      borderRadius: '20px',
                      fontSize: '11px',
                      fontWeight: '600',
                    }}>
                      ⚡ Decision
                    </span>
                  </div>
                  <h4 style={{ margin: '0 0 8px 0', fontWeight: '600' }}>
                    Go with blue theme
                  </h4>
                  <p style={{ 
                    margin: 0, 
                    fontSize: '13px', 
                    color: colors.textSecondary,
                  }}>
                    Made by Sarah • Design
                  </p>
                </div>
              </div>
            </div>

            {/* Badges */}
            <div style={{ 
              background: colors.surface, 
              borderRadius: '20px', 
              padding: '24px',
            }}>
              <h3 style={{ color: colors.textSecondary, fontSize: '12px', marginBottom: '16px' }}>
                STATUS BADGES
              </h3>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[
                  { label: '😴 Todo', bg: '#DFE6E9', color: '#636E72' },
                  { label: '🏃 Doing', bg: '#74B9FF30', color: '#0984E3' },
                  { label: '🧐 Review', bg: '#A29BFE30', color: '#6C5CE7' },
                  { label: '🥳 Done', bg: '#55EFC430', color: '#00B894' },
                ].map(b => (
                  <span key={b.label} style={{
                    background: b.bg,
                    color: b.color,
                    padding: '6px 14px',
                    borderRadius: '20px',
                    fontSize: '13px',
                    fontWeight: '600',
                  }}>
                    {b.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Characters Section */}
        {activeTab === 'characters' && (
          <div style={{ animation: 'fadeIn 0.3s ease' }}>
            <h2 style={{ marginBottom: '20px' }}>🫠 The Melt Crew</h2>
            
            <div style={{ 
              background: colors.surface, 
              borderRadius: '20px', 
              padding: '24px',
              marginBottom: '24px',
              textAlign: 'center',
            }}>
              <h3 style={{ color: colors.textSecondary, fontSize: '12px', marginBottom: '16px' }}>
                MAIN MASCOT - MELTY
              </h3>
              <div style={{ 
                fontSize: '80px',
                marginBottom: '16px',
                animation: 'float 3s ease-in-out infinite',
              }}>
                🫟
              </div>
              <p style={{ color: colors.textSecondary, maxWidth: '300px', margin: '0 auto' }}>
                The melting face represents ideas flowing together. 
                Boundaries dissolve, creativity happens.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '16px', marginBottom: '24px' }}>
              {[
                { emoji: '🟡', name: 'Yolk', desc: 'Ideas & tasks', vibe: 'Bouncy, energetic' },
                { emoji: '🟢', name: 'Sage', desc: 'Decisions', vibe: 'Calm, wise' },
                { emoji: '🔵', name: 'Splash', desc: 'Messages', vibe: 'Fluid, chatty' },
                { emoji: '🟠', name: 'Ember', desc: 'Urgency', vibe: 'Slightly anxious' },
              ].map(c => (
                <div key={c.name} style={{
                  background: colors.surface,
                  borderRadius: '16px',
                  padding: '20px',
                  textAlign: 'center',
                }}>
                  <div style={{ fontSize: '40px', marginBottom: '8px' }}>{c.emoji}</div>
                  <div style={{ fontWeight: '600', marginBottom: '4px' }}>{c.name}</div>
                  <div style={{ fontSize: '12px', color: colors.textSecondary }}>{c.desc}</div>
                  <div style={{ fontSize: '11px', color: colors.textSecondary, fontStyle: 'italic', marginTop: '4px' }}>{c.vibe}</div>
                </div>
              ))}
            </div>

            {/* Empty States */}
            <div style={{ 
              background: colors.surface, 
              borderRadius: '20px', 
              padding: '24px',
            }}>
              <h3 style={{ color: colors.textSecondary, fontSize: '12px', marginBottom: '16px' }}>
                CHARACTER STATES
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                <div style={{ textAlign: 'center', padding: '20px' }}>
                  <div style={{ fontSize: '40px', marginBottom: '8px' }}>😴</div>
                  <div style={{ fontWeight: '600', fontSize: '14px' }}>No tasks yet!</div>
                  <div style={{ fontSize: '12px', color: colors.textSecondary }}>What's on your mind?</div>
                </div>
                <div style={{ textAlign: 'center', padding: '20px' }}>
                  <div style={{ fontSize: '40px', marginBottom: '8px' }}>👀</div>
                  <div style={{ fontWeight: '600', fontSize: '14px' }}>It's quiet here...</div>
                  <div style={{ fontSize: '12px', color: colors.textSecondary }}>Too quiet</div>
                </div>
                <div style={{ textAlign: 'center', padding: '20px' }}>
                  <div style={{ fontSize: '40px', marginBottom: '8px' }}>🫠💦</div>
                  <div style={{ fontWeight: '600', fontSize: '14px' }}>Oops, something melted</div>
                  <div style={{ fontSize: '12px', color: colors.textSecondary }}>Let's try that again?</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Demo Section */}
        {activeTab === 'demo' && (
          <div style={{ animation: 'fadeIn 0.3s ease' }}>
            <h2 style={{ marginBottom: '20px' }}>📱 Interactive Demo</h2>
            
            {/* Mobile Frame */}
            <div style={{
              maxWidth: '375px',
              margin: '0 auto',
              background: colors.bg,
              borderRadius: '40px',
              border: `8px solid ${darkMode ? '#333' : '#1C1917'}`,
              overflow: 'hidden',
              boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
            }}>
              {/* Status Bar */}
              <div style={{
                padding: '8px 20px',
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '12px',
                fontWeight: '600',
              }}>
                <span>9:41</span>
                <span>📶 🔋</span>
              </div>

              {/* Header */}
              <div style={{
                padding: '12px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: `1px solid ${colors.border}`,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '20px' }}>🎨</span>
                  <span style={{ fontWeight: '600' }}>Album Art</span>
                  <span>▼</span>
                </div>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <span>🔔</span>
                  <span>⚙️</span>
                </div>
              </div>

              {/* Content */}
              <div style={{ height: '480px', overflowY: 'auto', padding: '16px' }}>
                {/* Task Cards */}
                <div style={{ marginBottom: '12px' }}>
                  <div style={{
                    background: taskCompleted 
                      ? `linear-gradient(135deg, rgba(85, 239, 196, 0.1) 0%, ${colors.surface} 50%)`
                      : `linear-gradient(135deg, rgba(0, 184, 148, 0.05) 0%, ${colors.surface} 50%)`,
                    borderRadius: '16px',
                    padding: '14px',
                    border: `1px solid ${colors.border}`,
                    transition: 'all 0.3s ease',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                      <div>
                        <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
                          <span style={{
                            background: taskCompleted ? '#55EFC430' : '#00B89420',
                            color: taskCompleted ? '#00B894' : '#00B894',
                            padding: '3px 8px',
                            borderRadius: '20px',
                            fontSize: '10px',
                            fontWeight: '600',
                          }}>
                            {taskCompleted ? '🥳 Done' : '🏃 Doing'}
                          </span>
                        </div>
                        <h4 style={{ 
                          margin: '0 0 4px 0', 
                          fontWeight: '600', 
                          fontSize: '14px',
                          textDecoration: taskCompleted ? 'line-through' : 'none',
                          opacity: taskCompleted ? 0.6 : 1,
                        }}>
                          Design the logo
                        </h4>
                        <p style={{ margin: 0, fontSize: '11px', color: colors.textSecondary }}>
                          Due tomorrow
                        </p>
                      </div>
                      <button 
                        onClick={handleTaskComplete}
                        disabled={taskCompleted}
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '50%',
                          border: taskCompleted 
                            ? 'none' 
                            : `2px solid ${colors.border}`,
                          background: taskCompleted 
                            ? 'linear-gradient(135deg, #00B894, #55EFC4)' 
                            : 'transparent',
                          cursor: taskCompleted ? 'default' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'white',
                          fontSize: '14px',
                        }}
                      >
                        {taskCompleted && '✓'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Message */}
                <div style={{ 
                  marginBottom: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <div style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #FF6B6B, #FFA07A)',
                    }} />
                    <div>
                      <div style={{ fontSize: '11px', color: colors.textSecondary, marginBottom: '2px' }}>
                        Sarah • 2m ago
                      </div>
                      <div style={{
                        background: darkMode ? '#2D2D4A' : '#F5F4F3',
                        borderRadius: '16px',
                        borderTopLeftRadius: '4px',
                        padding: '10px 14px',
                        fontSize: '14px',
                        maxWidth: '260px',
                      }}>
                        Let's finalize the color palette by Friday! 🎨
                      </div>
                      <div style={{ display: 'flex', gap: '4px', marginTop: '4px' }}>
                        <span style={{
                          background: colors.surface,
                          border: `1px solid ${colors.border}`,
                          borderRadius: '10px',
                          padding: '2px 6px',
                          fontSize: '12px',
                        }}>
                          👍 2
                        </span>
                        <span style={{
                          background: 'rgba(255, 107, 107, 0.1)',
                          border: '1px solid rgba(255, 107, 107, 0.3)',
                          borderRadius: '10px',
                          padding: '2px 6px',
                          fontSize: '12px',
                        }}>
                          🎉 1
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Elevation Indicator */}
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  background: `linear-gradient(90deg, rgba(108, 92, 231, 0.1) 0%, rgba(0, 184, 148, 0.1) 100%)`,
                  borderRadius: '20px',
                  fontSize: '12px',
                  marginBottom: '12px',
                }}>
                  <span style={{ color: '#6C5CE7' }}>💬</span>
                  <span style={{ color: colors.textSecondary }}>→</span>
                  <span style={{ color: '#00B894' }}>📋 Created task</span>
                </div>

                {/* Empty State Prompt */}
                <div style={{
                  textAlign: 'center',
                  padding: '30px 20px',
                  marginTop: '20px',
                }}>
                  <div style={{ fontSize: '48px', marginBottom: '12px' }}>🫟</div>
                  <div style={{ fontWeight: '600', marginBottom: '4px' }}>
                    From mess to magic
                  </div>
                  <div style={{ fontSize: '13px', color: colors.textSecondary }}>
                    Tap the + to add more goop
                  </div>
                </div>
              </div>

              {/* Bottom Nav */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-around',
                padding: '12px 20px 24px',
                borderTop: `1px solid ${colors.border}`,
                background: colors.surface,
              }}>
                {[
                  { icon: '💬', label: 'Chat', active: false },
                  { icon: '📋', label: 'Tasks', active: true },
                  { icon: '⚡', label: 'Decisions', active: false },
                  { icon: '📁', label: 'Files', active: false },
                ].map(n => (
                  <div key={n.label} style={{ 
                    textAlign: 'center',
                    opacity: n.active ? 1 : 0.5,
                  }}>
                    <div style={{ fontSize: '20px' }}>{n.icon}</div>
                    <div style={{ fontSize: '10px', marginTop: '2px' }}>{n.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Reset Button */}
            <div style={{ textAlign: 'center', marginTop: '20px' }}>
              <button 
                onClick={() => setTaskCompleted(false)}
                style={{
                  background: colors.surface,
                  border: `2px solid ${colors.border}`,
                  borderRadius: '50px',
                  padding: '10px 20px',
                  cursor: 'pointer',
                  color: colors.text,
                  fontSize: '14px',
                }}
              >
                🔄 Reset Demo
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Celebration Overlay */}
      {celebrationActive && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(0,0,0,0.5)',
          zIndex: 1000,
          animation: 'fadeIn 0.2s ease',
        }}>
          <div style={{
            background: colors.surface,
            borderRadius: '24px',
            padding: '40px',
            textAlign: 'center',
            animation: 'popIn 0.3s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
          }}>
            <div style={{ fontSize: '64px', marginBottom: '16px' }}>🎉🫠🎉</div>
            <h2 style={{ margin: '0 0 8px 0' }}>You did it!</h2>
            <p style={{ margin: 0, color: colors.textSecondary }}>+1 chaos point earned</p>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes popIn {
          from { 
            opacity: 0;
            transform: scale(0.8);
          }
          to { 
            opacity: 1;
            transform: scale(1);
          }
        }
        
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        
        @keyframes gradientShift {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
        
        * {
          box-sizing: border-box;
        }
        
        input::placeholder {
          color: ${colors.textSecondary};
        }
      `}</style>
    </div>
  );
}
