import { z } from "zod";

export const PalmDirectionSchema = z.enum([
  "hampalmu",
  "hampalmur",
  "hampalmr",
  "hampalmdr",
  "hampalmd",
  "hampalmdl",
  "hampalml",
  "hampalmul",
]);

export const HandshapeSpecSchema = z.object({
  cm_code: z.string().min(1),
  hamnosys_base: z.string().min(1),
  modifiers: z.array(z.string()).default([]),
});

export const HandOrientationSchema = z.object({
  extended_finger_dir: z.string().min(1),
  palm_dir: PalmDirectionSchema,
});

export const HandArticulationSchema = z.object({
  handshape_start: HandshapeSpecSchema,
  handshape_end: HandshapeSpecSchema.optional(),
  orientation_start: HandOrientationSchema,
  orientation_end: HandOrientationSchema.optional(),
  role: z.enum(["active", "passive"]).default("active"),
});

export const LocationSpecSchema = z.object({
  body_anchor: z.string().min(1),
  contact: z.enum(["none", "close", "touch", "brush", "grasp"]).default("none"),
  side: z.enum(["center", "ipsilateral", "contralateral"]).default("center"),
});

export const MovementAtomSchema = z.object({
  type: z.enum(["straight", "curved", "circular", "zigzag", "fingerplay", "wrist_twist", "hold"]),
  direction: z.string().min(1),
  size: z.enum(["small", "medium", "large"]).default("medium"),
  repeat: z.number().int().min(1).max(10).default(1),
  speed: z.enum(["slow", "normal", "fast"]).default("normal"),
});

export const MovementGroupSchema = z.object({
  composition: z.enum(["sequential", "simultaneous"]).default("sequential"),
  actions: z.array(MovementAtomSchema).min(1),
});

export const NonManualFeaturesSchema = z.object({
  eyebrows: z.enum(["neutral", "raised", "furrowed"]).default("neutral"),
  eyes: z.enum(["neutral", "wide", "squint", "closed"]).default("neutral"),
  eye_gaze: z.enum(["front", "hands", "left", "right", "up", "down"]).default("front"),
  cheeks: z.enum(["neutral", "puffed", "sucked"]).default("neutral"),
  shoulders: z.enum(["neutral", "raised", "shrug"]).default("neutral"),
  body_lean: z.enum(["neutral", "forward", "backward", "left", "right"]).default("neutral"),
  head_movement: z
    .enum(["none", "nod_slight", "nod", "shake", "tilt_left", "tilt_right"])
    .default("none"),
  mouth_gesture: z.string().nullable().default(null),
  mouthing_sampa: z.string().nullable().default(null),
});

export const PhonologySegmentSchema = z.object({
  dominant_hand: HandArticulationSchema,
  non_dominant_hand: HandArticulationSchema.optional(),
  hands_relation: z
    .enum(["none", "apart", "touch", "cross", "above", "below", "behind", "inside"])
    .default("none"),
  location: LocationSpecSchema,
  movement: MovementGroupSchema,
  non_manual: NonManualFeaturesSchema.default({}),
});

export const PhonologyDocumentV1_1Schema = z.object({
  schema_version: z.literal("1.1"),
  gloss: z.string().min(1),
  handedness: z.enum(["one_hand", "two_sym", "two_asym"]),
  symmetry: z.enum(["none", "mirror", "alternating", "parallel"]).default("none"),
  segments: z.array(PhonologySegmentSchema).min(1),
});

export type PhonologyDocumentV1_1 = z.infer<typeof PhonologyDocumentV1_1Schema>;
export type PhonologySegment = z.infer<typeof PhonologySegmentSchema>;
export type NonManualFeatures = z.infer<typeof NonManualFeaturesSchema>;
