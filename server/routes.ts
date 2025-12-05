import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { storage } from "./storage";
import { getPatResponse, generateWorkoutPlan } from "./openai";
import { insertUserSchema, insertSessionSchema, insertExerciseSetSchema, insertReadinessScoreSchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth routes
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email required" });
      }

      let user = await storage.getUserByEmail(email);
      if (!user) {
        user = await storage.createUser({ email });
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
      const stats = await storage.getGamificationStats(req.params.userId);
      res.json(stats || { totalVolumeKg: 0, sessionsCompleted: 0, streakDays: 0, xpPoints: 0 });
    } catch (error) {
      res.status(500).json({ error: "Failed to get gamification stats" });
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

  const httpServer = createServer(app);
  return httpServer;
}
