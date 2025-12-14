// Using PostgreSQL database via Drizzle ORM - see javascript_database blueprint
import {
  type User,
  type InsertUser,
  type Exercise,
  type InsertExercise,
  type Session,
  type InsertSession,
  type SessionExercise,
  type InsertSessionExercise,
  type ExerciseSet,
  type InsertExerciseSet,
  type ReadinessScore,
  type InsertReadinessScore,
  type GamificationStat,
  type InsertGamificationStat,
  type ExerciseVideoLink,
  type InsertExerciseVideoLink,
  type UserFavoriteExercise,
  type InsertUserFavoriteExercise,
  type GeneratedRoutine,
  type InsertGeneratedRoutine,
  type CardioSession,
  type InsertCardioSession,
  type Routine,
  type InsertRoutine,
  type RoutineDay,
  type RoutineExercise,
  type RoutineActivationHistory,
  users,
  exerciseLibrary,
  sessions,
  sessionExercises,
  exerciseSets,
  userReadinessScores,
  gamificationStats,
  exerciseVideoLinks,
  userFavoriteExercises,
  generatedRoutines,
  cardioSessions,
  routines,
  routineDays,
  routineExercises,
  routineActivationHistory,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, gte, lte, sql } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, data: Partial<InsertUser>): Promise<User | undefined>;

  // Exercises
  getExercises(): Promise<Exercise[]>;
  getExercise(id: string): Promise<Exercise | undefined>;
  getExercisesByMuscle(muscle: string): Promise<Exercise[]>;
  createExercise(exercise: InsertExercise): Promise<Exercise>;

  // Sessions
  getSessions(userId: string): Promise<Session[]>;
  getSession(id: string): Promise<Session | undefined>;
  getActiveSession(userId: string): Promise<Session | undefined>;
  createSession(session: InsertSession): Promise<Session>;
  updateSession(id: string, data: Partial<InsertSession>): Promise<Session | undefined>;

  // Session Exercises
  getSessionExercises(sessionId: string): Promise<SessionExercise[]>;
  createSessionExercise(exercise: InsertSessionExercise): Promise<SessionExercise>;

  // Exercise Sets
  getExerciseSets(sessionExerciseId: string): Promise<ExerciseSet[]>;
  createExerciseSet(set: InsertExerciseSet): Promise<ExerciseSet>;

  // Readiness
  getReadinessScore(userId: string, date: string): Promise<ReadinessScore | undefined>;
  getLatestReadinessScore(userId: string): Promise<ReadinessScore | undefined>;
  getReadinessHistory(userId: string, days: number): Promise<ReadinessScore[]>;
  createReadinessScore(score: InsertReadinessScore): Promise<ReadinessScore>;

  // Gamification
  getGamificationStats(userId: string): Promise<GamificationStat | undefined>;
  createOrUpdateGamificationStats(stats: InsertGamificationStat): Promise<GamificationStat>;
  calculateUserStats(userId: string): Promise<{
    totalVolumeKg: number;
    sessionsCompleted: number;
    streakDays: number;
    xpPoints: number;
  }>;
  getPersonalRecords(userId: string): Promise<any[]>;
  getWeeklyMuscleVolume(userId: string): Promise<Record<string, number>>;

  // Exercise Video Links
  getExerciseVideoLinks(exerciseId: string, userId?: string): Promise<ExerciseVideoLink[]>;
  getExerciseVideoLink(id: string): Promise<ExerciseVideoLink | undefined>;
  createExerciseVideoLink(link: InsertExerciseVideoLink): Promise<ExerciseVideoLink>;
  updateExerciseVideoLink(id: string, data: Partial<InsertExerciseVideoLink>): Promise<ExerciseVideoLink | undefined>;
  deleteExerciseVideoLink(id: string): Promise<boolean>;
  setPrimaryVideoLink(exerciseId: string, videoLinkId: string): Promise<void>;

  // Favorite Exercises
  getUserFavoriteExercises(userId: string): Promise<UserFavoriteExercise[]>;
  getUserFavoriteExerciseIds(userId: string): Promise<string[]>;
  addFavoriteExercise(userId: string, exerciseId: string): Promise<UserFavoriteExercise>;
  removeFavoriteExercise(userId: string, exerciseId: string): Promise<boolean>;
  isExerciseFavorited(userId: string, exerciseId: string): Promise<boolean>;

  // Generated Routines
  getUserGeneratedRoutines(userId: string): Promise<GeneratedRoutine[]>;
  getGeneratedRoutine(id: string): Promise<GeneratedRoutine | undefined>;
  createGeneratedRoutine(routine: InsertGeneratedRoutine): Promise<GeneratedRoutine>;
  updateGeneratedRoutine(id: string, data: Partial<InsertGeneratedRoutine>): Promise<GeneratedRoutine | undefined>;
  deleteGeneratedRoutine(id: string): Promise<boolean>;

  // Cardio Sessions
  getCardioSessions(userId: string): Promise<(CardioSession & { exerciseName: string | null })[]>;
  getCardioSession(id: string): Promise<CardioSession | undefined>;
  createCardioSession(session: InsertCardioSession): Promise<CardioSession>;
  deleteCardioSession(id: string): Promise<boolean>;
  getCardioSessionBySourceId(userId: string, sourceWorkoutId: string): Promise<CardioSession | undefined>;

  // User Routines (structured programs)
  getUserRoutines(userId: string): Promise<Routine[]>;
  getRoutine(id: string): Promise<Routine | undefined>;
  getRoutineWithDetails(id: string): Promise<{
    routine: Routine;
    days: (RoutineDay & { exercises: (RoutineExercise & { exercise: Exercise })[] })[];
  } | undefined>;
  getActiveRoutine(userId: string): Promise<Routine | undefined>;
  setActiveRoutine(userId: string, routineId: string): Promise<Routine | undefined>;
  deactivateAllRoutines(userId: string): Promise<void>;
  deleteRoutine(userId: string, routineId: string): Promise<boolean>;
  getRoutineActivationHistory(userId: string): Promise<RoutineActivationHistory[]>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: string, data: Partial<InsertUser>): Promise<User | undefined> {
    const [user] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return user || undefined;
  }

  // Exercises
  async getExercises(): Promise<Exercise[]> {
    return db.select().from(exerciseLibrary).orderBy(exerciseLibrary.name);
  }

  async getExercise(id: string): Promise<Exercise | undefined> {
    const [exercise] = await db.select().from(exerciseLibrary).where(eq(exerciseLibrary.id, id));
    return exercise || undefined;
  }

  async getExercisesByMuscle(muscle: string): Promise<Exercise[]> {
    return db.select().from(exerciseLibrary).where(eq(exerciseLibrary.muscleTarget, muscle));
  }

  async createExercise(exercise: InsertExercise): Promise<Exercise> {
    const [created] = await db.insert(exerciseLibrary).values(exercise).returning();
    return created;
  }

  // Sessions
  async getSessions(userId: string): Promise<Session[]> {
    return db.select().from(sessions)
      .where(eq(sessions.userId, userId))
      .orderBy(desc(sessions.createdAt));
  }

  async getSession(id: string): Promise<Session | undefined> {
    const [session] = await db.select().from(sessions).where(eq(sessions.id, id));
    return session || undefined;
  }

  async getActiveSession(userId: string): Promise<Session | undefined> {
    const [session] = await db.select().from(sessions)
      .where(and(eq(sessions.userId, userId), eq(sessions.status, "active")));
    return session || undefined;
  }

  async createSession(session: InsertSession): Promise<Session> {
    const [created] = await db.insert(sessions).values(session).returning();
    return created;
  }

  async updateSession(id: string, data: Partial<InsertSession>): Promise<Session | undefined> {
    const [updated] = await db.update(sessions).set(data).where(eq(sessions.id, id)).returning();
    return updated || undefined;
  }

  // Session Exercises
  async getSessionExercises(sessionId: string): Promise<SessionExercise[]> {
    return db.select().from(sessionExercises)
      .where(eq(sessionExercises.sessionId, sessionId))
      .orderBy(sessionExercises.orderIndex);
  }

  async createSessionExercise(exercise: InsertSessionExercise): Promise<SessionExercise> {
    const [created] = await db.insert(sessionExercises).values(exercise).returning();
    return created;
  }

  // Exercise Sets
  async getExerciseSets(sessionExerciseId: string): Promise<ExerciseSet[]> {
    return db.select().from(exerciseSets)
      .where(eq(exerciseSets.sessionExerciseId, sessionExerciseId))
      .orderBy(exerciseSets.setIndex);
  }

  async createExerciseSet(set: InsertExerciseSet): Promise<ExerciseSet> {
    const [created] = await db.insert(exerciseSets).values(set).returning();
    return created;
  }

  // Readiness
  async getReadinessScore(userId: string, date: string): Promise<ReadinessScore | undefined> {
    const [score] = await db.select().from(userReadinessScores)
      .where(and(eq(userReadinessScores.userId, userId), eq(userReadinessScores.date, date)));
    return score || undefined;
  }

  async getLatestReadinessScore(userId: string): Promise<ReadinessScore | undefined> {
    const [score] = await db.select().from(userReadinessScores)
      .where(eq(userReadinessScores.userId, userId))
      .orderBy(desc(userReadinessScores.date))
      .limit(1);
    return score || undefined;
  }

  async getReadinessHistory(userId: string, days: number): Promise<ReadinessScore[]> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    const cutoffStr = cutoffDate.toISOString().split('T')[0];
    
    return db.select().from(userReadinessScores)
      .where(and(
        eq(userReadinessScores.userId, userId),
        gte(userReadinessScores.date, cutoffStr)
      ))
      .orderBy(userReadinessScores.date);
  }

  async createReadinessScore(score: InsertReadinessScore): Promise<ReadinessScore> {
    const [created] = await db.insert(userReadinessScores).values(score).returning();
    return created;
  }

  // Gamification
  async getGamificationStats(userId: string): Promise<GamificationStat | undefined> {
    const [stats] = await db.select().from(gamificationStats)
      .where(eq(gamificationStats.userId, userId))
      .orderBy(desc(gamificationStats.weekStartDate))
      .limit(1);
    return stats || undefined;
  }

  async createOrUpdateGamificationStats(stats: InsertGamificationStat): Promise<GamificationStat> {
    const existing = await db.select().from(gamificationStats)
      .where(and(
        eq(gamificationStats.userId, stats.userId),
        eq(gamificationStats.weekStartDate, stats.weekStartDate)
      ));

    if (existing.length > 0) {
      const [updated] = await db.update(gamificationStats)
        .set(stats)
        .where(eq(gamificationStats.id, existing[0].id))
        .returning();
      return updated;
    }

    const [created] = await db.insert(gamificationStats).values(stats).returning();
    return created;
  }

  async calculateUserStats(userId: string): Promise<{
    totalVolumeKg: number;
    sessionsCompleted: number;
    streakDays: number;
    xpPoints: number;
  }> {
    const userSessions = await db.select().from(sessions)
      .where(and(eq(sessions.userId, userId), eq(sessions.status, "completed")));

    const totalVolumeKg = userSessions.reduce((acc, s) => {
      return acc + parseFloat(s.totalVolumeKg || "0");
    }, 0);

    const sessionsCompleted = userSessions.length;

    let streakDays = 0;
    if (userSessions.length > 0) {
      const sortedSessions = userSessions.sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let currentDate = today;
      for (const session of sortedSessions) {
        const sessionDate = new Date(session.createdAt);
        sessionDate.setHours(0, 0, 0, 0);

        const dayDiff = Math.floor((currentDate.getTime() - sessionDate.getTime()) / (1000 * 60 * 60 * 24));
        
        if (dayDiff <= 1) {
          streakDays++;
          currentDate = sessionDate;
        } else {
          break;
        }
      }
    }

    const xpPoints = sessionsCompleted * 100 + Math.floor(totalVolumeKg / 100);

    return {
      totalVolumeKg,
      sessionsCompleted,
      streakDays,
      xpPoints,
    };
  }

  async getPersonalRecords(userId: string): Promise<any[]> {
    const userSessions = await db.select().from(sessions)
      .where(and(eq(sessions.userId, userId), eq(sessions.status, "completed")));

    const prMap = new Map<string, { exerciseId: string; exerciseName: string; weightKg: number; createdAt: Date }>();

    for (const session of userSessions) {
      const sessionExs = await db.select().from(sessionExercises)
        .where(eq(sessionExercises.sessionId, session.id));

      for (const se of sessionExs) {
        const sets = await db.select().from(exerciseSets)
          .where(eq(exerciseSets.sessionExerciseId, se.id));

        const exercise = await db.select().from(exerciseLibrary)
          .where(eq(exerciseLibrary.id, se.exerciseId))
          .limit(1);

        const exerciseName = exercise[0]?.name || "Unknown";

        for (const set of sets) {
          const weight = parseFloat(set.weightKg || "0");
          const existing = prMap.get(se.exerciseId);

          if (!existing || weight > existing.weightKg) {
            prMap.set(se.exerciseId, {
              exerciseId: se.exerciseId,
              exerciseName,
              weightKg: weight,
              createdAt: set.createdAt,
            });
          }
        }
      }
    }

    return Array.from(prMap.values())
      .sort((a, b) => b.weightKg - a.weightKg)
      .slice(0, 10);
  }

  async getWeeklyMuscleVolume(userId: string): Promise<Record<string, number>> {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const now = new Date();
    
    const userSessions = await db.select().from(sessions)
      .where(and(
        eq(sessions.userId, userId),
        eq(sessions.status, "completed"),
        gte(sessions.createdAt, weekAgo),
        lte(sessions.createdAt, now)
      ));

    const muscleVolume: Record<string, number> = {
      chest: 0,
      back: 0,
      shoulders: 0,
      biceps: 0,
      triceps: 0,
      legs: 0,
      core: 0,
    };

    const muscleGroupMap: Record<string, string> = {
      "chest": "chest",
      "back": "back",
      "shoulders": "shoulders",
      "biceps": "biceps",
      "triceps": "triceps",
      "quadriceps": "legs",
      "quads": "legs",
      "hamstrings": "legs",
      "glutes": "legs",
      "calves": "legs",
      "legs": "legs",
      "core": "core",
      "abs": "core",
      "abdominals": "core",
    };

    for (const session of userSessions) {
      const sessionExs = await db.select().from(sessionExercises)
        .where(eq(sessionExercises.sessionId, session.id));

      for (const se of sessionExs) {
        const exercise = await db.select().from(exerciseLibrary)
          .where(eq(exerciseLibrary.id, se.exerciseId))
          .limit(1);

        if (exercise[0]) {
          const muscleTarget = exercise[0].muscleTarget.toLowerCase().trim();
          const muscleKey = muscleGroupMap[muscleTarget] || muscleTarget;
          
          const sets = await db.select().from(exerciseSets)
            .where(eq(exerciseSets.sessionExerciseId, se.id));

          if (muscleVolume[muscleKey] !== undefined) {
            muscleVolume[muscleKey] += sets.length;
          }
        }
      }
    }

    return muscleVolume;
  }

  // Exercise Video Links
  async getExerciseVideoLinks(exerciseId: string, userId?: string): Promise<ExerciseVideoLink[]> {
    const links = await db.select().from(exerciseVideoLinks)
      .where(eq(exerciseVideoLinks.exerciseId, exerciseId))
      .orderBy(desc(exerciseVideoLinks.isPrimary), exerciseVideoLinks.createdAt);
    
    return links.filter(link => {
      if (link.visibilityScope === "global_default") return true;
      if (link.visibilityScope === "user_private" && userId && link.createdByUserId === userId) return true;
      return false;
    });
  }

  async getExerciseVideoLink(id: string): Promise<ExerciseVideoLink | undefined> {
    const [link] = await db.select().from(exerciseVideoLinks)
      .where(eq(exerciseVideoLinks.id, id));
    return link || undefined;
  }

  async createExerciseVideoLink(link: InsertExerciseVideoLink): Promise<ExerciseVideoLink> {
    const [created] = await db.insert(exerciseVideoLinks).values(link).returning();
    return created;
  }

  async updateExerciseVideoLink(id: string, data: Partial<InsertExerciseVideoLink>): Promise<ExerciseVideoLink | undefined> {
    const [updated] = await db.update(exerciseVideoLinks)
      .set(data)
      .where(eq(exerciseVideoLinks.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteExerciseVideoLink(id: string): Promise<boolean> {
    const result = await db.delete(exerciseVideoLinks)
      .where(eq(exerciseVideoLinks.id, id))
      .returning();
    return result.length > 0;
  }

  async setPrimaryVideoLink(exerciseId: string, videoLinkId: string): Promise<void> {
    await db.update(exerciseVideoLinks)
      .set({ isPrimary: false })
      .where(eq(exerciseVideoLinks.exerciseId, exerciseId));
    
    await db.update(exerciseVideoLinks)
      .set({ isPrimary: true })
      .where(eq(exerciseVideoLinks.id, videoLinkId));
  }

  // Favorite Exercises
  async getUserFavoriteExercises(userId: string): Promise<UserFavoriteExercise[]> {
    return db.select().from(userFavoriteExercises)
      .where(eq(userFavoriteExercises.userId, userId))
      .orderBy(desc(userFavoriteExercises.createdAt));
  }

  async getUserFavoriteExerciseIds(userId: string): Promise<string[]> {
    const favorites = await db.select({ exerciseId: userFavoriteExercises.exerciseId })
      .from(userFavoriteExercises)
      .where(eq(userFavoriteExercises.userId, userId));
    return favorites.map(f => f.exerciseId);
  }

  async addFavoriteExercise(userId: string, exerciseId: string): Promise<UserFavoriteExercise> {
    const existing = await db.select().from(userFavoriteExercises)
      .where(and(
        eq(userFavoriteExercises.userId, userId),
        eq(userFavoriteExercises.exerciseId, exerciseId)
      ));
    
    if (existing.length > 0) {
      return existing[0];
    }
    
    const [created] = await db.insert(userFavoriteExercises)
      .values({ userId, exerciseId })
      .returning();
    return created;
  }

  async removeFavoriteExercise(userId: string, exerciseId: string): Promise<boolean> {
    const result = await db.delete(userFavoriteExercises)
      .where(and(
        eq(userFavoriteExercises.userId, userId),
        eq(userFavoriteExercises.exerciseId, exerciseId)
      ))
      .returning();
    return result.length > 0;
  }

  async isExerciseFavorited(userId: string, exerciseId: string): Promise<boolean> {
    const [existing] = await db.select().from(userFavoriteExercises)
      .where(and(
        eq(userFavoriteExercises.userId, userId),
        eq(userFavoriteExercises.exerciseId, exerciseId)
      ));
    return !!existing;
  }

  // Generated Routines
  async getUserGeneratedRoutines(userId: string): Promise<GeneratedRoutine[]> {
    return db.select().from(generatedRoutines)
      .where(eq(generatedRoutines.userId, userId))
      .orderBy(desc(generatedRoutines.createdAt));
  }

  async getGeneratedRoutine(id: string): Promise<GeneratedRoutine | undefined> {
    const [routine] = await db.select().from(generatedRoutines)
      .where(eq(generatedRoutines.id, id));
    return routine || undefined;
  }

  async createGeneratedRoutine(routine: InsertGeneratedRoutine): Promise<GeneratedRoutine> {
    const [created] = await db.insert(generatedRoutines).values(routine).returning();
    return created;
  }

  async updateGeneratedRoutine(id: string, data: Partial<InsertGeneratedRoutine>): Promise<GeneratedRoutine | undefined> {
    const [updated] = await db.update(generatedRoutines)
      .set(data)
      .where(eq(generatedRoutines.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteGeneratedRoutine(id: string): Promise<boolean> {
    const result = await db.delete(generatedRoutines)
      .where(eq(generatedRoutines.id, id))
      .returning();
    return result.length > 0;
  }

  // Cardio Sessions
  async getCardioSessions(userId: string): Promise<(CardioSession & { exerciseName: string | null })[]> {
    const results = await db.select({
      id: cardioSessions.id,
      userId: cardioSessions.userId,
      exerciseId: cardioSessions.exerciseId,
      sessionId: cardioSessions.sessionId,
      startedAt: cardioSessions.startedAt,
      endedAt: cardioSessions.endedAt,
      durationSeconds: cardioSessions.durationSeconds,
      distanceMeters: cardioSessions.distanceMeters,
      caloriesBurned: cardioSessions.caloriesBurned,
      avgHeartRate: cardioSessions.avgHeartRate,
      notes: cardioSessions.notes,
      source: cardioSessions.source,
      createdAt: cardioSessions.createdAt,
      exerciseName: exerciseLibrary.name,
    })
      .from(cardioSessions)
      .leftJoin(exerciseLibrary, eq(cardioSessions.exerciseId, exerciseLibrary.id))
      .where(eq(cardioSessions.userId, userId))
      .orderBy(desc(cardioSessions.createdAt));
    return results;
  }

  async getCardioSession(id: string): Promise<CardioSession | undefined> {
    const [session] = await db.select().from(cardioSessions)
      .where(eq(cardioSessions.id, id));
    return session || undefined;
  }

  async createCardioSession(session: InsertCardioSession): Promise<CardioSession> {
    const [created] = await db.insert(cardioSessions).values(session).returning();
    return created;
  }

  async deleteCardioSession(id: string): Promise<boolean> {
    const result = await db.delete(cardioSessions)
      .where(eq(cardioSessions.id, id))
      .returning();
    return result.length > 0;
  }

  async getCardioSessionBySourceId(userId: string, sourceWorkoutId: string): Promise<CardioSession | undefined> {
    const [session] = await db.select().from(cardioSessions)
      .where(and(
        eq(cardioSessions.userId, userId),
        eq(cardioSessions.sourceWorkoutId, sourceWorkoutId)
      ));
    return session || undefined;
  }

  // User Routines (structured programs)
  async getUserRoutines(userId: string): Promise<Routine[]> {
    return db.select().from(routines)
      .where(and(
        eq(routines.userId, userId),
        sql`${routines.isDeleted} = false OR ${routines.isDeleted} IS NULL`
      ))
      .orderBy(desc(routines.createdAt));
  }

  async getRoutine(id: string): Promise<Routine | undefined> {
    const [routine] = await db.select().from(routines)
      .where(eq(routines.id, id));
    return routine || undefined;
  }

  async getRoutineWithDetails(id: string): Promise<{
    routine: Routine;
    days: (RoutineDay & { exercises: (RoutineExercise & { exercise: Exercise })[] })[];
  } | undefined> {
    const [routine] = await db.select().from(routines)
      .where(eq(routines.id, id));
    
    if (!routine) return undefined;

    const days = await db.select().from(routineDays)
      .where(eq(routineDays.routineId, id))
      .orderBy(routineDays.dayOrder);

    const daysWithExercises = await Promise.all(days.map(async (day) => {
      const exercises = await db.select({
        id: routineExercises.id,
        routineDayId: routineExercises.routineDayId,
        exerciseId: routineExercises.exerciseId,
        sets: routineExercises.sets,
        repsMin: routineExercises.repsMin,
        repsMax: routineExercises.repsMax,
        restSeconds: routineExercises.restSeconds,
        rpeTarget: routineExercises.rpeTarget,
        supersetGroupId: routineExercises.supersetGroupId,
        orderIndex: routineExercises.orderIndex,
        notes: routineExercises.notes,
        targetDurationSeconds: routineExercises.targetDurationSeconds,
        targetDistanceMeters: routineExercises.targetDistanceMeters,
        targetCalories: routineExercises.targetCalories,
        intensity: routineExercises.intensity,
        tempo: routineExercises.tempo,
        createdAt: routineExercises.createdAt,
        exercise: exerciseLibrary,
      })
        .from(routineExercises)
        .leftJoin(exerciseLibrary, eq(routineExercises.exerciseId, exerciseLibrary.id))
        .where(eq(routineExercises.routineDayId, day.id))
        .orderBy(routineExercises.orderIndex);

      return {
        ...day,
        exercises: exercises.map(e => ({
          ...e,
          exercise: e.exercise as Exercise,
        })),
      };
    }));

    return { routine, days: daysWithExercises };
  }

  async createRoutine(data: {
    userId: string;
    name: string;
    description?: string;
    splitType?: string;
    trainingDaysPerWeek: number;
    days: { name: string; exercises: { exerciseId: string; sets: number; repsMin: number; repsMax: number; restSeconds: number; rpeTarget: number }[] }[];
  }): Promise<Routine> {
    const routineId = crypto.randomUUID();
    
    // Create the routine
    const [routine] = await db.insert(routines).values({
      id: routineId,
      userId: data.userId,
      name: data.name,
      description: data.description || null,
      splitType: data.splitType || 'custom',
      trainingDaysPerWeek: data.trainingDaysPerWeek,
      isActive: false,
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();

    // Create days and exercises
    for (let dayIndex = 0; dayIndex < data.days.length; dayIndex++) {
      const dayData = data.days[dayIndex];
      const dayId = crypto.randomUUID();
      
      await db.insert(routineDays).values({
        id: dayId,
        routineId: routineId,
        dayName: dayData.name,
        dayOrder: dayIndex,
      });

      // Create exercises for this day
      for (let exIndex = 0; exIndex < dayData.exercises.length; exIndex++) {
        const exData = dayData.exercises[exIndex];
        await db.insert(routineExercises).values({
          id: crypto.randomUUID(),
          routineDayId: dayId,
          exerciseId: exData.exerciseId,
          sets: exData.sets,
          repsMin: exData.repsMin,
          repsMax: exData.repsMax,
          restSeconds: exData.restSeconds,
          rpeTarget: String(exData.rpeTarget),
          orderIndex: exIndex,
          createdAt: new Date(),
        });
      }
    }

    return routine;
  }

  async getActiveRoutine(userId: string): Promise<Routine | undefined> {
    const [routine] = await db.select().from(routines)
      .where(and(
        eq(routines.userId, userId),
        eq(routines.isActive, true),
        sql`(${routines.isDeleted} = false OR ${routines.isDeleted} IS NULL)`
      ));
    return routine || undefined;
  }

  async setActiveRoutine(userId: string, routineId: string): Promise<Routine | undefined> {
    const now = new Date();
    
    // First deactivate all routines and log history
    await this.deactivateAllRoutines(userId);
    
    // Get the routine to get its name for history
    const [routine] = await db.select().from(routines)
      .where(and(eq(routines.id, routineId), eq(routines.userId, userId)));
    
    if (!routine) return undefined;
    
    // Activate the specified routine with timestamp
    const [updated] = await db.update(routines)
      .set({ isActive: true, activatedAt: now, deactivatedAt: null, updatedAt: now })
      .where(and(
        eq(routines.id, routineId),
        eq(routines.userId, userId)
      ))
      .returning();
    
    // Create activation history entry
    if (updated) {
      await db.insert(routineActivationHistory).values({
        userId,
        routineId,
        routineName: updated.name,
        activatedAt: now,
      });
    }
    
    return updated || undefined;
  }

  async deactivateAllRoutines(userId: string): Promise<void> {
    const now = new Date();
    
    // First close any open history entries
    await db.update(routineActivationHistory)
      .set({ deactivatedAt: now })
      .where(and(
        eq(routineActivationHistory.userId, userId),
        sql`${routineActivationHistory.deactivatedAt} IS NULL`
      ));
    
    // Then deactivate all routines with timestamp
    await db.update(routines)
      .set({ isActive: false, deactivatedAt: now, updatedAt: now })
      .where(eq(routines.userId, userId));
  }

  async deleteRoutine(userId: string, routineId: string): Promise<boolean> {
    // First, check if this routine was active - if so, log deactivation
    const [routine] = await db.select().from(routines)
      .where(and(eq(routines.id, routineId), eq(routines.userId, userId)));
    
    if (!routine) return false;
    
    // If it was active, close the history entry
    if (routine.isActive) {
      await db.update(routineActivationHistory)
        .set({ deactivatedAt: new Date() })
        .where(and(
          eq(routineActivationHistory.routineId, routineId),
          eq(routineActivationHistory.userId, userId),
          sql`${routineActivationHistory.deactivatedAt} IS NULL`
        ));
    }
    
    // Soft delete - set isDeleted flag
    const [updated] = await db.update(routines)
      .set({ isDeleted: true, isActive: false, updatedAt: new Date() })
      .where(and(
        eq(routines.id, routineId),
        eq(routines.userId, userId)
      ))
      .returning();
    
    return !!updated;
  }

  async getRoutineActivationHistory(userId: string): Promise<RoutineActivationHistory[]> {
    return db.select().from(routineActivationHistory)
      .where(eq(routineActivationHistory.userId, userId))
      .orderBy(desc(routineActivationHistory.activatedAt));
  }
}

export const storage = new DatabaseStorage();
