import mongoose, { Model, Schema } from "mongoose";

/** One counter per key and time window. MongoDB deletes it after the window ends. */
interface IRateLimit {
  _id: string;
  count: number;
  expiresAt: Date;
}

const RateLimitSchema = new Schema<IRateLimit>(
  {
    _id: { type: String, required: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

RateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RateLimit =
  (mongoose.models.RateLimit as Model<IRateLimit>) || mongoose.model<IRateLimit>("RateLimit", RateLimitSchema);

export default RateLimit;
