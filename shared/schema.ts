import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb, numeric, date } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";

// Users table - core identity and physical profile
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"),
  displayName: text("display_name"),
  avatarIndex: integer("avatar_index").default(0),
  onboardingData: jsonb("onboarding_data").$type<{
    trainingAge?: number;
    injuryHistory?: string[];
    availableEquipment?: string[];
    trainingDaysPerWeek?: number;
    sessionDuration?: number;
    primaryGoal?: string;
    goals?: string[];
    age?: number;
    heightFeet?: number;
    heightInches?: number;
    weightLbs?: number;
    sleepHours?: string;
    equipmentTier?: string;
    plannedStartDate?: string;
    trainingConditions?: string;
    trainingChallenges?: string[];
    healthKitEnabled?: boolean;
  }>(),
  settings: jsonb("settings").$type<{
    voiceEnabled?: boolean;
    units?: "lbs" | "kg";
    notifications?: boolean;
  }>().default({ voiceEnabled: true, units: "lbs", notifications: true }),
  createdAt: timestamp("created_at").defaultNow(),
});

// Exercise type enum for cardio support
export const exerciseTypes = ['strength', 'cardio', 'hybrid'] as const;
export type ExerciseType = typeof exerciseTypes[number];

// Cardio intensity levels
export const cardioIntensities = ['easy', 'moderate', 'hard', 'intervals'] as const;
export type CardioIntensity = typeof cardioIntensities[number];

// Cardio subtypes for differentiating logging styles
export const cardioSubtypes = ['steady_state', 'hiit'] as const;
export type CardioSubtype = typeof cardioSubtypes[number];

// Exercise library - static movement library
export const exerciseLibrary = pgTable("exercise_library", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  muscleTarget: text("muscle_target").notNull(),
  movementPattern: text("movement_pattern").notNull(),
  equipment: text("equipment").notNull(),
  videoUrl: text("video_url"),
  demoDefaultUrl: text("demo_default_url"),
  demoDefaultOwner: text("demo_default_owner").$type<"system" | "mentor" | "user">(),
  isUnilateral: boolean("is_unilateral").default(false),
  exerciseType: text("exercise_type").$type<ExerciseType>().default("strength"),
  cardioSubtype: text("cardio_subtype").$type<CardioSubtype>(),
  defaultDurationSeconds: integer("default_duration_seconds"),
  tracksDistance: boolean("tracks_distance").default(false),
  metValue: numeric("met_value"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Exercise video links - demo videos for exercises
export const exerciseVideoLinks = pgTable("exercise_video_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  exerciseId: varchar("exercise_id").references(() => exerciseLibrary.id).notNull(),
  createdByUserId: varchar("created_by_user_id").references(() => users.id),
  visibilityScope: text("visibility_scope").$type<"global_default" | "mentor_clients" | "user_private">().notNull().default("global_default"),
  platform: text("platform").$type<"youtube" | "tiktok" | "vimeo" | "other">().notNull().default("youtube"),
  title: text("title").notNull(),
  url: text("url").notNull(),
  isPrimary: boolean("is_primary").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Adaptive programs - meta plan that Pat adjusts
export const adaptivePrograms = pgTable("adaptive_programs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  currentFocus: text("current_focus"),
  programStructure: jsonb("program_structure").$type<{
    type: string;
    daysPerWeek: number;
    weeklySchedule: { day: number; focus: string }[];
  }>(),
  aiAdaptationsLog: jsonb("ai_adaptations_log").$type<{
    date: string;
    change: string;
    reason: string;
  }[]>().default([]),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Sessions - one workout instance
export const sessions = pgTable("sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  adaptiveProgramId: varchar("adaptive_program_id").references(() => adaptivePrograms.id),
  startTime: timestamp("start_time").defaultNow(),
  endTime: timestamp("end_time"),
  status: text("status").notNull().default("planned"),
  totalVolumeKg: numeric("total_volume_kg"),
  perceivedDifficulty: integer("perceived_difficulty"),
  patInterventionCount: integer("pat_intervention_count").default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Session exercises - exercises in a session
export const sessionExercises = pgTable("session_exercises", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").references(() => sessions.id).notNull(),
  exerciseId: varchar("exercise_id").references(() => exerciseLibrary.id).notNull(),
  orderIndex: integer("order_index").notNull(),
  plannedSets: integer("planned_sets").notNull(),
  plannedReps: integer("planned_reps"),
  plannedIntensity: text("planned_intensity"),
  isAlternative: boolean("is_alternative").default(false),
  replacedExerciseId: varchar("replaced_exercise_id").references(() => exerciseLibrary.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// Exercise sets - granular set-level logging
export const exerciseSets = pgTable("exercise_sets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionExerciseId: varchar("session_exercise_id").references(() => sessionExercises.id).notNull(),
  setIndex: integer("set_index").notNull(),
  weightKg: numeric("weight_kg"),
  reps: integer("reps"),
  tempo: text("tempo"),
  rpe: numeric("rpe"),
  restSeconds: integer("rest_seconds"),
  patAdjustmentType: text("pat_adjustment_type").default("none"),
  patAdjustmentReason: text("pat_adjustment_reason"),
  loggedAt: timestamp("logged_at").defaultNow(),
});

// User readiness scores
export const userReadinessScores = pgTable("user_readiness_scores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  date: date("date").notNull(),
  score: integer("score").notNull(),
  colorState: text("color_state").notNull(),
  inputsSnapshot: jsonb("inputs_snapshot").$type<{
    hrv?: number;
    rhr?: number;
    sleepQuality?: number;
    sleepDuration?: number;
  }>(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Gamification stats
export const gamificationStats = pgTable("gamification_stats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  weekStartDate: date("week_start_date").notNull(),
  totalVolumeKg: numeric("total_volume_kg"),
  sessionsCompleted: integer("sessions_completed").default(0),
  streakDays: integer("streak_days").default(0),
  xpPoints: integer("xp_points").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Voice interactions log
export const voiceInteractions = pgTable("voice_interactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  sessionId: varchar("session_id").references(() => sessions.id),
  rawTranscript: text("raw_transcript"),
  intent: text("intent"),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at").defaultNow(),
});

// User favorite exercises - for personalized routine generation
export const userFavoriteExercises = pgTable("user_favorite_exercises", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  exerciseId: varchar("exercise_id").references(() => exerciseLibrary.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Routines - main table for user workout programs
export const routines = pgTable("routines", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  name: text("name").notNull(),
  description: text("description"),
  splitType: text("split_type").default("custom"),
  trainingDaysPerWeek: integer("training_days_per_week").default(3),
  isActive: boolean("is_active").default(false),
  activatedAt: timestamp("activated_at"),
  deactivatedAt: timestamp("deactivated_at"),
  isDeleted: boolean("is_deleted").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Routine activation history - tracks when programs were used
export const routineActivationHistory = pgTable("routine_activation_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  routineId: varchar("routine_id").references(() => routines.id).notNull(),
  routineName: text("routine_name").notNull(),
  activatedAt: timestamp("activated_at").notNull().defaultNow(),
  deactivatedAt: timestamp("deactivated_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Routine days - workout days within a routine
export const routineDays = pgTable("routine_days", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  routineId: varchar("routine_id").references(() => routines.id, { onDelete: "cascade" }).notNull(),
  dayName: text("day_name").notNull(),
  dayOrder: integer("day_order").notNull(),
  scheduledDay: text("scheduled_day").$type<"monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday" | null>(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Routine exercises - exercises within each day
export const routineExercises = pgTable("routine_exercises", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  routineDayId: varchar("routine_day_id").references(() => routineDays.id, { onDelete: "cascade" }).notNull(),
  exerciseId: varchar("exercise_id").references(() => exerciseLibrary.id).notNull(),
  orderIndex: integer("order_index").notNull(),
  supersetGroupId: varchar("superset_group_id"),
  sets: integer("sets").default(3),
  repsMin: integer("reps_min").default(8),
  repsMax: integer("reps_max").default(12),
  restSeconds: integer("rest_seconds").default(90),
  rpeTarget: numeric("rpe_target"),
  tempo: text("tempo"),
  notes: text("notes"),
  targetDurationSeconds: integer("target_duration_seconds"),
  targetDistanceMeters: numeric("target_distance_meters"),
  targetCalories: integer("target_calories"),
  intensity: text("intensity").$type<CardioIntensity>(),
  hiitConfig: jsonb("hiit_config").$type<{
    mode?: 'intervals' | 'distance' | 'calories' | 'sets_reps' | 'emom' | 'amrap' | 'rounds';
    workSeconds?: number;
    restSeconds?: number;
    rounds?: number;
    sets?: number;
    reps?: number;
    targetDistance?: number;
    targetCalories?: number;
    emomReps?: number;
    emomMinutes?: number;
    amrapSeconds?: number;
    roundMinutes?: number;
    boxHeightInches?: number;
    preset?: string;
  }>(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Generated routines - multi-day workout programs built by Pat from favorites
export const generatedRoutines = pgTable("generated_routines", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  name: text("name").notNull(),
  description: text("description"),
  daysPerWeek: integer("days_per_week").notNull(),
  weeklySchedule: jsonb("weekly_schedule").$type<{
    dayOfWeek: string;
    focus: string;
    exercises: {
      exerciseId: string;
      exerciseName: string;
      sets: number;
      reps: string;
      restSeconds: number;
      notes?: string;
    }[];
  }[]>().notNull(),
  isActive: boolean("is_active").default(true),
  patNotes: text("pat_notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Cardio sessions - logged cardio workouts (standalone or within workout)
export const cardioSessions = pgTable("cardio_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  exerciseId: varchar("exercise_id").references(() => exerciseLibrary.id),
  sessionId: varchar("session_id").references(() => sessions.id),
  source: text("source").$type<"manual" | "healthkit" | "apple_watch">().notNull().default("manual"),
  sourceWorkoutId: varchar("source_workout_id"),
  startedAt: timestamp("started_at").notNull(),
  endedAt: timestamp("ended_at").notNull(),
  durationSeconds: integer("duration_seconds").notNull(),
  distanceMeters: numeric("distance_meters"),
  caloriesBurned: integer("calories_burned"),
  avgHeartRate: integer("avg_heart_rate"),
  maxHeartRate: integer("max_heart_rate"),
  avgPaceSecondsPerKm: integer("avg_pace_seconds_per_km"),
  elevationGainMeters: numeric("elevation_gain_meters"),
  intensity: text("intensity").$type<CardioIntensity>(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// HIIT templates - interval workout configurations
export const hiitTemplates = pgTable("hiit_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  type: text("type").$type<"tabata" | "emom" | "amrap" | "custom">().notNull(),
  rounds: integer("rounds").notNull().default(8),
  workSeconds: integer("work_seconds").notNull().default(20),
  restSeconds: integer("rest_seconds").notNull().default(10),
  exercises: jsonb("exercises").$type<{ exerciseId: string; name: string }[]>().default([]),
  isSystem: boolean("is_system").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  adaptivePrograms: many(adaptivePrograms),
  sessions: many(sessions),
  readinessScores: many(userReadinessScores),
  gamificationStats: many(gamificationStats),
  voiceInteractions: many(voiceInteractions),
  favoriteExercises: many(userFavoriteExercises),
  generatedRoutines: many(generatedRoutines),
  routines: many(routines),
  cardioSessions: many(cardioSessions),
  hiitTemplates: many(hiitTemplates),
}));

export const routinesRelations = relations(routines, ({ one, many }) => ({
  user: one(users, { fields: [routines.userId], references: [users.id] }),
  days: many(routineDays),
  activationHistory: many(routineActivationHistory),
}));

export const routineActivationHistoryRelations = relations(routineActivationHistory, ({ one }) => ({
  user: one(users, { fields: [routineActivationHistory.userId], references: [users.id] }),
  routine: one(routines, { fields: [routineActivationHistory.routineId], references: [routines.id] }),
}));

export const routineDaysRelations = relations(routineDays, ({ one, many }) => ({
  routine: one(routines, { fields: [routineDays.routineId], references: [routines.id] }),
  exercises: many(routineExercises),
}));

export const routineExercisesRelations = relations(routineExercises, ({ one }) => ({
  routineDay: one(routineDays, { fields: [routineExercises.routineDayId], references: [routineDays.id] }),
  exercise: one(exerciseLibrary, { fields: [routineExercises.exerciseId], references: [exerciseLibrary.id] }),
}));

export const userFavoriteExercisesRelations = relations(userFavoriteExercises, ({ one }) => ({
  user: one(users, { fields: [userFavoriteExercises.userId], references: [users.id] }),
  exercise: one(exerciseLibrary, { fields: [userFavoriteExercises.exerciseId], references: [exerciseLibrary.id] }),
}));

export const generatedRoutinesRelations = relations(generatedRoutines, ({ one }) => ({
  user: one(users, { fields: [generatedRoutines.userId], references: [users.id] }),
}));

export const adaptiveProgramsRelations = relations(adaptivePrograms, ({ one, many }) => ({
  user: one(users, { fields: [adaptivePrograms.userId], references: [users.id] }),
  sessions: many(sessions),
}));

export const sessionsRelations = relations(sessions, ({ one, many }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
  adaptiveProgram: one(adaptivePrograms, { fields: [sessions.adaptiveProgramId], references: [adaptivePrograms.id] }),
  sessionExercises: many(sessionExercises),
  voiceInteractions: many(voiceInteractions),
}));

export const sessionExercisesRelations = relations(sessionExercises, ({ one, many }) => ({
  session: one(sessions, { fields: [sessionExercises.sessionId], references: [sessions.id] }),
  exercise: one(exerciseLibrary, { fields: [sessionExercises.exerciseId], references: [exerciseLibrary.id] }),
  replacedExercise: one(exerciseLibrary, { fields: [sessionExercises.replacedExerciseId], references: [exerciseLibrary.id] }),
  sets: many(exerciseSets),
}));

export const exerciseSetsRelations = relations(exerciseSets, ({ one }) => ({
  sessionExercise: one(sessionExercises, { fields: [exerciseSets.sessionExerciseId], references: [sessionExercises.id] }),
}));

export const userReadinessScoresRelations = relations(userReadinessScores, ({ one }) => ({
  user: one(users, { fields: [userReadinessScores.userId], references: [users.id] }),
}));

export const gamificationStatsRelations = relations(gamificationStats, ({ one }) => ({
  user: one(users, { fields: [gamificationStats.userId], references: [users.id] }),
}));

export const voiceInteractionsRelations = relations(voiceInteractions, ({ one }) => ({
  user: one(users, { fields: [voiceInteractions.userId], references: [users.id] }),
  session: one(sessions, { fields: [voiceInteractions.sessionId], references: [sessions.id] }),
}));

export const exerciseVideoLinksRelations = relations(exerciseVideoLinks, ({ one }) => ({
  exercise: one(exerciseLibrary, { fields: [exerciseVideoLinks.exerciseId], references: [exerciseLibrary.id] }),
  createdByUser: one(users, { fields: [exerciseVideoLinks.createdByUserId], references: [users.id] }),
}));

export const exerciseLibraryRelations = relations(exerciseLibrary, ({ many }) => ({
  videoLinks: many(exerciseVideoLinks),
  sessionExercises: many(sessionExercises),
  cardioSessions: many(cardioSessions),
}));

export const cardioSessionsRelations = relations(cardioSessions, ({ one }) => ({
  user: one(users, { fields: [cardioSessions.userId], references: [users.id] }),
  exercise: one(exerciseLibrary, { fields: [cardioSessions.exerciseId], references: [exerciseLibrary.id] }),
  session: one(sessions, { fields: [cardioSessions.sessionId], references: [sessions.id] }),
}));

export const hiitTemplatesRelations = relations(hiitTemplates, ({ one }) => ({
  user: one(users, { fields: [hiitTemplates.userId], references: [users.id] }),
}));

// Zod schemas for validation
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });
export const selectUserSchema = createSelectSchema(users);
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const insertExerciseSchema = createInsertSchema(exerciseLibrary).omit({ id: true, createdAt: true });
export type InsertExercise = z.infer<typeof insertExerciseSchema>;
export type Exercise = typeof exerciseLibrary.$inferSelect;

export const insertSessionSchema = createInsertSchema(sessions).omit({ id: true, createdAt: true });
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type Session = typeof sessions.$inferSelect;

export const insertSessionExerciseSchema = createInsertSchema(sessionExercises).omit({ id: true, createdAt: true });
export type InsertSessionExercise = z.infer<typeof insertSessionExerciseSchema>;
export type SessionExercise = typeof sessionExercises.$inferSelect;

export const insertExerciseSetSchema = createInsertSchema(exerciseSets).omit({ id: true, loggedAt: true });
export type InsertExerciseSet = z.infer<typeof insertExerciseSetSchema>;
export type ExerciseSet = typeof exerciseSets.$inferSelect;

export const insertReadinessScoreSchema = createInsertSchema(userReadinessScores).omit({ id: true, createdAt: true });
export type InsertReadinessScore = z.infer<typeof insertReadinessScoreSchema>;
export type ReadinessScore = typeof userReadinessScores.$inferSelect;

export const insertGamificationStatSchema = createInsertSchema(gamificationStats).omit({ id: true, createdAt: true });
export type InsertGamificationStat = z.infer<typeof insertGamificationStatSchema>;
export type GamificationStat = typeof gamificationStats.$inferSelect;

export const insertExerciseVideoLinkSchema = createInsertSchema(exerciseVideoLinks).omit({ id: true, createdAt: true });
export type InsertExerciseVideoLink = z.infer<typeof insertExerciseVideoLinkSchema>;
export type ExerciseVideoLink = typeof exerciseVideoLinks.$inferSelect;

export const insertUserFavoriteExerciseSchema = createInsertSchema(userFavoriteExercises).omit({ id: true, createdAt: true });
export type InsertUserFavoriteExercise = z.infer<typeof insertUserFavoriteExerciseSchema>;
export type UserFavoriteExercise = typeof userFavoriteExercises.$inferSelect;

export const insertGeneratedRoutineSchema = createInsertSchema(generatedRoutines).omit({ id: true, createdAt: true });
export type InsertGeneratedRoutine = z.infer<typeof insertGeneratedRoutineSchema>;
export type GeneratedRoutine = typeof generatedRoutines.$inferSelect;

export const insertRoutineSchema = createInsertSchema(routines).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertRoutine = z.infer<typeof insertRoutineSchema>;
export type Routine = typeof routines.$inferSelect;

export const insertRoutineDaySchema = createInsertSchema(routineDays).omit({ id: true, createdAt: true });
export type InsertRoutineDay = z.infer<typeof insertRoutineDaySchema>;
export type RoutineDay = typeof routineDays.$inferSelect;

export const insertRoutineExerciseSchema = createInsertSchema(routineExercises).omit({ id: true, createdAt: true });
export type InsertRoutineExercise = z.infer<typeof insertRoutineExerciseSchema>;
export type RoutineExercise = typeof routineExercises.$inferSelect;

export const insertCardioSessionSchema = createInsertSchema(cardioSessions).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCardioSession = z.infer<typeof insertCardioSessionSchema>;
export type CardioSession = typeof cardioSessions.$inferSelect;

export const insertHiitTemplateSchema = createInsertSchema(hiitTemplates).omit({ id: true, createdAt: true });
export type InsertHiitTemplate = z.infer<typeof insertHiitTemplateSchema>;
export type HiitTemplate = typeof hiitTemplates.$inferSelect;

export const insertRoutineActivationHistorySchema = createInsertSchema(routineActivationHistory).omit({ id: true, createdAt: true });
export type InsertRoutineActivationHistory = z.infer<typeof insertRoutineActivationHistorySchema>;
export type RoutineActivationHistory = typeof routineActivationHistory.$inferSelect;
