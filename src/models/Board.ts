import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IBoard extends Document {
  title: string;
  description?: string;
  owner: Types.ObjectId;
}

const BoardSchema = new Schema<IBoard>(
  {
    title: { type: String, required: true },
    description: { type: String },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const Board = mongoose.model<IBoard>('Board', BoardSchema);
