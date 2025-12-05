# Workout Forge - Design Guidelines

## Authentication & User Management

**Authentication Required**
- The app involves user accounts, cloud sync, social features (leaderboards), and trainer-client relationships
- Use Apple Sign-In (primary for iOS, App Store required)
- Use Google Sign-In for Android
- Include email/magic link option via Supabase
- Mock authentication flow in prototype using local state

**Auth Flows:**
- Onboarding → AI interview with Pat → Dashboard
- Login redirects to `/dashboard`
- Include privacy policy & terms links (placeholder URLs)
- Profile must include:
  - Logout (with confirmation alert)
  - Delete Account (Settings > Account > Delete Account with double confirmation)

## Navigation Architecture

**Root Navigation: Tab Bar (4 tabs with FAB)**
The app has 4 distinct feature areas with a core action (Start Workout):
1. **Dashboard** (Home icon) - The Hub
2. **Analytics** (Chart/Activity icon) - The Lab  
3. **Library** (Book/Dumbbell icon) - Exercise Library
4. **Profile** (User icon) - Settings & Account

**Floating Action Button:** Large circular "Start Workout" button positioned above tab bar center, with subtle drop shadow (shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.10, shadowRadius: 2)

**Modal Screens:**
- Active Workout Session (full-screen modal, The HUD)
- Exercise Detail
- Pat Voice Chat (during workout)

## Screen Specifications

### 1. Onboarding Flow (Stack)
- **Welcome Screen:** Full-screen hero with app branding, "Meet Pat" CTA
- **AI Interview (3-4 screens):** Chat-like interface with Pat avatar, progress indicator, questions about training age, goals, injuries, equipment, schedule
- Layout: Scrollable form, transparent header, submit in header (Next/Done button)

### 2. Dashboard (Tab: Home)
- **Header:** Transparent, title "Workout Forge", right: notification bell icon
- **Layout:** Scrollable list with safe area insets (top: headerHeight + Spacing.xl, bottom: tabBarHeight + FAB height + Spacing.xl)
- **Components:**
  - Readiness Card (large, color-coded: green/yellow/red background gradient)
  - Today's Planned Workout Card (if scheduled)
  - Quick Stats Row (Week Volume, Streak Days, Sessions)
  - Recent Sessions List (scrollable horizontal cards)
- **Readiness Card Details:**
  - Large score number (0-100) with color ring
  - "Ready to Train" / "Recovery Needed" status text
  - Mini metrics: HRV, Sleep, RHR icons with values

### 3. Active Workout Session (Modal HUD)
- **Header:** Custom, dark semi-transparent overlay
  - Left: Close (X) with "End Workout?" confirmation
  - Center: Session timer (MM:SS)
  - Right: Pat voice button (microphone icon, pulsing when active)
- **Layout:** Scrollable list, dark theme override
- **Safe Area:** top: headerHeight + Spacing.md, bottom: insets.bottom + Spacing.xl
- **Components:**
  - Current Exercise Card (large, elevated)
    - Exercise name, muscle target, set progress (2/4)
    - Previous set stats (faded text)
  - Input Row: Weight input, Reps input, RPE slider, "Log Set" button
  - Rest Timer (circular progress, auto-starts after log)
  - Next Exercise Preview (collapsed card)
  - Pat Suggestions Banner (appears when AI adjusts plan, yellow accent)

### 4. Analytics (Tab: Analytics)
- **Header:** Default navigation, title "The Lab"
- **Layout:** Scrollable with safe area (top: Spacing.xl, bottom: tabBarHeight + Spacing.xl)
- **Components:**
  - Time Range Selector (Week/Month/3Mo/Year chips)
  - Volume Chart (bar chart, total lbs lifted)
  - PR Timeline (list of personal records with celebration icons)
  - Muscle Group Heatmap (visual body diagram)
  - Session History List (expandable cards)

### 5. Exercise Library (Tab: Library)
- **Header:** Default navigation with search bar
- **Layout:** Scrollable list
- **Components:**
  - Filter Chips (Muscle Group, Equipment, Movement Pattern)
  - Exercise Cards:
    - Thumbnail (generated icon matching muscle group)
    - Exercise name
    - Muscle target, movement pattern tags
  - Tapping card → Exercise Detail modal

### 6. Profile (Tab: Profile)
- **Header:** Transparent, title "Profile"
- **Layout:** Scrollable form
- **Safe Area:** top: headerHeight + Spacing.xl, bottom: tabBarHeight + Spacing.xl
- **Components:**
  - Avatar (circular, 80pt, user-selectable from 4 generated presets)
  - Display name field
  - Training Profile Summary Card
  - Settings List:
    - Voice Coaching (toggle)
    - Units (lbs/kg)
    - Notifications
    - Connected Apps (HealthKit, Spotify)
    - Account (nested screen)
      - Logout
      - Delete Account

## Design System

### Color Palette
**Primary Brand:**
- Primary: `#FF6B35` (energetic orange-red, represents intensity)
- Primary Dark: `#E85A28`
- Primary Light: `#FF8F66`

**Neutrals:**
- Background: `#0F0F0F` (deep charcoal)
- Surface: `#1A1A1A` (elevated cards)
- Surface Elevated: `#242424`
- Text Primary: `#FFFFFF`
- Text Secondary: `#A0A0A0`
- Divider: `#2A2A2A`

**Semantic:**
- Success (Green Readiness): `#4ADE80`
- Warning (Yellow Readiness): `#FBBF24`
- Danger (Red Readiness): `#F87171`
- Info: `#60A5FA`

**Accent:**
- Pat AI: `#8B5CF6` (purple, for AI interactions)

### Typography
- **Headings:** SF Pro Display (iOS) / Roboto (Android), Bold
  - H1: 32pt, Bold
  - H2: 24pt, Bold
  - H3: 20pt, SemiBold
- **Body:** SF Pro Text (iOS) / Roboto (Android)
  - Body Large: 17pt, Regular
  - Body: 15pt, Regular
  - Caption: 13pt, Regular
- **Monospace (numbers):** SF Mono (iOS) / Roboto Mono (Android)
  - Stats: 24pt, SemiBold

### Spacing Scale
- xs: 4pt
- sm: 8pt
- md: 12pt
- lg: 16pt
- xl: 24pt
- 2xl: 32pt
- 3xl: 48pt

### Component Patterns
**Cards:**
- Border radius: 16pt
- Padding: Spacing.lg
- Background: Surface color
- No shadow for standard cards
- Floating cards (FAB, Pat suggestions): Use specified drop shadow

**Buttons:**
- Primary: Filled, Primary color, 48pt height, 16pt radius
- Secondary: Outlined, 1pt border, Primary color, 44pt height, 12pt radius
- Text: No background, Primary color text
- All buttons: Opacity 0.7 when pressed

**Input Fields:**
- Height: 48pt
- Border radius: 12pt
- Background: Surface Elevated
- Border: 1pt, Divider color
- Focus: Border color changes to Primary

**Icons:**
- Use Feather icons from @expo/vector-icons
- Standard size: 24pt
- Tab bar: 24pt
- Large (FAB): 32pt

### Visual Design Principles
1. **Dark-First:** App defaults to dark mode for gym environment (reduces eye strain)
2. **High Contrast:** Ensure text readability on dark backgrounds
3. **Data Visualization:** Use color gradients for readiness scores, bold colors for charts
4. **Feedback:** All touchable elements must have visual press states (opacity or scale)
5. **Voice UI:** Pat interactions use purple accent with pulsing animations when active
6. **Minimalist HUD:** During workouts, reduce chrome to maximize focus on current exercise

### Required Assets
1. **Pat Avatar:** Generate 1 minimalist AI coach avatar (geometric, purple accent, friendly but authoritative)
2. **User Avatar Presets:** Generate 4 athlete-themed avatars (abstract silhouettes in Primary/Accent colors)
3. **Muscle Group Icons:** Generate 8 simple icons for major muscle groups (chest, back, shoulders, arms, legs, core, glutes, calves) in outline style
4. **Empty State Illustrations:** Generate 2 simple illustrations:
   - "No workouts yet" (dumbbell with plus icon)
   - "No data" for analytics (chart with question mark)

All generated assets should use flat design with 2-3 colors max, matching the app's Primary/Accent palette.