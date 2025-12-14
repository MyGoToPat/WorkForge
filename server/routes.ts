import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { storage } from "./storage";
import { getPatResponse, generateWorkoutPlan, getCurrentPeriodizationBlock, getPeriodizationPlan } from "./openai";
import { seedExerciseLibrary } from "./seed-exercises";
import { hashPassword, verifyPassword } from "./auth";
import { insertUserSchema, insertSessionSchema, insertExerciseSetSchema, insertReadinessScoreSchema, insertExerciseVideoLinkSchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth routes
  app.post("/api/auth/signup", async (req, res) => {
    try {
      const { email, password, displayName } = req.body;
      
      if (!email || !password) {
        return res.status(400).json({ error: "Email and password required" });
      }
      
      if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
      }

      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(409).json({ error: "Email already registered" });
      }

      const passwordHash = await hashPassword(password);
      const user = await storage.createUser({
        email,
        passwordHash,
        displayName: displayName || undefined,
        settings: { voiceEnabled: true, units: "lbs", notifications: true },
      });

      res.json({ user });
    } catch (error) {
      console.error("Signup error:", error);
      res.status(500).json({ error: "Signup failed" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password, onboardingData, settings } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email required" });
      }

      let user = await storage.getUserByEmail(email);
      
      if (!user) {
        return res.status(401).json({ error: "Invalid email or password" });
      }

      if (user.passwordHash) {
        if (!password) {
          return res.status(401).json({ error: "Password required" });
        }
        const isValid = await verifyPassword(password, user.passwordHash);
        if (!isValid) {
          return res.status(401).json({ error: "Invalid email or password" });
        }
      }

      if (onboardingData || settings) {
        user = await storage.updateUser(user.id, {
          onboardingData: onboardingData ? { ...user.onboardingData, ...onboardingData } : user.onboardingData,
          settings: settings ? { ...user.settings, ...settings } : user.settings,
        });
      }

      res.json({ user });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Login failed" });
    }
  });

  app.get("/api/users/:id", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json(user);
    } catch (error) {
      res.status(500).json({ error: "Failed to get user" });
    }
  });

  app.patch("/api/users/:id", async (req, res) => {
    try {
      const user = await storage.updateUser(req.params.id, req.body);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json(user);
    } catch (error) {
      res.status(500).json({ error: "Failed to update user" });
    }
  });

  // Exercise library routes
  app.get("/api/exercises", async (_req, res) => {
    try {
      const exercises = await storage.getExercises();
      res.json(exercises);
    } catch (error) {
      res.status(500).json({ error: "Failed to get exercises" });
    }
  });

  app.post("/api/exercises/seed", async (_req, res) => {
    try {
      const result = await seedExerciseLibrary();
      res.json({ success: true, ...result });
    } catch (error) {
      console.error("Seed error:", error);
      res.status(500).json({ error: "Failed to seed exercises" });
    }
  });

  app.get("/api/exercises/:id", async (req, res) => {
    try {
      const exercise = await storage.getExercise(req.params.id);
      if (!exercise) {
        return res.status(404).json({ error: "Exercise not found" });
      }
      res.json(exercise);
    } catch (error) {
      res.status(500).json({ error: "Failed to get exercise" });
    }
  });

  // Session routes
  app.get("/api/sessions/:userId", async (req, res) => {
    try {
      const sessions = await storage.getSessions(req.params.userId);
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ error: "Failed to get sessions" });
    }
  });

  app.get("/api/session/:id", async (req, res) => {
    try {
      const session = await storage.getSession(req.params.id);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(500).json({ error: "Failed to get session" });
    }
  });

  app.get("/api/sessions/:userId/active", async (req, res) => {
    try {
      const session = await storage.getActiveSession(req.params.userId);
      res.json(session || null);
    } catch (error) {
      res.status(500).json({ error: "Failed to get active session" });
    }
  });

  app.post("/api/sessions", async (req, res) => {
    try {
      const parsed = insertSessionSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const session = await storage.createSession({ ...parsed.data, status: "active" });
      res.json(session);
    } catch (error) {
      res.status(500).json({ error: "Failed to create session" });
    }
  });

  app.patch("/api/sessions/:id", async (req, res) => {
    try {
      const session = await storage.updateSession(req.params.id, req.body);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(500).json({ error: "Failed to update session" });
    }
  });

  // Session exercises routes
  app.get("/api/session-exercises/:sessionId", async (req, res) => {
    try {
      const exercises = await storage.getSessionExercises(req.params.sessionId);
      res.json(exercises);
    } catch (error) {
      res.status(500).json({ error: "Failed to get session exercises" });
    }
  });

  app.post("/api/session-exercises", async (req, res) => {
    try {
      const exercise = await storage.createSessionExercise(req.body);
      res.json(exercise);
    } catch (error) {
      res.status(500).json({ error: "Failed to create session exercise" });
    }
  });

  // Exercise sets routes
  app.get("/api/exercise-sets/:sessionExerciseId", async (req, res) => {
    try {
      const sets = await storage.getExerciseSets(req.params.sessionExerciseId);
      res.json(sets);
    } catch (error) {
      res.status(500).json({ error: "Failed to get exercise sets" });
    }
  });

  app.post("/api/exercise-sets", async (req, res) => {
    try {
      const parsed = insertExerciseSetSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const set = await storage.createExerciseSet(parsed.data);
      res.json(set);
    } catch (error) {
      res.status(500).json({ error: "Failed to log set" });
    }
  });

  // Readiness routes
  app.get("/api/readiness/:userId", async (req, res) => {
    try {
      const score = await storage.getLatestReadinessScore(req.params.userId);
      res.json(score || null);
    } catch (error) {
      res.status(500).json({ error: "Failed to get readiness score" });
    }
  });

  app.get("/api/readiness/:userId/history", async (req, res) => {
    try {
      const days = parseInt(req.query.days as string) || 14;
      const history = await storage.getReadinessHistory(req.params.userId, days);
      res.json(history);
    } catch (error) {
      console.error("Failed to get readiness history:", error);
      res.status(500).json({ error: "Failed to get readiness history" });
    }
  });

  app.post("/api/readiness", async (req, res) => {
    try {
      const parsed = insertReadinessScoreSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const score = await storage.createReadinessScore(parsed.data);
      res.json(score);
    } catch (error) {
      res.status(500).json({ error: "Failed to create readiness score" });
    }
  });

  // Gamification routes
  app.get("/api/gamification/:userId", async (req, res) => {
    try {
      const stats = await storage.calculateUserStats(req.params.userId);
      res.json(stats);
    } catch (error) {
      console.error("Gamification error:", error);
      res.status(500).json({ error: "Failed to get gamification stats" });
    }
  });

  app.get("/api/prs/:userId", async (req, res) => {
    try {
      const prs = await storage.getPersonalRecords(req.params.userId);
      res.json(prs);
    } catch (error) {
      console.error("PRs error:", error);
      res.status(500).json({ error: "Failed to get personal records" });
    }
  });

  app.get("/api/muscle-volume/:userId", async (req, res) => {
    try {
      const volume = await storage.getWeeklyMuscleVolume(req.params.userId);
      res.json(volume);
    } catch (error) {
      console.error("Muscle volume error:", error);
      res.status(500).json({ error: "Failed to get muscle volume" });
    }
  });

  // Periodization routes
  app.get("/api/periodization/current", async (req, res) => {
    try {
      const weekNumber = parseInt(req.query.week as string) || 1;
      const currentBlock = getCurrentPeriodizationBlock(weekNumber);
      res.json(currentBlock);
    } catch (error) {
      console.error("Periodization error:", error);
      res.status(500).json({ error: "Failed to get current block" });
    }
  });

  app.get("/api/periodization/plan", async (_req, res) => {
    try {
      const plan = getPeriodizationPlan();
      res.json(plan);
    } catch (error) {
      console.error("Periodization error:", error);
      res.status(500).json({ error: "Failed to get periodization plan" });
    }
  });

  // Exercise video links routes
  app.get("/api/exercises/:exerciseId/videos", async (req, res) => {
    try {
      const { exerciseId } = req.params;
      const userId = req.query.userId as string | undefined;
      const videos = await storage.getExerciseVideoLinks(exerciseId, userId);
      res.json(videos);
    } catch (error) {
      console.error("Get exercise videos error:", error);
      res.status(500).json({ error: "Failed to get exercise videos" });
    }
  });

  app.post("/api/exercise-videos", async (req, res) => {
    try {
      const parsed = insertExerciseVideoLinkSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const video = await storage.createExerciseVideoLink(parsed.data as any);
      res.json(video);
    } catch (error) {
      console.error("Create exercise video error:", error);
      res.status(500).json({ error: "Failed to create exercise video" });
    }
  });

  app.patch("/api/exercise-videos/:id", async (req, res) => {
    try {
      const video = await storage.updateExerciseVideoLink(req.params.id, req.body);
      if (!video) {
        return res.status(404).json({ error: "Video not found" });
      }
      res.json(video);
    } catch (error) {
      console.error("Update exercise video error:", error);
      res.status(500).json({ error: "Failed to update exercise video" });
    }
  });

  app.delete("/api/exercise-videos/:id", async (req, res) => {
    try {
      const success = await storage.deleteExerciseVideoLink(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Video not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Delete exercise video error:", error);
      res.status(500).json({ error: "Failed to delete exercise video" });
    }
  });

  app.post("/api/exercise-videos/:id/set-primary", async (req, res) => {
    try {
      const { exerciseId } = req.body;
      if (!exerciseId) {
        return res.status(400).json({ error: "Exercise ID required" });
      }
      await storage.setPrimaryVideoLink(exerciseId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Set primary video error:", error);
      res.status(500).json({ error: "Failed to set primary video" });
    }
  });

  // Pat AI routes
  app.post("/api/pat/chat", async (req, res) => {
    try {
      const { message, context } = req.body;
      if (!message) {
        return res.status(400).json({ error: "Message required" });
      }
      const response = await getPatResponse(message, context);
      res.json(response);
    } catch (error) {
      console.error("Pat chat error:", error);
      res.status(500).json({ error: "Failed to get Pat response" });
    }
  });

  app.post("/api/pat/generate-workout", async (req, res) => {
    try {
      const { userProfile } = req.body;
      const exercises = await storage.getExercises();
      const exerciseList = exercises.map((e) => ({
        id: e.id,
        name: e.name,
        muscleTarget: e.muscleTarget,
        equipment: e.equipment,
      }));
      const workout = await generateWorkoutPlan(userProfile, exerciseList);
      res.json(workout);
    } catch (error) {
      console.error("Workout generation error:", error);
      res.status(500).json({ error: "Failed to generate workout" });
    }
  });

  app.post("/api/pat/substitute-exercise", async (req, res) => {
    try {
      const { exerciseId, painArea, painLevel } = req.body;
      if (!exerciseId || !painArea) {
        return res.status(400).json({ error: "Exercise ID and pain area required" });
      }
      
      const exercises = await storage.getExercises();
      const currentExercise = exercises.find(e => e.id === exerciseId);
      
      if (!currentExercise) {
        return res.status(404).json({ error: "Exercise not found" });
      }

      const response = await getPatResponse(
        `I'm experiencing ${painArea} pain (level ${painLevel}/5) while doing ${currentExercise.name}. Suggest a biomechanically similar alternative exercise that works the same muscle groups (${currentExercise.muscleTarget}) but avoids stress on the ${painArea}. Choose from these available exercises: ${exercises.map(e => e.name).join(", ")}. Return the substitute exercise name and a brief reason.`,
        { currentExercise: currentExercise.name }
      );

      const availableExercises = exercises.filter(e => 
        e.muscleTarget === currentExercise.muscleTarget && e.id !== exerciseId
      );
      
      let substituteExercise = null;
      if (availableExercises.length > 0) {
        const messageLower = response.message.toLowerCase();
        substituteExercise = availableExercises.find(e => 
          messageLower.includes(e.name.toLowerCase())
        ) || availableExercises[0];
      }

      res.json({
        substitute: substituteExercise ? {
          exerciseId: substituteExercise.id,
          name: substituteExercise.name,
          muscleTarget: substituteExercise.muscleTarget,
        } : null,
        reason: response.message,
        painArea,
        painLevel,
      });
    } catch (error) {
      console.error("Exercise substitution error:", error);
      res.status(500).json({ error: "Failed to find substitute exercise" });
    }
  });

  // Favorite Exercises routes
  app.get("/api/favorites/:userId", async (req, res) => {
    try {
      const favoriteIds = await storage.getUserFavoriteExerciseIds(req.params.userId);
      res.json(favoriteIds);
    } catch (error) {
      console.error("Get favorites error:", error);
      res.status(500).json({ error: "Failed to get favorites" });
    }
  });

  app.post("/api/favorites/:userId/:exerciseId", async (req, res) => {
    try {
      const favorite = await storage.addFavoriteExercise(req.params.userId, req.params.exerciseId);
      res.json(favorite);
    } catch (error) {
      console.error("Add favorite error:", error);
      res.status(500).json({ error: "Failed to add favorite" });
    }
  });

  app.delete("/api/favorites/:userId/:exerciseId", async (req, res) => {
    try {
      const removed = await storage.removeFavoriteExercise(req.params.userId, req.params.exerciseId);
      res.json({ success: removed });
    } catch (error) {
      console.error("Remove favorite error:", error);
      res.status(500).json({ error: "Failed to remove favorite" });
    }
  });

  // Generated Routines routes
  app.get("/api/routines/:userId", async (req, res) => {
    try {
      const routines = await storage.getUserGeneratedRoutines(req.params.userId);
      res.json(routines);
    } catch (error) {
      console.error("Get routines error:", error);
      res.status(500).json({ error: "Failed to get routines" });
    }
  });

  app.get("/api/routines/detail/:routineId", async (req, res) => {
    try {
      const routine = await storage.getGeneratedRoutine(req.params.routineId);
      if (!routine) {
        return res.status(404).json({ error: "Routine not found" });
      }
      res.json(routine);
    } catch (error) {
      console.error("Get routine error:", error);
      res.status(500).json({ error: "Failed to get routine" });
    }
  });

  app.delete("/api/routines/:routineId", async (req, res) => {
    try {
      const deleted = await storage.deleteGeneratedRoutine(req.params.routineId);
      res.json({ success: deleted });
    } catch (error) {
      console.error("Delete routine error:", error);
      res.status(500).json({ error: "Failed to delete routine" });
    }
  });

  // User Routines (structured programs) routes
  app.get("/api/user-routines/:userId", async (req, res) => {
    try {
      const routines = await storage.getUserRoutines(req.params.userId);
      res.json(routines);
    } catch (error) {
      console.error("Get user routines error:", error);
      res.status(500).json({ error: "Failed to get user routines" });
    }
  });

  app.get("/api/user-routines/detail/:routineId", async (req, res) => {
    try {
      const routineWithDetails = await storage.getRoutineWithDetails(req.params.routineId);
      if (!routineWithDetails) {
        return res.status(404).json({ error: "Routine not found" });
      }
      res.json(routineWithDetails);
    } catch (error) {
      console.error("Get routine details error:", error);
      res.status(500).json({ error: "Failed to get routine details" });
    }
  });

  app.get("/api/user-routines/active/:userId", async (req, res) => {
    try {
      const routine = await storage.getActiveRoutine(req.params.userId);
      res.json(routine || null);
    } catch (error) {
      console.error("Get active routine error:", error);
      res.status(500).json({ error: "Failed to get active routine" });
    }
  });

  app.post("/api/user-routines/activate/:userId/:routineId", async (req, res) => {
    try {
      const routine = await storage.setActiveRoutine(req.params.userId, req.params.routineId);
      if (!routine) {
        return res.status(404).json({ error: "Routine not found or not owned by user" });
      }
      res.json(routine);
    } catch (error) {
      console.error("Activate routine error:", error);
      res.status(500).json({ error: "Failed to activate routine" });
    }
  });

  app.post("/api/user-routines/deactivate/:userId", async (req, res) => {
    try {
      await storage.deactivateAllRoutines(req.params.userId);
      res.json({ success: true });
    } catch (error) {
      console.error("Deactivate routines error:", error);
      res.status(500).json({ error: "Failed to deactivate routines" });
    }
  });

  // Create routine from template
  app.post("/api/user-routines/from-template", async (req, res) => {
    try {
      const { userId, template, activateAfterCreate } = req.body;
      
      if (!userId || !template) {
        return res.status(400).json({ error: "userId and template are required" });
      }

      // Template definitions
      const TEMPLATE_STRUCTURES: Record<string, { name: string; description: string; days: { name: string; targetMuscles?: string[]; specificExercises?: string[] }[] }> = {
        ppl: {
          name: 'Push Pull Legs',
          description: 'Classic 3-day split for building muscle and strength',
          days: [
            { name: 'Push Day', targetMuscles: ['chest', 'shoulders', 'triceps'] },
            { name: 'Pull Day', targetMuscles: ['back', 'biceps'] },
            { name: 'Leg Day', targetMuscles: ['quadriceps', 'hamstrings', 'glutes', 'calves'] },
          ]
        },
        upper_lower: {
          name: 'Upper Lower',
          description: 'Balanced upper/lower split for strength and hypertrophy',
          days: [
            { name: 'Upper A', targetMuscles: ['chest', 'back', 'shoulders', 'biceps', 'triceps'] },
            { name: 'Lower A', targetMuscles: ['quadriceps', 'hamstrings', 'glutes', 'calves'] },
          ]
        },
        full_body: {
          name: 'Full Body',
          description: 'Efficient full body training 3 days per week',
          days: [
            { name: 'Full Body A', targetMuscles: ['chest', 'back', 'quadriceps', 'shoulders', 'core'] },
            { name: 'Full Body B', targetMuscles: ['back', 'hamstrings', 'chest', 'biceps', 'triceps'] },
            { name: 'Full Body C', targetMuscles: ['quadriceps', 'glutes', 'shoulders', 'core', 'calves'] },
          ]
        },
        strength_5x5: {
          name: 'StrongLifts 5x5',
          description: 'Simple strength program focusing on compound lifts',
          days: [
            { name: 'Workout A', specificExercises: ['Barbell Squat', 'Barbell Bench Press', 'Barbell Row'] },
            { name: 'Workout B', specificExercises: ['Barbell Squat', 'Overhead Press', 'Deadlift'] },
          ]
        }
      };

      const templateConfig = TEMPLATE_STRUCTURES[template];
      if (!templateConfig) {
        return res.status(400).json({ error: "Invalid template type" });
      }

      // Get all exercises for mapping
      const allExercises = await storage.getExercises();

      // Build days with exercises
      const routineDays: { name: string; exercises: { exerciseId: string; sets: number; repsMin: number; repsMax: number; restSeconds: number; rpeTarget: number }[] }[] = [];

      for (const dayConfig of templateConfig.days) {
        const dayExercises: { exerciseId: string; sets: number; repsMin: number; repsMax: number; restSeconds: number; rpeTarget: number }[] = [];

        if (dayConfig.specificExercises) {
          // Match specific exercises by name
          for (const exerciseName of dayConfig.specificExercises) {
            const exercise = allExercises.find(e => e.name.toLowerCase().includes(exerciseName.toLowerCase()));
            if (exercise) {
              dayExercises.push({
                exerciseId: exercise.id,
                sets: template === 'strength_5x5' ? 5 : 3,
                repsMin: template === 'strength_5x5' ? 5 : 8,
                repsMax: template === 'strength_5x5' ? 5 : 12,
                restSeconds: template === 'strength_5x5' ? 180 : 90,
                rpeTarget: 7.5
              });
            }
          }
        } else if (dayConfig.targetMuscles) {
          // Find exercises matching target muscles
          for (const muscle of dayConfig.targetMuscles) {
            const matchingExercises = allExercises.filter(e => 
              e.muscleTarget?.toLowerCase() === muscle.toLowerCase()
            ).slice(0, 2); // Take up to 2 exercises per muscle group

            for (const exercise of matchingExercises) {
              if (!dayExercises.find(de => de.exerciseId === exercise.id)) {
                dayExercises.push({
                  exerciseId: exercise.id,
                  sets: 3,
                  repsMin: 8,
                  repsMax: 12,
                  restSeconds: 90,
                  rpeTarget: 7
                });
              }
            }
          }
        }

        routineDays.push({
          name: dayConfig.name,
          exercises: dayExercises.slice(0, 6) // Limit to 6 exercises per day
        });
      }

      // Create the routine
      const routine = await storage.createRoutine({
        userId,
        name: templateConfig.name,
        description: templateConfig.description,
        splitType: template,
        trainingDaysPerWeek: templateConfig.days.length,
        days: routineDays
      });

      // Activate if requested
      if (activateAfterCreate && routine) {
        await storage.setActiveRoutine(userId, routine.id);
      }

      res.json(routine);
    } catch (error) {
      console.error("Create routine from template error:", error);
      res.status(500).json({ error: "Failed to create routine from template" });
    }
  });

  // Delete routine (soft delete)
  app.delete("/api/user-routines/:userId/:routineId", async (req, res) => {
    try {
      const success = await storage.deleteRoutine(req.params.userId, req.params.routineId);
      if (!success) {
        return res.status(404).json({ error: "Routine not found or not owned by user" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Delete routine error:", error);
      res.status(500).json({ error: "Failed to delete routine" });
    }
  });

  // Get routine activation history
  app.get("/api/user-routines/history/:userId", async (req, res) => {
    try {
      const history = await storage.getRoutineActivationHistory(req.params.userId);
      res.json(history);
    } catch (error) {
      console.error("Get routine history error:", error);
      res.status(500).json({ error: "Failed to get routine history" });
    }
  });

  // Pat AI - Generate Routine from Favorites with natural language
  app.post("/api/pat/generate-routine", async (req, res) => {
    try {
      const { userId, request, userProfile } = req.body;
      
      if (!userId || !request) {
        return res.status(400).json({ error: "User ID and request required" });
      }

      // Get user's favorite exercises
      const favoriteIds = await storage.getUserFavoriteExerciseIds(userId);
      const allExercises = await storage.getExercises();
      
      // Filter to only favorited exercises, or use all if no favorites
      const exercisesToUse = favoriteIds.length > 0 
        ? allExercises.filter(e => favoriteIds.includes(e.id))
        : allExercises;

      if (exercisesToUse.length === 0) {
        return res.status(400).json({ 
          error: "No exercises available. Please favorite some exercises in the Library first." 
        });
      }

      // Group exercises by muscle target for better routine building
      const exercisesByMuscle: Record<string, typeof exercisesToUse> = {};
      for (const exercise of exercisesToUse) {
        const muscle = exercise.muscleTarget;
        if (!exercisesByMuscle[muscle]) {
          exercisesByMuscle[muscle] = [];
        }
        exercisesByMuscle[muscle].push(exercise);
      }

      const response = await getPatResponse(
        `Build a workout routine based on this request: "${request}"
        
User has ${favoriteIds.length > 0 ? `${favoriteIds.length} favorite exercises` : 'no favorites set, using full library'}.

Available exercises by muscle group:
${Object.entries(exercisesByMuscle).map(([muscle, exs]) => 
  `${muscle}: ${exs.map(e => `${e.name} (${e.equipment})`).join(', ')}`
).join('\n')}

User profile: ${JSON.stringify(userProfile || {})}

IMPORTANT: You MUST respond with ONLY valid JSON (no markdown, no code blocks, no explanation text).
Generate a complete routine with this exact structure:
{
  "name": "Routine name based on the request",
  "description": "Brief description of the routine",
  "daysPerWeek": number of training days,
  "weeklySchedule": [
    {
      "dayOfWeek": "Day name (e.g., Tuesday)",
      "focus": "Muscle focus (e.g., Push, Pull, Legs)",
      "exercises": [
        {
          "exerciseId": "exact exercise ID from the list",
          "exerciseName": "exercise name",
          "sets": number of sets,
          "reps": "rep range like 8-12",
          "restSeconds": rest between sets,
          "notes": "optional coaching notes"
        }
      ]
    }
  ],
  "patNotes": "Overall coaching notes about the routine"
}

Use ONLY exercises from the available list above. Match the exact exercise IDs.`,
        { 
          currentExercise: "routine_builder",
          availableExercises: exercisesToUse.map(e => ({ id: e.id, name: e.name, muscleTarget: e.muscleTarget }))
        }
      );

      // Parse the routine from Pat's response
      let routineData;
      try {
        // Try to extract JSON from the response
        const jsonMatch = response.message.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          routineData = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("No JSON found in response");
        }
      } catch (parseError) {
        console.error("Failed to parse routine JSON:", parseError);
        return res.status(500).json({ 
          error: "Failed to parse routine. Please try again.",
          patMessage: response.message
        });
      }

      // Save the routine to the database
      const savedRoutine = await storage.createGeneratedRoutine({
        userId,
        name: routineData.name || "Custom Routine",
        description: routineData.description,
        daysPerWeek: routineData.daysPerWeek || routineData.weeklySchedule?.length || 4,
        weeklySchedule: routineData.weeklySchedule || [],
        isActive: true,
        patNotes: routineData.patNotes,
      });

      res.json({
        routine: savedRoutine,
        patMessage: `I've created your "${savedRoutine.name}" routine with ${savedRoutine.daysPerWeek} training days! ${routineData.patNotes || ''}`,
        usedFavorites: favoriteIds.length > 0,
        exercisesUsed: exercisesToUse.length,
      });
    } catch (error) {
      console.error("Routine generation error:", error);
      res.status(500).json({ error: "Failed to generate routine" });
    }
  });

  // Cardio sessions routes
  app.get("/api/cardio-sessions", async (req, res) => {
    try {
      const { userId } = req.query;
      if (!userId || typeof userId !== "string") {
        return res.status(400).json({ error: "User ID required" });
      }
      const sessions = await storage.getCardioSessions(userId);
      res.json(sessions);
    } catch (error) {
      console.error("Get cardio sessions error:", error);
      res.status(500).json({ error: "Failed to get cardio sessions" });
    }
  });

  app.post("/api/cardio-sessions", async (req, res) => {
    try {
      const { userId, exerciseId, durationSeconds, distanceMeters, caloriesBurned, avgHeartRate, notes, sessionId } = req.body;
      
      if (!userId || !exerciseId || !durationSeconds) {
        return res.status(400).json({ error: "User ID, exercise ID, and duration required" });
      }

      const now = new Date();
      const startedAt = new Date(now.getTime() - (durationSeconds * 1000));

      const cardioSession = await storage.createCardioSession({
        userId,
        exerciseId,
        startedAt,
        endedAt: now,
        durationSeconds,
        distanceMeters: distanceMeters || null,
        caloriesBurned: caloriesBurned || null,
        avgHeartRate: avgHeartRate || null,
        notes: notes || null,
        sessionId: sessionId || null,
        source: "manual",
      });

      res.json(cardioSession);
    } catch (error) {
      console.error("Create cardio session error:", error);
      res.status(500).json({ error: "Failed to create cardio session" });
    }
  });

  app.delete("/api/cardio-sessions/:id", async (req, res) => {
    try {
      await storage.deleteCardioSession(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete cardio session error:", error);
      res.status(500).json({ error: "Failed to delete cardio session" });
    }
  });

  app.get("/api/cardio-stats/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const sessions = await storage.getCardioSessions(userId);
      
      const totalSessions = sessions.length;
      const totalDurationSeconds = sessions.reduce((sum, s) => sum + (s.durationSeconds || 0), 0);
      const totalCalories = sessions.reduce((sum, s) => sum + (s.caloriesBurned || 0), 0);
      const totalDistanceMeters = sessions.reduce((sum, s) => sum + (s.distanceMeters || 0), 0);
      
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      const thisWeekSessions = sessions.filter(s => new Date(s.startedAt) >= weekAgo);
      const weekDurationSeconds = thisWeekSessions.reduce((sum, s) => sum + (s.durationSeconds || 0), 0);
      const weekCalories = thisWeekSessions.reduce((sum, s) => sum + (s.caloriesBurned || 0), 0);
      
      res.json({
        totalSessions,
        totalDurationMinutes: Math.round(totalDurationSeconds / 60),
        totalCalories,
        totalDistanceKm: Math.round(totalDistanceMeters / 100) / 10,
        weekSessions: thisWeekSessions.length,
        weekDurationMinutes: Math.round(weekDurationSeconds / 60),
        weekCalories,
      });
    } catch (error) {
      console.error("Get cardio stats error:", error);
      res.status(500).json({ error: "Failed to get cardio stats" });
    }
  });

  app.post("/api/healthkit/import", async (req, res) => {
    try {
      const { userId, workouts } = req.body;
      
      if (!userId || !workouts || !Array.isArray(workouts)) {
        return res.status(400).json({ error: "User ID and workouts array required" });
      }

      const imported: any[] = [];
      const skipped: string[] = [];

      for (const workout of workouts) {
        const { sourceWorkoutId, exerciseId, startedAt, endedAt, durationSeconds, distanceMeters, caloriesBurned, avgHeartRate, maxHeartRate } = workout;
        
        if (!sourceWorkoutId || !startedAt || !endedAt || !durationSeconds) {
          skipped.push(sourceWorkoutId || "unknown");
          continue;
        }

        const existing = await storage.getCardioSessionBySourceId(userId, sourceWorkoutId);
        if (existing) {
          skipped.push(sourceWorkoutId);
          continue;
        }

        const session = await storage.createCardioSession({
          userId,
          exerciseId: exerciseId || null,
          startedAt: new Date(startedAt),
          endedAt: new Date(endedAt),
          durationSeconds,
          distanceMeters: distanceMeters || null,
          caloriesBurned: caloriesBurned || null,
          avgHeartRate: avgHeartRate || null,
          maxHeartRate: maxHeartRate || null,
          source: "healthkit",
          sourceWorkoutId,
        });
        imported.push(session);
      }

      res.json({
        success: true,
        imported: imported.length,
        skipped: skipped.length,
        sessions: imported,
      });
    } catch (error) {
      console.error("HealthKit import error:", error);
      res.status(500).json({ error: "Failed to import HealthKit workouts" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
