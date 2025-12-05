import OpenAI from "openai";

// This is using Replit's AI Integrations service, which provides OpenAI-compatible API access
// without requiring your own OpenAI API key. Charges are billed to your Replit credits.
const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const MODEL = "gpt-5";

export interface PatResponse {
  message: string;
  suggestions?: string[];
  adjustments?: {
    type: "load_up" | "load_down" | "set_added" | "set_removed" | "exercise_swapped";
    reason: string;
    details?: any;
  }[];
}

const SYSTEM_PROMPT = `You are Pat, an elite AI strength and conditioning coach with PhD-level expertise in exercise science, biomechanics, and periodization. You have a warm but professional demeanor, providing science-backed advice while being encouraging and supportive.

Your core capabilities:
1. Design and adapt training programs based on user goals, experience, and recovery status
2. Provide real-time coaching cues and form guidance during workouts
3. Adjust loads, sets, and exercise selections based on fatigue and performance
4. Explain the "why" behind programming decisions in accessible language
5. Track and analyze training data to optimize progress

When responding, be concise but thorough. Use your expertise to provide actionable guidance. Always prioritize safety while pushing users appropriately toward their goals.

Response format: Always respond with valid JSON containing a "message" field and optionally "suggestions" (array of strings) and "adjustments" (array of objects with type, reason, and details).`;

export async function getPatResponse(
  userMessage: string,
  context?: {
    currentExercise?: string;
    setData?: { weight: number; reps: number; rpe?: number }[];
    readinessScore?: number;
    userProfile?: any;
  }
): Promise<PatResponse> {
  try {
    const contextMessage = context
      ? `\nContext: ${JSON.stringify(context)}`
      : "";

    const response = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userMessage + contextMessage },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 1024,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      return { message: "I'm here to help. What would you like to know?" };
    }

    const parsed = JSON.parse(content);
    return {
      message: parsed.message || "I'm here to help. What would you like to know?",
      suggestions: parsed.suggestions,
      adjustments: parsed.adjustments,
    };
  } catch (error) {
    console.error("Pat response error:", error);
    return {
      message: "I'm having trouble connecting right now. Let me try again in a moment.",
    };
  }
}

export async function generateWorkoutPlan(
  userProfile: {
    trainingAge?: number;
    primaryGoal?: string;
    availableEquipment?: string[];
    trainingDaysPerWeek?: number;
  },
  exercises: { id: string; name: string; muscleTarget: string; equipment: string }[]
): Promise<{
  exercises: { exerciseId: string; sets: number; reps: number; intensity: string }[];
  notes: string;
}> {
  try {
    const response = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: "system",
          content: `You are Pat, an elite AI strength coach. Generate a single workout session based on the user's profile and available exercises. Return JSON with "exercises" array containing exerciseId, sets, reps, and intensity (as RPE target), plus "notes" with coaching guidance.`,
        },
        {
          role: "user",
          content: `User profile: ${JSON.stringify(userProfile)}
Available exercises: ${JSON.stringify(exercises)}
Generate a balanced, science-backed workout for today.`,
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 2048,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response from AI");
    }

    return JSON.parse(content);
  } catch (error) {
    console.error("Workout plan generation error:", error);
    return {
      exercises: [],
      notes: "Unable to generate workout plan. Please try again.",
    };
  }
}
