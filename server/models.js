import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);

// One synced blob per user: the same four pieces the client kept in localStorage.
const userDataSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    tracker: { type: mongoose.Schema.Types.Mixed, default: {} },      // { [jobId]: {job, status, date} }
    savedSearch: { type: mongoose.Schema.Types.Mixed, default: null }, // { keywords, exp, locationsText, cities }
    hidden: { type: [String], default: [] },                          // hidden job ids
    skills: { type: [String], default: [] },
    resumeText: { type: String, default: '' },                        // for match scoring + interview prep
  },
  { timestamps: true }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);
export const UserData = mongoose.models.UserData || mongoose.model('UserData', userDataSchema);
