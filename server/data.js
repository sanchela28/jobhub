import { UserData } from './models.js';

// GET /api/data — return the signed-in user's synced blob.
export async function getData(req, res) {
  try {
    let doc = await UserData.findOne({ userId: req.userId });
    if (!doc) doc = await UserData.create({ userId: req.userId });
    return res.json({
      tracker: doc.tracker || {},
      savedSearch: doc.savedSearch || null,
      hidden: doc.hidden || [],
      skills: doc.skills || [],
      resumeText: doc.resumeText || '',
      updatedAt: doc.updatedAt,
    });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}

// PUT /api/data — overwrite the user's synced blob with what the client sends.
// Only the fields present in the body are updated.
export async function putData(req, res) {
  try {
    const update = {};
    if ('tracker' in req.body) update.tracker = req.body.tracker;
    if ('savedSearch' in req.body) update.savedSearch = req.body.savedSearch;
    if ('hidden' in req.body) update.hidden = Array.isArray(req.body.hidden) ? req.body.hidden : [];
    if ('skills' in req.body) update.skills = Array.isArray(req.body.skills) ? req.body.skills : [];
    if ('resumeText' in req.body) update.resumeText = typeof req.body.resumeText === 'string' ? req.body.resumeText.slice(0, 50000) : '';

    const doc = await UserData.findOneAndUpdate(
      { userId: req.userId },
      { $set: update },
      { new: true, upsert: true }
    );
    return res.json({ ok: true, updatedAt: doc.updatedAt });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
