# Workout Forge

## Overview

Workout Forge is an AI-native strength training mobile application built with React Native (Expo) that acts as a personal strength coach. The app features "Pat," an AI coaching system that designs adaptive workout programs, provides real-time guidance during training sessions, and adjusts programming based on user performance, recovery data, and readiness metrics. The application supports iOS, Android, and web platforms through Expo's cross-platform framework.

The system combines logged training data with AI-driven program adaptation to help serious lifters break through plateaus using auto-regulated, data-driven programming that responds to fatigue, recovery, equipment availability, and individual performance patterns.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React Native via Expo SDK 54 with the new architecture enabled, targeting iOS, Android, and web platforms. The application uses the App Router pattern with React 19 and TypeScript for type safety.

**Navigation Structure**: The app implements a hybrid navigation pattern using React Navigation:
- Root stack navigator manages authentication flow (onboarding vs. authenticated states)
- Bottom tab navigator with 5 primary tabs (Dashboard, Analytics, Programs, Library, Profile)
- Floating Action Button (FAB) overlaying the tab bar for starting workouts
- Modal presentations for active workout sessions and exercise details
- Stack navigators nested within each tab for screen hierarchies

**State Management**: 
- React Query (@tanstack/react-query) handles server state, caching, and data synchronization
- React Context API manages authentication state and user sessions
- AsyncStorage provides persistent local storage for offline user data
- Reanimated shared values manage animation states

**UI/Animation Framework**:
- Custom design system based on dark-first theming with semantic color tokens
- Reanimated 2 (react-native-reanimated) for performant 60fps animations
- Gesture Handler for touch interactions
- Expo Blur for glassmorphic UI elements
- Custom component library (Button, Card, ThemedText, ThemedView) with consistent spacing/typography

**Path Aliasing**: Babel module resolver configured with `@/` pointing to `client/` and `@shared/` for shared schema definitions, enabling clean imports across the codebase.

### Backend Architecture

**Server Framework**: Express.js server with TypeScript (tsx runtime for development, esbuild for production builds). The server acts as a REST API layer between the mobile client and database.

**Database Layer**: 
- PostgreSQL database accessed via Drizzle ORM
- Schema definitions in `shared/schema.ts` enable type sharing between client and server
- Drizzle Kit manages migrations
- Connection pooling via node-postgres (pg) package

**API Design**: RESTful endpoints following resource-based routing:
- `/api/auth/*` - Authentication and user management
- `/api/users/:id` - User profile CRUD operations
- `/api/sessions/*` - Workout session tracking
- `/api/exercises/*` - Exercise library access
- `/api/readiness/*` - Daily readiness score retrieval
- `/api/gamification/*` - Progress statistics and achievements
- `/api/favorites/:userId` - User's favorite exercises (GET/POST/DELETE)
- `/api/pat/generate-routine` - AI routine generation using favorite exercises
- `/api/user-routines/:userId` - User's saved routines (GET)
- `/api/user-routines/active/:userId` - Get active routine
- `/api/user-routines/activate/:userId/:routineId` - Activate a routine (POST)
- `/api/user-routines/deactivate/:userId` - Deactivate current routine (POST)
- `/api/user-routines/:userId/:routineId` - Delete routine (DELETE, soft delete)
- `/api/user-routines/history/:userId` - Get activation/deactivation history

**AI Integration**: OpenAI-compatible API integration (currently using Replit AI Integrations service) for Pat AI coach functionality. The system uses GPT-5 for generating workout plans, providing coaching cues, and making real-time programming adjustments based on structured JSON responses.

**CORS Configuration**: Dynamic origin allowlist based on Replit environment variables (`REPLIT_DEV_DOMAIN`, `REPLIT_DOMAINS`) to support development and production deployments.

### Data Models

The database schema defines the following core entities:

**Users**: Stores user identity, physical profile data from onboarding (training age, injury history, equipment access), preferences (voice enabled, unit system), and settings.

**Exercise Library**: Static movement database with exercises categorized by muscle target, movement pattern, equipment requirements, and unilateral/bilateral classification. Includes video URL references for form guidance.

**Adaptive Programs**: Meta-level training plan structure that Pat continuously adjusts. Stores program type, training frequency, weekly schedule, and an AI adaptations log tracking Pat's decision-making rationale.

**Sessions**: Individual workout instances with planned/actual duration, completion status, subjective difficulty ratings, and optional voice chat logs with Pat.

**Session Exercises**: Junction table linking exercises to sessions with planned/completed set counts and ordering.

**User Favorite Exercises**: Junction table storing user's preferred exercises for personalized routine generation. Each record links a user to an exercise they've marked as a favorite.

**User Routines**: Stores workout routines with full structure supporting multi-day programs. Routines can be:
- AI-generated using Pat and the user's favorited exercises
- Manually built using the Manual Routine Builder with superset support, rep ranges (min/max), RPE targets
- Created from preset templates (Push/Pull/Legs, Upper/Lower, Full Body, StrongLifts 5x5)

**Routine Days**: Individual training days within a routine, each with its own name and ordering.

**Routine Exercises**: Exercises assigned to routine days with sets, rep ranges (min/max), rest intervals, RPE targets, superset group IDs for grouping, and notes.

**Exercise Sets**: Granular set-level data capturing weight, reps, RPE (Rate of Perceived Exertion), rest intervals, and optional performance notes.

**Readiness Scores**: Daily assessment metrics including sleep quality, soreness levels, stress, motivation, and an overall composite score that Pat uses for workout adjustments.

**Gamification Stats**: User progression tracking with total volume, session counts, personal records, streak days, and XP points.

**Routine Activation History**: Tracks program lifecycle events (activations and deactivations) with timestamps. Each record includes routineId, routineName, activatedAt, and deactivatedAt. Used to display the "Program History" timeline on the Programs screen, showing when programs were started and stopped.

### Authentication Flow

The app uses a simplified email-based authentication with mock credentials for prototyping:
- Users enter email on onboarding screen
- Server creates or retrieves user record from database
- User object stored in AsyncStorage for persistence
- AuthContext provides user state and auth methods (login, logout, updateUser) throughout the app
- Navigation guards redirect unauthenticated users to onboarding flow

**Production Intent**: Design guidelines indicate the final system should implement Apple Sign-In (iOS), Google Sign-In (Android), and Supabase magic link authentication, though current implementation uses simplified email lookup.

## External Dependencies

### Third-Party Services

**Replit AI Integrations**: OpenAI-compatible API service that provides GPT-5 access billed to Replit credits. Used for Pat's conversational AI, workout plan generation, and real-time coaching adjustments. Accessed via `AI_INTEGRATIONS_OPENAI_BASE_URL` and `AI_INTEGRATIONS_OPENAI_API_KEY` environment variables.

**Database**: PostgreSQL database provisioned through Replit's infrastructure. Connection string provided via `DATABASE_URL` environment variable. Drizzle ORM abstracts database operations with type-safe queries.

### Key Libraries

**React Navigation Ecosystem**:
- `@react-navigation/native` - Core navigation primitives
- `@react-navigation/native-stack` - Native stack transitions
- `@react-navigation/bottom-tabs` - Tab bar implementation
- `@react-navigation/elements` - Shared navigation components

**Expo Modules**:
- `expo-blur` - Glassmorphic UI effects
- `expo-haptics` - Tactile feedback
- `expo-image` - Optimized image component
- `expo-splash-screen` - Launch screen management
- `expo-linking` - Deep linking support
- `expo-web-browser` - In-app browser

**UI/Animation**:
- `react-native-reanimated` - High-performance animations running on UI thread
- `react-native-gesture-handler` - Touch gesture recognition
- `react-native-keyboard-controller` - Keyboard-aware layouts
- `@expo/vector-icons` - Icon library (using Feather icons)

**Developer Experience**:
- `drizzle-orm` - Type-safe SQL query builder
- `drizzle-zod` - Zod schema generation from Drizzle tables
- `zod` - Runtime type validation
- `tsx` - TypeScript execution engine for development server
- `esbuild` - Production build bundler

### Deployment Architecture

**Development**: Dual-process setup running Expo development server (Metro bundler on port 8081) and Express API server (port 5000) concurrently. Environment variables configure proxying between services using Replit's dev domain.

**API URL Routing**: The client uses `EXPO_PUBLIC_DOMAIN` environment variable (set with `:5000` suffix) to construct API URLs. For native Expo Go builds, environment variables set via shell expansion in package.json don't get inlined properly at bundle time, so `app.config.js` provides a fallback via `Constants.expoConfig.extra.apiDomain`. The `getApiUrl()` function in `client/lib/query-client.ts` tries `EXPO_PUBLIC_DOMAIN` first, then falls back to `Constants.extra.apiDomain`. Both web and native Expo Go platforms need the explicit `:5000` port to reach the Express server, since Replit routes port 80 to Metro (8081).

**Demo Credentials**: info@hipat.app / admin123

**Production Build**: 
- Static Expo web build bundled and served from Express
- Server compiled via esbuild to `server_dist/`
- Single deployment artifact served from Replit's internal app domain