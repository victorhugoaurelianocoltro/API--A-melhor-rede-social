import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IPin extends Document {
  title: string;
  description?: string;
  imageUrl: string;
  owner: Types.ObjectId;
  board: Types.ObjectId;
  tags?: string[];
}

const PinSchema = new Schema<IPin>(
  {
    title: { type: String, required: true },
    description: { type: String },
    imageUrl: { type: String, required: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    board: { type: Schema.Types.ObjectId, ref: 'Board', required: true },
    tags: [{ type: String }],
  },
  { timestamps: true }
);

export const Pin = mongoose.model<IPin>('Pin', PinSchema);
