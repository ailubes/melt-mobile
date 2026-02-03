# 🫟 Melt - Mobile App Design System

## Brand Philosophy

**"From Creative Mess to Magic"**

Melt is where ideas slosh around, bump into each other, and somehow become real things. It's the digital equivalent of a studio covered in sticky notes, half-finished prototypes, and that one whiteboard everyone's afraid to erase.

We celebrate the beautiful chaos of creation. The app should feel like a warm, slightly chaotic hug from a creative friend who has paint on their shirt.

---

## 1. Brand Identity

### Name Options
- **Melt** 🫟 - Ideas melt together, boundaries dissolve, creativity flows
- **Blob** - Formless becomes form
- **Goop** - Things stick together
- **Puddle** - Where ideas pool

### Logo Concept
The 🫟 melting face captures our essence:
- Playful imperfection
- Things in transition
- Warm, approachable
- Slightly chaotic but loveable

```
Logo variations:

Primary:        Wordmark:           App Icon:
   🫟            melt 🫟              ┌─────────┐
                                     │  🫟     │
Animated:       With tagline:        │    ~~~  │
  🫟 → 😊        melt                 └─────────┘
(melts then     "mess → magic"       (gradient bg)
 reforms)
```

### Brand Voice
- Encouraging, never judgmental
- Uses humor but not sarcasm
- Celebrates small wins
- Treats "messiness" as a feature, not a bug
- Speaks like a creative friend, not a productivity app

**Example copy:**
- ❌ "Create a new task"
- ✅ "Throw something at the wall"

- ❌ "No messages in this channel"  
- ✅ "It's quiet here... too quiet 👀"

- ❌ "Task completed"
- ✅ "You actually did the thing! 🎉"

---

## 2. Color System

### Philosophy
Colors should feel like a paint palette that's been well-used. Warm, organic, slightly imperfect gradients. Nothing too corporate or sterile.

### Primary Palette - "The Goop"

```scss
// Core brand colors - warm, melty gradients
$melt-primary: #FF6B6B;      // Warm coral red
$melt-secondary: #4ECDC4;    // Teal/mint
$melt-accent: #FFE66D;       // Sunny yellow
$melt-purple: #95E1D3;       // Soft sage
$melt-orange: #F38181;       // Peachy coral

// The signature gradient - "The Melt"
$gradient-melt: linear-gradient(
  135deg,
  #FF6B6B 0%,
  #FFA07A 25%,
  #FFE66D 50%,
  #4ECDC4 75%,
  #95E1D3 100%
);

// Softer version for backgrounds
$gradient-soft: linear-gradient(
  180deg,
  #FFF5F5 0%,
  #F0FFFF 100%
);
```

### Extended Palette

```scss
// Entity colors (each type has personality)
$color-message: #6C5CE7;     // Dreamy purple
$color-task: #00B894;        // Action green  
$color-decision: #FDCB6E;    // Lightning yellow
$color-note: #E17055;        // Warm terracotta
$color-file: #74B9FF;        // Sky blue

// Status colors
$status-todo: #DFE6E9;       // Soft gray
$status-doing: #74B9FF;      // Active blue
$status-review: #A29BFE;     // Purple haze
$status-done: #55EFC4;       // Fresh mint

// Priority colors (with fun names)
$priority-chill: #81ECEC;    // "Whenever"
$priority-normal: #74B9FF;   // "Soonish"
$priority-spicy: #FFEAA7;    // "Pretty please"
$priority-fire: #FF7675;     // "OH NO" 🔥

// Neutrals - warm, not cold
$gray-50: #FAFAF9;
$gray-100: #F5F4F3;
$gray-200: #E8E6E3;
$gray-300: #D4D1CC;
$gray-400: #A8A29E;
$gray-500: #78716C;
$gray-600: #57534E;
$gray-700: #44403C;
$gray-800: #292524;
$gray-900: #1C1917;
```

### Dark Mode - "Night Goop"

```scss
// Dark mode should feel cozy, not stark
$dark-bg: #1A1A2E;           // Deep navy, not pure black
$dark-surface: #252542;      // Slightly lighter
$dark-elevated: #2D2D4A;     // Cards, modals
$dark-border: #3D3D5C;       // Subtle borders

// Colors stay vibrant but slightly muted
$dark-primary: #FF8585;
$dark-secondary: #5DDED4;
$dark-accent: #FFE983;
```

### Color Usage Guidelines

```
┌─────────────────────────────────────────────────────┐
│  HEADER BAR                                         │
│  Gradient or solid primary                          │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌──────────────┐  ┌──────────────┐               │
│  │ MESSAGE      │  │ TASK         │               │
│  │ Purple tint  │  │ Green tint   │               │
│  │ #6C5CE7/10%  │  │ #00B894/10%  │               │
│  └──────────────┘  └──────────────┘               │
│                                                     │
│  Cards have subtle tinted backgrounds               │
│  based on content type                              │
│                                                     │
├─────────────────────────────────────────────────────┤
│  BOTTOM NAV                                         │
│  Frosted glass / blur effect                        │
└─────────────────────────────────────────────────────┘
```

---

## 3. Typography

### Font Stack

**Primary: "Nunito"** - Rounded, friendly, readable
- Soft terminals feel approachable
- Good weight range
- Excellent mobile readability

**Display/Fun: "Baloo 2"** - Playful headlines
- Bouncy, cartoon-like
- Used sparingly for personality
- Great for empty states, celebrations

**Mono: "JetBrains Mono"** - Code, technical
- When showing file names, code snippets
- Slightly rounded for consistency

```scss
// Font definitions
$font-primary: 'Nunito', -apple-system, sans-serif;
$font-display: 'Baloo 2', cursive;
$font-mono: 'JetBrains Mono', monospace;

// Type scale (mobile-optimized)
$text-xs: 11px;    // Labels, timestamps
$text-sm: 13px;    // Secondary text
$text-base: 15px;  // Body text
$text-lg: 17px;    // Emphasized body
$text-xl: 20px;    // Section headers
$text-2xl: 24px;   // Page titles
$text-3xl: 30px;   // Hero text
$text-4xl: 36px;   // Big moments

// Line heights
$leading-tight: 1.2;
$leading-normal: 1.5;
$leading-relaxed: 1.7;

// Font weights
$font-normal: 400;
$font-medium: 500;
$font-semibold: 600;
$font-bold: 700;
$font-extrabold: 800;
```

### Type Styles

```scss
// Heading styles
.h1-display {
  font-family: $font-display;
  font-size: $text-3xl;
  font-weight: $font-bold;
  line-height: $leading-tight;
  letter-spacing: -0.02em;
}

.h2-page-title {
  font-family: $font-primary;
  font-size: $text-2xl;
  font-weight: $font-bold;
  line-height: $leading-tight;
}

.h3-section {
  font-family: $font-primary;
  font-size: $text-lg;
  font-weight: $font-semibold;
}

// Body styles
.body-default {
  font-family: $font-primary;
  font-size: $text-base;
  font-weight: $font-normal;
  line-height: $leading-normal;
}

.body-secondary {
  font-family: $font-primary;
  font-size: $text-sm;
  color: $gray-500;
}

// Fun/personality text
.text-fun {
  font-family: $font-display;
  // Used for celebrations, empty states, onboarding
}
```

---

## 4. Characters & Mascots

### The Melt Crew

A family of blob-like characters that appear throughout the app. They're simple, expressive, and slightly goofy.

```
Main Characters:

🫠 Melty (Main mascot)
   - The melting face itself
   - Appears in loading states, celebrations
   - Can transform/animate

🟡 Yolk
   - A sunny yellow blob
   - Represents ideas, tasks
   - Bouncy, energetic

🟢 Sage  
   - A calm green blob
   - Represents decisions, wisdom
   - Floaty, zen

🔵 Splash
   - A blue blob
   - Represents messages, communication
   - Wavy, fluid

🟠 Ember
   - An orange/red blob  
   - Represents urgency, deadlines
   - Slightly anxious but loveable
```

### Character Usage

```
┌─────────────────────────────────────────┐
│ EMPTY STATE                             │
│                                         │
│         🫠                              │
│    ~~~~~~~~~~~                          │
│                                         │
│   "No tasks yet!"                       │
│   "What's on your mind?"                │
│                                         │
│   [ + Add something ]                   │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│ LOADING STATE                           │
│                                         │
│      🫠  →  😊  →  🫠                   │
│    (melting animation loop)             │
│                                         │
│   "Gathering the goop..."               │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│ CELEBRATION (Task completed)            │
│                                         │
│    🎉 🫠 🎉                              │
│   ✨ ~~~~~ ✨                           │
│                                         │
│   "You did it!"                         │
│   "+5 chaos points"                     │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│ ERROR STATE                             │
│                                         │
│         🫠💦                            │
│    (sweating)                           │
│                                         │
│   "Oops, something melted"              │
│   "Let's try that again?"               │
│                                         │
│   [ Retry ]                             │
└─────────────────────────────────────────┘
```

### Mini Character Reactions

Small character faces that appear in UI elements:

```
Typing indicator:   🫠 ● ● ●

Reaction picker:    😊 😍 🎉 👀 🔥 🫠

Unread badge:       (3) 👀

Priority levels:    
  Low:      😌 chill
  Medium:   🙂 normal  
  High:     😬 spicy
  Urgent:   🔥😱 FIRE

Task status:
  Todo:     😴
  Doing:    🏃
  Review:   🧐
  Done:     🥳
```

---

## 5. Layout & Spacing

### Mobile Layout System

```scss
// Base unit (4px grid)
$space-unit: 4px;

$space-1: 4px;    // Tight
$space-2: 8px;    // Compact
$space-3: 12px;   // Default small
$space-4: 16px;   // Default medium
$space-5: 20px;   // Comfortable
$space-6: 24px;   // Roomy
$space-8: 32px;   // Section gaps
$space-10: 40px;  // Large gaps
$space-12: 48px;  // Hero spacing

// Safe areas
$safe-top: env(safe-area-inset-top);
$safe-bottom: env(safe-area-inset-bottom);

// Standard margins
$margin-screen: 16px;  // Edge padding
```

### Screen Structure

```
┌─────────────────────────────────────────┐
│░░░░░░░░░░░ STATUS BAR ░░░░░░░░░░░░░░░░│ <- System
├─────────────────────────────────────────┤
│                                         │
│  ← Back    Page Title         ⚙️ 🔔    │ <- 56px header
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  [Tab 1] [Tab 2] [Tab 3]               │ <- Optional tabs
│  ═══════                                │    48px
├─────────────────────────────────────────┤
│                                         │
│                                         │
│                                         │
│           SCROLLABLE                    │
│            CONTENT                      │
│                                         │
│                                         │
│                                         │
│                                         │
├─────────────────────────────────────────┤
│ 💬        📋        ⚡        📁       │ <- Bottom nav
│ Chat     Tasks   Decisions   Files     │    64px + safe
└─────────────────────────────────────────┘
```

### Card Layout

```scss
// Card base
.card {
  background: white;
  border-radius: 16px;
  padding: $space-4;
  
  // Subtle shadow with color
  box-shadow: 
    0 2px 8px rgba($melt-primary, 0.08),
    0 1px 2px rgba(0, 0, 0, 0.04);
  
  // Slight border for definition
  border: 1px solid rgba(0, 0, 0, 0.04);
}

// Card with type tint
.card--message {
  background: linear-gradient(
    135deg,
    rgba($color-message, 0.05) 0%,
    white 50%
  );
}

.card--task {
  background: linear-gradient(
    135deg,
    rgba($color-task, 0.05) 0%,
    white 50%
  );
}
```

---

## 6. Components

### Buttons

```scss
// Primary button - The main action
.btn-primary {
  background: $gradient-melt;
  background-size: 200% 200%;
  color: white;
  font-weight: $font-semibold;
  padding: 14px 24px;
  border-radius: 50px; // Pill shape
  font-size: $text-base;
  
  // Subtle animation on idle
  animation: gradient-shift 3s ease infinite;
  
  // Press state
  &:active {
    transform: scale(0.96);
  }
  
  // Disabled
  &:disabled {
    opacity: 0.5;
    animation: none;
  }
}

@keyframes gradient-shift {
  0%, 100% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
}

// Secondary button
.btn-secondary {
  background: $gray-100;
  color: $gray-700;
  padding: 14px 24px;
  border-radius: 50px;
  
  &:active {
    background: $gray-200;
  }
}

// Ghost button
.btn-ghost {
  background: transparent;
  color: $melt-primary;
  padding: 14px 24px;
  
  &:active {
    background: rgba($melt-primary, 0.1);
  }
}

// Icon button (FAB style)
.btn-fab {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: $gradient-melt;
  
  // Floating shadow
  box-shadow: 
    0 4px 12px rgba($melt-primary, 0.3),
    0 2px 4px rgba(0, 0, 0, 0.1);
}
```

### Input Fields

```scss
.input {
  background: $gray-50;
  border: 2px solid transparent;
  border-radius: 12px;
  padding: 14px 16px;
  font-size: $text-base;
  transition: all 0.2s ease;
  
  &::placeholder {
    color: $gray-400;
  }
  
  &:focus {
    background: white;
    border-color: $melt-primary;
    box-shadow: 0 0 0 4px rgba($melt-primary, 0.1);
  }
  
  // Error state
  &.error {
    border-color: $priority-fire;
    background: rgba($priority-fire, 0.05);
  }
}

// Message input (special)
.input-message {
  background: white;
  border: 2px solid $gray-200;
  border-radius: 24px;
  padding: 12px 16px;
  padding-right: 48px; // Room for send button
  
  &:focus {
    border-color: $melt-secondary;
  }
}
```

### Tags & Badges

```scss
// Status badge
.badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 20px;
  font-size: $text-xs;
  font-weight: $font-semibold;
  
  &--todo {
    background: $status-todo;
    color: $gray-600;
  }
  
  &--doing {
    background: rgba($status-doing, 0.2);
    color: darken($status-doing, 20%);
  }
  
  &--done {
    background: rgba($status-done, 0.2);
    color: darken($status-done, 30%);
  }
}

// Priority tag with emoji
.priority-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 8px;
  font-size: $text-xs;
  
  &--fire {
    background: rgba($priority-fire, 0.15);
    color: $priority-fire;
    
    // Subtle pulse animation
    animation: pulse-fire 2s ease infinite;
  }
}

@keyframes pulse-fire {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.05); }
}
```

### Message Bubble

```scss
.message {
  max-width: 85%;
  
  &__bubble {
    background: $gray-100;
    border-radius: 20px;
    border-bottom-left-radius: 4px; // Chat tail
    padding: 12px 16px;
    
    // Own message
    &--own {
      background: $melt-primary;
      color: white;
      border-bottom-left-radius: 20px;
      border-bottom-right-radius: 4px;
    }
  }
  
  &__reactions {
    display: flex;
    gap: 4px;
    margin-top: 4px;
    
    .reaction {
      background: white;
      border: 1px solid $gray-200;
      border-radius: 12px;
      padding: 2px 8px;
      font-size: 14px;
      
      // Own reaction highlighted
      &--active {
        background: rgba($melt-primary, 0.1);
        border-color: $melt-primary;
      }
    }
  }
}
```

### Elevation Pill (Chat → Task)

```scss
.elevate-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: linear-gradient(
    90deg,
    rgba($color-message, 0.1) 0%,
    rgba($color-task, 0.1) 100%
  );
  border-radius: 20px;
  font-size: $text-sm;
  
  .arrow {
    color: $gray-400;
  }
  
  .icon-task {
    color: $color-task;
  }
}
```

---

## 7. Micro-interactions & Animation

### Animation Principles

1. **Bouncy, not robotic** - Use spring physics
2. **Quick but not jarring** - 200-400ms for most things
3. **Purposeful** - Animation should convey meaning
4. **Playful** - Small delights throughout

### Core Animations

```scss
// Timing functions
$ease-bounce: cubic-bezier(0.68, -0.55, 0.265, 1.55);
$ease-smooth: cubic-bezier(0.4, 0, 0.2, 1);
$ease-spring: cubic-bezier(0.175, 0.885, 0.32, 1.275);

// Standard durations
$duration-fast: 150ms;
$duration-normal: 250ms;
$duration-slow: 400ms;

// Page transitions
.page-enter {
  opacity: 0;
  transform: translateY(20px);
}

.page-enter-active {
  opacity: 1;
  transform: translateY(0);
  transition: all $duration-normal $ease-spring;
}

// Card appearance (stagger children)
.card-list {
  .card {
    animation: card-pop $duration-normal $ease-spring backwards;
    
    @for $i from 1 through 10 {
      &:nth-child(#{$i}) {
        animation-delay: #{$i * 50}ms;
      }
    }
  }
}

@keyframes card-pop {
  from {
    opacity: 0;
    transform: scale(0.9) translateY(10px);
  }
}

// Success celebration
@keyframes celebrate {
  0% { transform: scale(1); }
  25% { transform: scale(1.2) rotate(-5deg); }
  50% { transform: scale(1.3) rotate(5deg); }
  75% { transform: scale(1.1) rotate(-3deg); }
  100% { transform: scale(1) rotate(0); }
}

// Jelly press effect
@keyframes jelly {
  0% { transform: scale(1, 1); }
  30% { transform: scale(1.1, 0.9); }
  50% { transform: scale(0.95, 1.05); }
  70% { transform: scale(1.02, 0.98); }
  100% { transform: scale(1, 1); }
}

.btn:active {
  animation: jelly $duration-normal $ease-smooth;
}

// Floating action button idle
@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-4px); }
}

.btn-fab {
  animation: float 3s ease-in-out infinite;
}
```

### Gesture Animations

```typescript
// React Native / Reanimated example

// Swipe to reveal actions
const SwipeableMessage = ({ children }) => {
  const translateX = useSharedValue(0);
  
  const gesture = Gesture.Pan()
    .onUpdate((e) => {
      translateX.value = clamp(e.translationX, -120, 0);
    })
    .onEnd(() => {
      if (translateX.value < -60) {
        translateX.value = withSpring(-100);
      } else {
        translateX.value = withSpring(0);
      }
    });
    
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));
  
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={animatedStyle}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
};

// Pull to refresh with character
const PullToRefresh = () => {
  const pullDistance = useSharedValue(0);
  
  const characterStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pullDistance.value, [0, 60], [0, 1]),
    transform: [
      { scale: interpolate(pullDistance.value, [0, 60, 100], [0.5, 1, 1.2]) },
      { rotate: `${interpolate(pullDistance.value, [60, 100], [0, 360])}deg` },
    ],
  }));
  
  return (
    <Animated.View style={characterStyle}>
      <Text style={{ fontSize: 40 }}>🫠</Text>
    </Animated.View>
  );
};
```

### Transition Examples

```
┌─────────────────────────────────────────┐
│ Message Elevation Animation             │
│                                         │
│ 1. Long press message                   │
│    → Message scales up slightly (1.02)  │
│    → Haptic feedback (light)            │
│                                         │
│ 2. Menu appears                         │
│    → Slides up with spring              │
│    → Options fade in staggered          │
│                                         │
│ 3. Select "Create Task"                 │
│    → Message "stretches" toward task    │
│    → Color shifts purple → green        │
│    → Particle effect ✨                  │
│                                         │
│ 4. Task card appears                    │
│    → Pops in with bounce                │
│    → Connected line draws in            │
│    → "Created!" toast with 🎉           │
└─────────────────────────────────────────┘
```

---

## 8. Sound Design

### Sound Philosophy
- **Organic, not digital** - Soft plops, wooshes, not beeps
- **Subtle** - Never annoying, always optional
- **Character** - Sounds have personality
- **Contextual** - Different sounds for different moods

### Sound Palette

```
Sound Library:

ACTION SOUNDS:
┌────────────────────────────────────────────────────┐
│ send_message    │ Soft "whoosh" + tiny pop        │
│ receive_message │ Gentle "bloop" like a bubble    │
│ task_created    │ Satisfying "plop" sound         │
│ task_completed  │ Cheerful "ta-da!" + confetti    │
│ decision_made   │ Confident "ding" like a bell    │
│ elevation       │ Magical "shimmer" ascending     │
│ swipe           │ Soft fabric "swish"             │
│ tap             │ Subtle "tick"                   │
│ error           │ Gentle "bonk" (comedic, not    │
│                 │ scary)                          │
└────────────────────────────────────────────────────┘

FEEDBACK SOUNDS:
┌────────────────────────────────────────────────────┐
│ success         │ Happy ascending tones           │
│ warning         │ Gentle double-tap               │
│ notification    │ Friendly "boo-doop"             │
│ typing          │ Very soft keyboard clicks       │
│ long_press      │ Subtle vibration + "hmm"        │
└────────────────────────────────────────────────────┘

AMBIENT/MOOD (optional):
┌────────────────────────────────────────────────────┐
│ morning_open    │ Cheerful, energetic             │
│ evening_open    │ Calmer, warmer                  │
│ deep_work       │ Minimal, focused                │
│ celebration     │ Party mode! 🎉                  │
└────────────────────────────────────────────────────┘
```

### Haptic Feedback

```typescript
// React Native haptic patterns

const haptics = {
  // Light tap - buttons, toggles
  light: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  
  // Medium tap - selections, swipes
  medium: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  
  // Success - task complete, send
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  
  // Warning - approaching limit
  warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  
  // Error - something wrong
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  
  // Selection change - picker
  selection: () => Haptics.selectionAsync(),
  
  // Custom: Long press "jelly" feel
  jelly: async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await delay(50);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  },
};
```

---

## 9. Mobile-Specific Patterns

### Navigation

```
┌─────────────────────────────────────────┐
│ BOTTOM NAVIGATION                       │
│                                         │
│  💬        📋        ⚡        📁       │
│  Chat     Tasks   Decisions   Files     │
│                                         │
│ Active state: Filled icon + label       │
│ Inactive: Outline icon only             │
│ Badge: Small colored dot                │
│                                         │
│ [+] FAB floats above, offset right      │
└─────────────────────────────────────────┘

Tab transitions:
- Horizontal slide between related tabs
- Cross-fade for unrelated jumps
- Content fades, nav stays fixed
```

### Project Switcher

```
┌─────────────────────────────────────────┐
│ CURRENT PROJECT (header tap to expand)  │
│                                         │
│  🎨 Album Art Project  ▼                │
│                                         │
├─────────────────────────────────────────┤
│ Expanded dropdown:                      │
│                                         │
│  🎨 Album Art Project       ← active    │
│  🎬 Music Video                         │
│  🎵 Tour Merch                          │
│  ──────────────────                     │
│  + Create new project                   │
│                                         │
│ (Slide up from bottom as sheet)         │
└─────────────────────────────────────────┘
```

### Quick Actions

```
┌─────────────────────────────────────────┐
│ FAB EXPANDED STATE                      │
│                                         │
│            📋 Task                      │
│                                         │
│       ⚡ Decision    💬 Message         │
│                                         │
│              [×]                        │
│                                         │
│ Items fan out from FAB with stagger     │
│ Background blurs/dims                   │
│ Tap outside to close                    │
└─────────────────────────────────────────┘
```

### Message Actions (Long Press)

```
┌─────────────────────────────────────────┐
│                                         │
│  ┌─────────────────────────────┐       │
│  │ Hey, let's finalize the     │       │
│  │ color palette by Friday     │       │  <- Message
│  └─────────────────────────────┘       │     scales up
│                                         │
│  ┌─────────────────────────────────┐   │
│  │ Quick reactions:                │   │
│  │ 👍 ❤️ 😂 👀 🎉 ➕             │   │
│  ├─────────────────────────────────┤   │
│  │ 📋 Create Task                  │   │
│  │ 📝 Save as Note                 │   │
│  │ ⚡ Mark as Decision             │   │
│  ├─────────────────────────────────┤   │
│  │ ↩️ Reply                        │   │
│  │ 📋 Copy                         │   │
│  │ 🔗 Share                        │   │
│  └─────────────────────────────────┘   │
│                                         │
└─────────────────────────────────────────┘
```

---

## 10. Special Screens

### Onboarding

```
SCREEN 1: Welcome
┌─────────────────────────────────────────┐
│                                         │
│                                         │
│              🫠                         │
│         ~~~~~~~~~~~~                    │
│                                         │
│    Welcome to the mess                  │
│                                         │
│    Where creative chaos                 │
│    becomes real things                  │
│                                         │
│                                         │
│                                         │
│         [ Let's goop! ]                 │
│                                         │
│            ● ○ ○ ○                      │
└─────────────────────────────────────────┘

SCREEN 2: Chat
┌─────────────────────────────────────────┐
│                                         │
│    ┌──────────┐                         │
│    │ 💬 Chat  │ → 📋 Task              │
│    └──────────┘                         │
│         ~~~~~~~~~~~~                    │
│                                         │
│    Chat flows into action               │
│                                         │
│    Turn any message into               │
│    a task, note, or decision           │
│                                         │
│                                         │
│            [ Next ]                     │
│                                         │
│            ○ ● ○ ○                      │
└─────────────────────────────────────────┘

SCREEN 3: Elevation
┌─────────────────────────────────────────┐
│                                         │
│         💬                              │
│          ↓  ✨                          │
│         📋                              │
│                                         │
│    The magic: Elevation                 │
│                                         │
│    Long-press any message to           │
│    "elevate" it into something         │
│    that won't get lost                 │
│                                         │
│                                         │
│         [ Show me! ]                    │
│                                         │
│            ○ ○ ● ○                      │
└─────────────────────────────────────────┘

SCREEN 4: Ready
┌─────────────────────────────────────────┐
│                                         │
│                                         │
│         🫠 → 😊 → 🚀                    │
│                                         │
│                                         │
│    From goop to greatness              │
│                                         │
│    You're ready to turn                │
│    creative mess into magic            │
│                                         │
│                                         │
│     [ Create first project ]           │
│                                         │
│            ○ ○ ○ ●                      │
└─────────────────────────────────────────┘
```

### Empty States

```
NO TASKS:
┌─────────────────────────────────────────┐
│                                         │
│              😴                         │
│         zzz~~~~~~                       │
│                                         │
│    No tasks... yet                      │
│                                         │
│    Throw something at the wall         │
│    and see what sticks!                │
│                                         │
│      [ + Add a task ]                   │
│                                         │
└─────────────────────────────────────────┘

NO MESSAGES:
┌─────────────────────────────────────────┐
│                                         │
│              👀                         │
│         ~~~~~~~~~                       │
│                                         │
│    It's quiet here... too quiet         │
│                                         │
│    Be the first to make some noise!    │
│                                         │
│      [ Say something ]                  │
│                                         │
└─────────────────────────────────────────┘

NO DECISIONS:
┌─────────────────────────────────────────┐
│                                         │
│              🤔                         │
│         ~~~~~~~~~                       │
│                                         │
│    No decisions recorded                │
│                                         │
│    Next time you decide something,     │
│    capture it here so you remember     │
│    the "why" later!                    │
│                                         │
│      [ Record a decision ]              │
│                                         │
└─────────────────────────────────────────┘
```

### Celebration Moments

```
TASK COMPLETED:
┌─────────────────────────────────────────┐
│                                         │
│    🎉 ✨ 🎉 ✨ 🎉                       │
│                                         │
│         ┌──────────────┐               │
│         │ ✓ Design     │               │
│         │   logo       │               │
│         └──────────────┘               │
│              ↓                          │
│              🥳                         │
│                                         │
│    You did the thing!                   │
│                                         │
│    +1 chaos point earned               │
│                                         │
│         [ Keep going! ]                │
│                                         │
└─────────────────────────────────────────┘

MILESTONE REACHED:
┌─────────────────────────────────────────┐
│  ╔════════════════════════════════════╗│
│  ║                                    ║│
│  ║    🏆 MILESTONE UNLOCKED 🏆        ║│
│  ║                                    ║│
│  ║        First Project Done!         ║│
│  ║                                    ║│
│  ║     From chaos to shipped 🚀      ║│
│  ║                                    ║│
│  ║        🫠 → 😊 → 🚀                ║│
│  ║                                    ║│
│  ║         [ Celebrate! ]             ║│
│  ║                                    ║│
│  ╚════════════════════════════════════╝│
└─────────────────────────────────────────┘
```

---

## 11. Dark Mode

### Philosophy
Dark mode should feel like a cozy creative studio at night - warm, not cold.

```scss
// Dark mode palette
$dark: (
  bg: #1A1A2E,              // Deep navy
  surface: #252542,          // Card background
  elevated: #2D2D4A,         // Modal, sheet
  border: #3D3D5C,           // Borders
  
  text-primary: #F5F5F5,
  text-secondary: #A0A0B0,
  text-muted: #6B6B80,
  
  // Brand colors stay vibrant
  primary: #FF8585,
  secondary: #5DDED4,
  accent: #FFE983,
);

// Dark mode adjustments
.dark {
  // Slightly reduce gradient intensity
  .gradient-melt {
    opacity: 0.9;
  }
  
  // Cards get subtle glow instead of shadow
  .card {
    box-shadow: 
      0 0 20px rgba($melt-primary, 0.1),
      inset 0 1px 0 rgba(white, 0.05);
  }
  
  // Messages
  .message__bubble {
    background: $dark-surface;
    
    &--own {
      background: rgba($melt-primary, 0.8);
    }
  }
}
```

### Dark Mode Specific

```
┌─────────────────────────────────────────┐
│ DARK MODE CHAT                          │
│ Background: Deep navy #1A1A2E           │
├─────────────────────────────────────────┤
│                                         │
│                    ┌─────────────────┐ │
│                    │ Own message     │ │
│                    │ Coral tint      │ │
│                    └─────────────────┘ │
│                                         │
│  ┌─────────────────┐                   │
│  │ Other message   │                   │
│  │ Navy surface    │                   │
│  └─────────────────┘                   │
│                                         │
│  Character reactions glow slightly      │
│                                         │
├─────────────────────────────────────────┤
│ Input: Elevated surface with            │
│ subtle gradient border on focus         │
└─────────────────────────────────────────┘
```

---

## 12. Accessibility

### Requirements

```scss
// Color contrast
// All text must meet WCAG AA (4.5:1 for normal, 3:1 for large)

// Touch targets
$min-touch-target: 44px;

// Focus states
.focusable:focus {
  outline: 3px solid $melt-primary;
  outline-offset: 2px;
}

// Reduced motion
@media (prefers-reduced-motion: reduce) {
  * {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
}
```

### Screen Reader Support

```typescript
// Accessibility labels
<TouchableOpacity
  accessibilityLabel="Create new task"
  accessibilityHint="Opens task creation form"
  accessibilityRole="button"
>
  <PlusIcon />
</TouchableOpacity>

// Status announcements
<View
  accessibilityLiveRegion="polite"
  accessibilityLabel={`${unreadCount} unread messages`}
>
  <Badge count={unreadCount} />
</View>

// Grouped content
<View
  accessibilityRole="group"
  accessibilityLabel="Task: Design logo, status: in progress, priority: high"
>
  <TaskCard task={task} />
</View>
```

---

## Implementation Notes

### React Native Setup

```typescript
// Theme provider
const theme = {
  colors: {
    primary: '#FF6B6B',
    secondary: '#4ECDC4',
    // ... all colors
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  typography: {
    // ... font definitions
  },
  animation: {
    spring: {
      damping: 15,
      stiffness: 150,
    },
  },
};

// Reanimated defaults
const defaultSpringConfig = {
  damping: 15,
  mass: 1,
  stiffness: 150,
  overshootClamping: false,
  restDisplacementThreshold: 0.01,
  restSpeedThreshold: 0.01,
};
```

### Asset Requirements

```
/assets
  /fonts
    Nunito-Regular.ttf
    Nunito-Medium.ttf
    Nunito-SemiBold.ttf
    Nunito-Bold.ttf
    Baloo2-Regular.ttf
    Baloo2-Bold.ttf
    JetBrainsMono-Regular.ttf
    
  /sounds
    send_message.mp3
    receive_message.mp3
    task_complete.mp3
    error.mp3
    success.mp3
    tap.mp3
    
  /animations (Lottie)
    melting-face.json
    celebration.json
    loading.json
    empty-state.json
    
  /images
    onboarding-1.png
    onboarding-2.png
    onboarding-3.png
    logo.svg
    logo-dark.svg
```

---

## Summary

The Melt design system creates a **warm, playful, and encouraging** experience that:

1. **Celebrates mess** - Creative process is honored, not hidden
2. **Uses character** - The 🫟 and friends add personality without being annoying
3. **Feels fluid** - Animations are bouncy and organic
4. **Sounds delightful** - Audio feedback is satisfying but subtle
5. **Stays functional** - Fun doesn't sacrifice usability
6. **Tells a story** - "From goop to greatness" is the journey

The goal: Users should feel like the app is a creative collaborator, not a productivity taskmaster.
