import OpenAI from "openai";

// This is using Replit's AI Integrations service, which provides OpenAI-compatible API access
// without requiring your own OpenAI API key. Charges are billed to your Replit credits.
const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

// Use gpt-4o for workout generation as it doesn't require excessive reasoning tokens
const MODEL = "gpt-4o";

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

export interface PeriodizationBlock {
  name: string;
  phase: "hypertrophy" | "strength" | "power" | "deload";
  durationWeeks: number;
  repRanges: string;
  intensityRange: string;
  volumeMultiplier: number;
}

const PERIODIZATION_BLOCKS: PeriodizationBlock[] = [
  {
    name: "Hypertrophy Phase",
    phase: "hypertrophy",
    durationWeeks: 4,
    repRanges: "8-12",
    intensityRange: "RPE 7-8",
    volumeMultiplier: 1.0,
  },
  {
    name: "Strength Phase",
    phase: "strength",
    durationWeeks: 4,
    repRanges: "4-6",
    intensityRange: "RPE 8-9",
    volumeMultiplier: 0.8,
  },
  {
    name: "Power Phase",
    phase: "power",
    durationWeeks: 3,
    repRanges: "2-4",
    intensityRange: "RPE 9-10",
    volumeMultiplier: 0.6,
  },
  {
    name: "Deload",
    phase: "deload",
    durationWeeks: 1,
    repRanges: "8-10",
    intensityRange: "RPE 5-6",
    volumeMultiplier: 0.5,
  },
];

export function getCurrentPeriodizationBlock(weekNumber: number): PeriodizationBlock {
  const cycleLengthWeeks = PERIODIZATION_BLOCKS.reduce((acc, b) => acc + b.durationWeeks, 0);
  const weekInCycle = (weekNumber - 1) % cycleLengthWeeks;
  
  let cumulativeWeeks = 0;
  for (const block of PERIODIZATION_BLOCKS) {
    cumulativeWeeks += block.durationWeeks;
    if (weekInCycle < cumulativeWeeks) {
      return block;
    }
  }
  return PERIODIZATION_BLOCKS[0];
}

export function getPeriodizationPlan(): { blocks: PeriodizationBlock[]; totalWeeks: number } {
  return {
    blocks: PERIODIZATION_BLOCKS,
    totalWeeks: PERIODIZATION_BLOCKS.reduce((acc, b) => acc + b.durationWeeks, 0),
  };
}

export async function generateWorkoutPlan(
  userProfile: {
    trainingAge?: number;
    primaryGoal?: string;
    availableEquipment?: string[];
    trainingDaysPerWeek?: number;
    currentWeek?: number;
  },
  exercises: { id: string; name: string; muscleTarget: string; equipment: string }[]
): Promise<{
  exercises: { exerciseId: string; sets: number; reps: number; intensity: string }[];
  notes: string;
  currentBlock?: PeriodizationBlock;
}> {
  const currentWeek = userProfile.currentWeek || 1;
  const currentBlock = getCurrentPeriodizationBlock(currentWeek);
  
  try {
    console.log("Generating workout with", exercises.length, "exercises available");
    const response = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: "system",
          content: `You are Pat, an elite AI strength coach specializing in periodized training. Generate a workout for the current training block. Return JSON with "exercises" array containing exerciseId, sets, reps, and intensity (as RPE target), plus "notes" with coaching guidance.`,
        },
        {
          role: "user",
          content: `User profile: ${JSON.stringify(userProfile)}
Current training block: ${JSON.stringify(currentBlock)}
Week ${currentWeek} of training
Available exercises: ${JSON.stringify(exercises.slice(0, 20))}
Generate a ${currentBlock.phase} focused workout with rep ranges ${currentBlock.repRanges} and intensity ${currentBlock.intensityRange}. Adjust volume by multiplier ${currentBlock.volumeMultiplier}. Select 4-6 exercises.`,
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 2048,
    });

    console.log("AI response received:", JSON.stringify(response, null, 2).slice(0, 500));
    const content = response.choices[0]?.message?.content;
    if (!content) {
      console.error("No content in response, full response:", JSON.stringify(response));
      throw new Error("No response from AI");
    }

    const parsed = JSON.parse(content);
    return {
      ...parsed,
      currentBlock,
    };
  } catch (error: any) {
    console.error("Workout plan generation error:", error?.message || error);
    console.error("Full error:", JSON.stringify(error, null, 2));
    return {
      exercises: [],
      notes: "Unable to generate workout plan. Please try again.",
      currentBlock,
    };
  }
}
