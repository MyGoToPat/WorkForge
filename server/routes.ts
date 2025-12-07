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

  const httpServer = createServer(app);
  return httpServer;
}
