import { storage } from "./storage";
import type { InsertExercise } from "@shared/schema";

const EXERCISE_LIBRARY: InsertExercise[] = [
  // CHEST EXERCISES
  { name: "Barbell Bench Press", muscleTarget: "Chest", movementPattern: "Horizontal Push", equipment: "Barbell", isUnilateral: false },
  { name: "Incline Barbell Press", muscleTarget: "Chest", movementPattern: "Incline Push", equipment: "Barbell", isUnilateral: false },
  { name: "Decline Barbell Press", muscleTarget: "Chest", movementPattern: "Decline Push", equipment: "Barbell", isUnilateral: false },
  { name: "Dumbbell Bench Press", muscleTarget: "Chest", movementPattern: "Horizontal Push", equipment: "Dumbbell", isUnilateral: false },
  { name: "Incline Dumbbell Press", muscleTarget: "Chest", movementPattern: "Incline Push", equipment: "Dumbbell", isUnilateral: false },
  { name: "Dumbbell Fly", muscleTarget: "Chest", movementPattern: "Chest Fly", equipment: "Dumbbell", isUnilateral: false },
  { name: "Cable Fly", muscleTarget: "Chest", movementPattern: "Chest Fly", equipment: "Cable", isUnilateral: false },
  { name: "Low-to-High Cable Fly", muscleTarget: "Chest", movementPattern: "Incline Fly", equipment: "Cable", isUnilateral: false },
  { name: "High-to-Low Cable Fly", muscleTarget: "Chest", movementPattern: "Decline Fly", equipment: "Cable", isUnilateral: false },
  { name: "Chest Dip", muscleTarget: "Chest", movementPattern: "Dip", equipment: "Bodyweight", isUnilateral: false },
  { name: "Push-Up", muscleTarget: "Chest", movementPattern: "Horizontal Push", equipment: "Bodyweight", isUnilateral: false },
  { name: "Machine Chest Press", muscleTarget: "Chest", movementPattern: "Horizontal Push", equipment: "Machine", isUnilateral: false },
  { name: "Pec Deck Machine", muscleTarget: "Chest", movementPattern: "Chest Fly", equipment: "Machine", isUnilateral: false },

  // BACK EXERCISES
  { name: "Barbell Row", muscleTarget: "Back", movementPattern: "Horizontal Pull", equipment: "Barbell", isUnilateral: false },
  { name: "Pendlay Row", muscleTarget: "Back", movementPattern: "Horizontal Pull", equipment: "Barbell", isUnilateral: false },
  { name: "Dumbbell Row", muscleTarget: "Back", movementPattern: "Horizontal Pull", equipment: "Dumbbell", isUnilateral: true },
  { name: "Seated Cable Row", muscleTarget: "Back", movementPattern: "Horizontal Pull", equipment: "Cable", isUnilateral: false },
  { name: "T-Bar Row", muscleTarget: "Back", movementPattern: "Horizontal Pull", equipment: "Barbell", isUnilateral: false },
  { name: "Pull-Up", muscleTarget: "Back", movementPattern: "Vertical Pull", equipment: "Bodyweight", isUnilateral: false },
  { name: "Chin-Up", muscleTarget: "Back", movementPattern: "Vertical Pull", equipment: "Bodyweight", isUnilateral: false },
  { name: "Lat Pulldown", muscleTarget: "Back", movementPattern: "Vertical Pull", equipment: "Cable", isUnilateral: false },
  { name: "Wide Grip Lat Pulldown", muscleTarget: "Back", movementPattern: "Vertical Pull", equipment: "Cable", isUnilateral: false },
  { name: "Close Grip Lat Pulldown", muscleTarget: "Back", movementPattern: "Vertical Pull", equipment: "Cable", isUnilateral: false },
  { name: "Straight Arm Pulldown", muscleTarget: "Back", movementPattern: "Pullover", equipment: "Cable", isUnilateral: false },
  { name: "Face Pull", muscleTarget: "Back", movementPattern: "Horizontal Pull", equipment: "Cable", isUnilateral: false },
  { name: "Machine Row", muscleTarget: "Back", movementPattern: "Horizontal Pull", equipment: "Machine", isUnilateral: false },
  { name: "Meadows Row", muscleTarget: "Back", movementPattern: "Horizontal Pull", equipment: "Barbell", isUnilateral: true },

  // SHOULDER EXERCISES
  { name: "Overhead Press", muscleTarget: "Shoulders", movementPattern: "Vertical Push", equipment: "Barbell", isUnilateral: false },
  { name: "Seated Dumbbell Press", muscleTarget: "Shoulders", movementPattern: "Vertical Push", equipment: "Dumbbell", isUnilateral: false },
  { name: "Arnold Press", muscleTarget: "Shoulders", movementPattern: "Vertical Push", equipment: "Dumbbell", isUnilateral: false },
  { name: "Lateral Raise", muscleTarget: "Shoulders", movementPattern: "Abduction", equipment: "Dumbbell", isUnilateral: false },
  { name: "Cable Lateral Raise", muscleTarget: "Shoulders", movementPattern: "Abduction", equipment: "Cable", isUnilateral: true },
  { name: "Front Raise", muscleTarget: "Shoulders", movementPattern: "Flexion", equipment: "Dumbbell", isUnilateral: false },
  { name: "Rear Delt Fly", muscleTarget: "Shoulders", movementPattern: "Horizontal Abduction", equipment: "Dumbbell", isUnilateral: false },
  { name: "Reverse Pec Deck", muscleTarget: "Shoulders", movementPattern: "Horizontal Abduction", equipment: "Machine", isUnilateral: false },
  { name: "Upright Row", muscleTarget: "Shoulders", movementPattern: "Upright Pull", equipment: "Barbell", isUnilateral: false },
  { name: "Machine Shoulder Press", muscleTarget: "Shoulders", movementPattern: "Vertical Push", equipment: "Machine", isUnilateral: false },
  { name: "Push Press", muscleTarget: "Shoulders", movementPattern: "Vertical Push", equipment: "Barbell", isUnilateral: false },

  // LEGS - QUADS
  { name: "Barbell Back Squat", muscleTarget: "Legs", movementPattern: "Squat", equipment: "Barbell", isUnilateral: false },
  { name: "Front Squat", muscleTarget: "Legs", movementPattern: "Squat", equipment: "Barbell", isUnilateral: false },
  { name: "Goblet Squat", muscleTarget: "Legs", movementPattern: "Squat", equipment: "Dumbbell", isUnilateral: false },
  { name: "Leg Press", muscleTarget: "Legs", movementPattern: "Leg Press", equipment: "Machine", isUnilateral: false },
  { name: "Hack Squat", muscleTarget: "Legs", movementPattern: "Squat", equipment: "Machine", isUnilateral: false },
  { name: "Leg Extension", muscleTarget: "Legs", movementPattern: "Knee Extension", equipment: "Machine", isUnilateral: false },
  { name: "Walking Lunge", muscleTarget: "Legs", movementPattern: "Lunge", equipment: "Dumbbell", isUnilateral: true },
  { name: "Bulgarian Split Squat", muscleTarget: "Legs", movementPattern: "Lunge", equipment: "Dumbbell", isUnilateral: true },
  { name: "Step Up", muscleTarget: "Legs", movementPattern: "Step Up", equipment: "Dumbbell", isUnilateral: true },

  // LEGS - HAMSTRINGS/GLUTES
  { name: "Romanian Deadlift", muscleTarget: "Legs", movementPattern: "Hip Hinge", equipment: "Barbell", isUnilateral: false },
  { name: "Stiff Leg Deadlift", muscleTarget: "Legs", movementPattern: "Hip Hinge", equipment: "Barbell", isUnilateral: false },
  { name: "Dumbbell Romanian Deadlift", muscleTarget: "Legs", movementPattern: "Hip Hinge", equipment: "Dumbbell", isUnilateral: false },
  { name: "Lying Leg Curl", muscleTarget: "Legs", movementPattern: "Knee Flexion", equipment: "Machine", isUnilateral: false },
  { name: "Seated Leg Curl", muscleTarget: "Legs", movementPattern: "Knee Flexion", equipment: "Machine", isUnilateral: false },
  { name: "Hip Thrust", muscleTarget: "Legs", movementPattern: "Hip Extension", equipment: "Barbell", isUnilateral: false },
  { name: "Glute Bridge", muscleTarget: "Legs", movementPattern: "Hip Extension", equipment: "Bodyweight", isUnilateral: false },
  { name: "Cable Pull Through", muscleTarget: "Legs", movementPattern: "Hip Hinge", equipment: "Cable", isUnilateral: false },
  { name: "Good Morning", muscleTarget: "Legs", movementPattern: "Hip Hinge", equipment: "Barbell", isUnilateral: false },
  { name: "Nordic Hamstring Curl", muscleTarget: "Legs", movementPattern: "Knee Flexion", equipment: "Bodyweight", isUnilateral: false },

  // LEGS - CALVES
  { name: "Standing Calf Raise", muscleTarget: "Legs", movementPattern: "Ankle Extension", equipment: "Machine", isUnilateral: false },
  { name: "Seated Calf Raise", muscleTarget: "Legs", movementPattern: "Ankle Extension", equipment: "Machine", isUnilateral: false },
  { name: "Dumbbell Calf Raise", muscleTarget: "Legs", movementPattern: "Ankle Extension", equipment: "Dumbbell", isUnilateral: false },

  // ARMS - BICEPS
  { name: "Barbell Curl", muscleTarget: "Arms", movementPattern: "Elbow Flexion", equipment: "Barbell", isUnilateral: false },
  { name: "EZ Bar Curl", muscleTarget: "Arms", movementPattern: "Elbow Flexion", equipment: "Barbell", isUnilateral: false },
  { name: "Dumbbell Curl", muscleTarget: "Arms", movementPattern: "Elbow Flexion", equipment: "Dumbbell", isUnilateral: false },
  { name: "Hammer Curl", muscleTarget: "Arms", movementPattern: "Elbow Flexion", equipment: "Dumbbell", isUnilateral: false },
  { name: "Incline Dumbbell Curl", muscleTarget: "Arms", movementPattern: "Elbow Flexion", equipment: "Dumbbell", isUnilateral: false },
  { name: "Preacher Curl", muscleTarget: "Arms", movementPattern: "Elbow Flexion", equipment: "Barbell", isUnilateral: false },
  { name: "Cable Curl", muscleTarget: "Arms", movementPattern: "Elbow Flexion", equipment: "Cable", isUnilateral: false },
  { name: "Concentration Curl", muscleTarget: "Arms", movementPattern: "Elbow Flexion", equipment: "Dumbbell", isUnilateral: true },
  { name: "Spider Curl", muscleTarget: "Arms", movementPattern: "Elbow Flexion", equipment: "Dumbbell", isUnilateral: false },

  // ARMS - TRICEPS
  { name: "Tricep Pushdown", muscleTarget: "Arms", movementPattern: "Elbow Extension", equipment: "Cable", isUnilateral: false },
  { name: "Rope Pushdown", muscleTarget: "Arms", movementPattern: "Elbow Extension", equipment: "Cable", isUnilateral: false },
  { name: "Overhead Tricep Extension", muscleTarget: "Arms", movementPattern: "Elbow Extension", equipment: "Dumbbell", isUnilateral: false },
  { name: "Cable Overhead Extension", muscleTarget: "Arms", movementPattern: "Elbow Extension", equipment: "Cable", isUnilateral: false },
  { name: "Skull Crusher", muscleTarget: "Arms", movementPattern: "Elbow Extension", equipment: "Barbell", isUnilateral: false },
  { name: "Close Grip Bench Press", muscleTarget: "Arms", movementPattern: "Horizontal Push", equipment: "Barbell", isUnilateral: false },
  { name: "Dumbbell Kickback", muscleTarget: "Arms", movementPattern: "Elbow Extension", equipment: "Dumbbell", isUnilateral: true },
  { name: "Tricep Dip", muscleTarget: "Arms", movementPattern: "Dip", equipment: "Bodyweight", isUnilateral: false },
  { name: "Diamond Push-Up", muscleTarget: "Arms", movementPattern: "Horizontal Push", equipment: "Bodyweight", isUnilateral: false },

  // CORE EXERCISES
  { name: "Plank", muscleTarget: "Core", movementPattern: "Anti-Extension", equipment: "Bodyweight", isUnilateral: false },
  { name: "Side Plank", muscleTarget: "Core", movementPattern: "Anti-Lateral Flexion", equipment: "Bodyweight", isUnilateral: true },
  { name: "Ab Wheel Rollout", muscleTarget: "Core", movementPattern: "Anti-Extension", equipment: "Bodyweight", isUnilateral: false },
  { name: "Hanging Leg Raise", muscleTarget: "Core", movementPattern: "Flexion", equipment: "Bodyweight", isUnilateral: false },
  { name: "Cable Crunch", muscleTarget: "Core", movementPattern: "Flexion", equipment: "Cable", isUnilateral: false },
  { name: "Russian Twist", muscleTarget: "Core", movementPattern: "Rotation", equipment: "Dumbbell", isUnilateral: false },
  { name: "Pallof Press", muscleTarget: "Core", movementPattern: "Anti-Rotation", equipment: "Cable", isUnilateral: false },
  { name: "Dead Bug", muscleTarget: "Core", movementPattern: "Anti-Extension", equipment: "Bodyweight", isUnilateral: false },
  { name: "Bird Dog", muscleTarget: "Core", movementPattern: "Anti-Extension", equipment: "Bodyweight", isUnilateral: true },
  { name: "Bicycle Crunch", muscleTarget: "Core", movementPattern: "Flexion with Rotation", equipment: "Bodyweight", isUnilateral: false },
  { name: "Decline Sit-Up", muscleTarget: "Core", movementPattern: "Flexion", equipment: "Bodyweight", isUnilateral: false },
  { name: "V-Up", muscleTarget: "Core", movementPattern: "Flexion", equipment: "Bodyweight", isUnilateral: false },

  // COMPOUND/FULL BODY
  { name: "Conventional Deadlift", muscleTarget: "Back", movementPattern: "Hip Hinge", equipment: "Barbell", isUnilateral: false },
  { name: "Sumo Deadlift", muscleTarget: "Legs", movementPattern: "Hip Hinge", equipment: "Barbell", isUnilateral: false },
  { name: "Trap Bar Deadlift", muscleTarget: "Legs", movementPattern: "Hip Hinge", equipment: "Barbell", isUnilateral: false },
  { name: "Power Clean", muscleTarget: "Legs", movementPattern: "Olympic Lift", equipment: "Barbell", isUnilateral: false },
  { name: "Hang Clean", muscleTarget: "Legs", movementPattern: "Olympic Lift", equipment: "Barbell", isUnilateral: false },
  { name: "Thruster", muscleTarget: "Legs", movementPattern: "Squat to Press", equipment: "Barbell", isUnilateral: false },
  { name: "Farmers Walk", muscleTarget: "Core", movementPattern: "Carry", equipment: "Dumbbell", isUnilateral: false },
  { name: "Kettlebell Swing", muscleTarget: "Legs", movementPattern: "Hip Hinge", equipment: "Kettlebell", isUnilateral: false },
  { name: "Turkish Get Up", muscleTarget: "Core", movementPattern: "Complex", equipment: "Kettlebell", isUnilateral: true },
];

export async function seedExerciseLibrary(): Promise<{ seeded: number; skipped: number }> {
  const existingExercises = await storage.getExercises();
  const existingNames = new Set(existingExercises.map((e) => e.name.toLowerCase()));

  let seeded = 0;
  let skipped = 0;

  for (const exercise of EXERCISE_LIBRARY) {
    if (existingNames.has(exercise.name.toLowerCase())) {
      skipped++;
      continue;
    }
    await storage.createExercise(exercise);
    seeded++;
  }

  return { seeded, skipped };
}
