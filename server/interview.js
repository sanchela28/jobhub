// POST /api/interview/prep — generate interview questions for a specific job.
// Uses Google Gemini when GEMINI_API_KEY is set; otherwise returns a solid
// template built from the skills the job mentions (works with no key / offline).

// ---- lightweight skill detection (server-side, no shared deps) -------------
const SKILL_QUESTIONS = {
  React: [
    'Explain the difference between useMemo, useCallback and React.memo — when does each actually help?',
    'How does React’s reconciliation / virtual DOM decide what to re-render?',
    'How do you prevent unnecessary re-renders in a large component tree?',
  ],
  'Redux Toolkit': ['Why Redux Toolkit over plain Redux? Walk through createSlice and the thunk flow.'],
  Redux: ['When do you reach for global state (Redux) vs local/component state or context?'],
  TypeScript: ['How do generics and utility types (Partial, Pick, Record) help in a React/Node codebase?'],
  JavaScript: [
    'Explain the event loop, microtasks vs macrotasks, and how async/await sits on top of promises.',
    'What are closures, and give a real bug you’ve fixed that involved one.',
  ],
  'Node.js': [
    'How does Node handle concurrency with a single thread? What is the role of the libuv thread pool?',
    'How do you handle unhandled promise rejections and graceful shutdown in production?',
  ],
  'Express.js': ['How does Express middleware ordering work? How do you centralise error handling?'],
  MongoDB: [
    'How do you design indexes for a read-heavy collection, and how do you spot a slow query?',
    'Walk me through an aggregation pipeline you’ve written and why.',
  ],
  Mongoose: ['How do Mongoose schemas, validation and middleware (pre/post hooks) work?'],
  SQL: ['How would you model a many-to-many relationship, and when do you denormalise?'],
  'REST API': ['How do you version a REST API and design consistent error responses?'],
  GraphQL: ['What problems does GraphQL solve over REST, and what are its trade-offs (N+1, caching)?'],
  Microservices: ['How do services communicate, and how do you handle a failure in one of them?'],
  JWT: ['How does JWT auth work end to end? Where do you store the token and why?'],
  Docker: ['Walk me through a multi-stage Dockerfile for a Node app and why you’d use one.'],
  Kubernetes: ['What are pods, deployments and services, and how does a rolling update work?'],
  'CI/CD': ['Describe a CI/CD pipeline you’ve set up — stages, tests, and how you deploy.'],
  AWS: ['Which AWS services have you used, and how would you host a MERN app on AWS?'],
  Azure: ['Which Azure services have you used for hosting or CI/CD?'],
  Jest: ['How do you decide what to unit-test vs integration-test, and how do you mock dependencies?'],
  Angular: ['How do Angular services and dependency injection work? Components vs modules?'],
  'Vue.js': ['How does Vue’s reactivity system work, and how does it compare to React’s model?'],
  'Tailwind CSS': ['What do you like and dislike about utility-first CSS at scale?'],
  'React Native': ['How does React Native bridge to native, and how do you debug performance?'],
  Python: ['Describe something you built in Python and a library you relied on.'],
  Java: ['Describe your Java experience — framework, build tool, and a problem you solved.'],
};

const SKILL_PATTERNS = [
  ['React', /\breact(\.?js)?\b/i],
  ['Redux Toolkit', /\bredux[\s-]?toolkit\b|\brtk\b/i],
  ['Redux', /\bredux\b/i],
  ['TypeScript', /\btypescript\b/i],
  ['JavaScript', /\bjavascript\b|\bes6\b/i],
  ['Node.js', /\bnode(\.?js)?\b/i],
  ['Express.js', /\bexpress(\.?js)?\b/i],
  ['Mongoose', /\bmongoose\b/i],
  ['MongoDB', /\bmongo(db)?\b/i],
  ['SQL', /\bsql\b|postgre|mysql/i],
  ['GraphQL', /\bgraphql\b/i],
  ['REST API', /\brest(ful)?\b/i],
  ['Microservices', /\bmicroservice/i],
  ['JWT', /\bjwt\b|json web token/i],
  ['Docker', /\bdocker\b/i],
  ['Kubernetes', /\bkubernetes\b|\bk8s\b/i],
  ['CI/CD', /\bci\/?cd\b/i],
  ['AWS', /\baws\b/i],
  ['Azure', /\bazure\b/i],
  ['Jest', /\bjest\b|vitest/i],
  ['Angular', /\bangular\b/i],
  ['Vue.js', /\bvue(\.?js)?\b/i],
  ['Tailwind CSS', /\btailwind\b/i],
  ['React Native', /\breact native\b/i],
  ['Python', /\bpython\b/i],
  ['Java', /\bjava\b(?!script)/i],
];

function detect(text) {
  const hay = ` ${String(text || '')} `;
  const out = [];
  for (const [name, re] of SKILL_PATTERNS) if (re.test(hay)) out.push(name);
  return out;
}

const BEHAVIORAL = [
  'Tell me about a challenging bug you diagnosed in production and how you fixed it.',
  'Describe a project you’re proud of. What was your specific contribution?',
  'Tell me about a time you disagreed with a teammate on a technical decision. How was it resolved?',
  'How do you handle a tight deadline when the scope keeps changing?',
  'Walk me through how you’d take a feature from requirement to production.',
];

const TO_ASK = [
  'What does the team’s typical development and release workflow look like?',
  'What are the biggest technical challenges the team is facing right now?',
  'How is code reviewed, and how are testing and quality handled?',
  'What would success in this role look like in the first 3–6 months?',
  'How is the team structured, and who would I work with most closely?',
];

function templatePrep({ title, description, skills }) {
  const jobSkills = detect(`${title} ${description}`);
  const technical = [];
  for (const s of jobSkills) {
    if (SKILL_QUESTIONS[s]) technical.push(...SKILL_QUESTIONS[s]);
  }
  // De-dupe and cap.
  const seen = new Set();
  const tech = technical.filter((q) => !seen.has(q) && seen.add(q)).slice(0, 10);
  if (!tech.length) {
    tech.push(
      'Walk me through your strongest technical project end to end.',
      'How do you decide between two approaches when both would work?',
      'How do you keep code maintainable as a project grows?'
    );
  }

  const tips = [
    `Re-read the "${title}" description and prepare one concrete story for each top skill it lists.`,
    'Use the STAR method (Situation, Task, Action, Result) and quantify results where you can.',
    'Have your own questions ready — it signals genuine interest.',
  ];
  if (Array.isArray(skills) && skills.length) {
    const have = skills.filter((s) => jobSkills.some((j) => j.toLowerCase() === String(s).toLowerCase()));
    if (have.length) tips.unshift(`Lead with your strengths for this role: ${have.slice(0, 6).join(', ')}.`);
  }

  return { technical: tech, behavioral: BEHAVIORAL, toAsk: TO_ASK, tips };
}

// ---- Gemini (optional) -----------------------------------------------------
async function geminiPrep({ title, company, description, skills }) {
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const prompt = `You are an interview coach. For the job below, produce likely interview questions and tips.
Job title: ${title}
Company: ${company || 'N/A'}
Candidate skills: ${(skills || []).join(', ') || 'N/A'}
Job description (may be truncated):
${String(description || '').slice(0, 4000)}

Return ONLY valid minified JSON with exactly these keys, each an array of strings:
{"technical":[6-10 role-specific technical questions],"behavioral":[4-6 behavioral questions],"toAsk":[4-6 smart questions the candidate can ask],"tips":[3-5 concise prep tips tailored to this role]}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.6, responseMimeType: 'application/json' },
    }),
  });
  if (!r.ok) throw new Error(`gemini ${r.status}`);
  const data = await r.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('gemini empty');
  const parsed = JSON.parse(text);
  const arr = (x) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string') : []);
  return {
    technical: arr(parsed.technical),
    behavioral: arr(parsed.behavioral),
    toAsk: arr(parsed.toAsk),
    tips: arr(parsed.tips),
  };
}

export async function interviewPrep(req, res) {
  const { title = '', company = '', description = '', skills = [] } = req.body || {};
  if (!title && !description) {
    return res.status(400).json({ error: 'title or description required' });
  }
  if (process.env.GEMINI_API_KEY) {
    try {
      const ai = await geminiPrep({ title, company, description, skills });
      if (ai.technical.length || ai.behavioral.length) {
        return res.json({ source: 'ai', ...ai });
      }
    } catch (e) {
      // fall through to template
    }
  }
  return res.json({ source: 'template', ...templatePrep({ title, description, skills }) });
}
