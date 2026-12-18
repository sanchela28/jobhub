// Uniform category across all sources, derived from title + tags.
const CATEGORY_RULES = [
  ['Full Stack', /\b(full[\s-]?stack|mern|mean)\b/i],
  ['Frontend', /\b(front[\s-]?end|react|angular|vue|ui developer|javascript developer)\b/i],
  ['Backend', /\b(back[\s-]?end|node|java developer|python developer|php|golang|go developer|\.net|spring|django|api developer)\b/i],
  ['Mobile', /\b(android|ios|react native|flutter|mobile developer)\b/i],
  ['DevOps / Cloud', /\b(devops|sre|cloud|aws|azure|gcp|kubernetes|docker|infrastructure|platform engineer)\b/i],
  ['Data / AI', /\b(data scien|data engineer|data analyst|machine learning|\bml\b|\bai\b|nlp|llm|analytics|big data)\b/i],
  ['QA / Testing', /\b(qa|quality assurance|sdet|test engineer|automation test|tester)\b/i],
  ['Design', /\b(ux|ui\/ux|product designer|graphic design|figma|\bdesigner\b)\b/i],
  ['Product / PM', /\b(product manager|project manager|scrum master|program manager|product owner)\b/i],
  ['Sales', /\b(sales|business development|account executive|\bbdm\b)\b/i],
  ['Marketing', /\b(marketing|\bseo\b|content writer|social media|growth)\b/i],
  ['Finance', /\b(account|finance|audit|bookkeep|payroll)\b/i],
  ['HR', /\b(human resource|\bhr\b|recruit|talent acquisition)\b/i],
  ['Support', /\b(customer support|customer service|help desk|technical support)\b/i],
];
export const CATEGORY_NAMES = CATEGORY_RULES.map((r) => r[0]).concat('Other');

export function categoryOf(job) {
  const hay = `${job.title || ''} ${(job.tags || []).join(' ')}`;
  for (const [name, re] of CATEGORY_RULES) if (re.test(hay)) return name;
  return 'Other';
}

// Best-effort annual salary in INR; returns null for non-INR or unparseable.
export function parseAnnualINR(sal = '') {
  if (!sal) return null;
  const s = sal.toLowerCase();
  if (s.includes('$') || s.includes('€') || s.includes('£')) return null; // skip foreign currency
  let nums = [];
  if (/lpa|lakh|lac/.test(s)) {
    const m = s.match(/(\d+(?:\.\d+)?)/g);
    if (m) nums = m.map((n) => parseFloat(n) * 100000);
  } else {
    const m = s.replace(/[,\s]/g, '').match(/\d{4,}/g); // rupee amounts, 4+ digits
    if (m) nums = m.map((n) => parseInt(n, 10));
  }
  return nums.length ? Math.max(...nums) : null;
}

// --- Skill dictionary -------------------------------------------------------
// Canonical skill name -> regex that recognises it (and common aliases) in text.
// Used both to read skills off a résumé and to detect what a job asks for, so a
// job's "match %" means: of the skills THIS job mentions, how many you have.
export const SKILL_DEFS = [
  ['React', /\breact(\.?js)?\b/i],
  ['Next.js', /\bnext\.?js\b/i],
  ['Redux', /\bredux\b/i],
  ['Redux Toolkit', /\bredux[\s-]?toolkit\b|\brtk\b/i],
  ['TanStack Query', /\btanstack\b|\breact[\s-]?query\b/i],
  ['Zustand', /\bzustand\b/i],
  ['React Router', /\breact[\s-]?router\b/i],
  ['Vue.js', /\bvue(\.?js)?\b/i],
  ['Angular', /\bangular\b/i],
  ['Svelte', /\bsvelte\b/i],
  ['JavaScript', /\bjavascript\b|\bes6\b|\bes2015\b|\bvanilla js\b/i],
  ['TypeScript', /\btypescript\b/i],
  ['Node.js', /\bnode(\.?js)?\b/i],
  ['Express.js', /\bexpress(\.?js)?\b/i],
  ['Nest.js', /\bnest\.?js\b/i],
  ['REST API', /\brest(ful)?\b/i],
  ['GraphQL', /\bgraphql\b/i],
  ['WebSockets', /\bweb[\s-]?socket|socket\.io/i],
  ['Microservices', /\bmicroservice/i],
  ['MongoDB', /\bmongo(db)?\b/i],
  ['Mongoose', /\bmongoose\b/i],
  ['PostgreSQL', /\bpostgre(s|sql)?\b/i],
  ['MySQL', /\bmy[\s-]?sql\b/i],
  ['SQL', /\bsql\b/i],
  ['Redis', /\bredis\b/i],
  ['Elasticsearch', /\belastic[\s-]?search\b/i],
  ['JWT', /\bjwt\b|json web token/i],
  ['OAuth', /\boauth\b/i],
  ['Docker', /\bdocker\b/i],
  ['Kubernetes', /\bkubernetes\b|\bk8s\b/i],
  ['CI/CD', /\bci\/?cd\b|continuous (integration|deployment)/i],
  ['GitHub Actions', /\bgithub actions\b/i],
  ['Jenkins', /\bjenkins\b/i],
  ['Terraform', /\bterraform\b/i],
  ['Git', /\bgit(hub|lab)?\b/i],
  ['AWS', /\baws\b|amazon web services/i],
  ['Azure', /\bazure\b/i],
  ['GCP', /\bgcp\b|google cloud/i],
  ['HTML', /\bhtml5?\b/i],
  ['CSS', /\bcss3?\b/i],
  ['Tailwind CSS', /\btailwind\b/i],
  ['Sass', /\bsass\b|\bscss\b/i],
  ['Bootstrap', /\bbootstrap\b/i],
  ['Material UI', /\bmaterial[\s-]?ui\b|\bmui\b/i],
  ['Vite', /\bvite\b/i],
  ['Webpack', /\bwebpack\b/i],
  ['Jest', /\bjest\b/i],
  ['Vitest', /\bvitest\b/i],
  ['React Testing Library', /react testing library/i],
  ['Cypress', /\bcypress\b/i],
  ['Playwright', /\bplaywright\b/i],
  ['Python', /\bpython\b/i],
  ['Java', /\bjava\b(?!script)/i],
  ['C#', /(^|[^a-z])c#/i],
  ['C++', /(^|[^a-z])c\+\+/i],
  ['PHP', /\bphp\b/i],
  ['Go', /\bgolang\b|\bgo lang\b/i],
  ['Ruby on Rails', /\bruby on rails\b|\brails\b/i],
  ['Django', /\bdjango\b/i],
  ['Flask', /\bflask\b/i],
  ['Spring Boot', /\bspring( boot)?\b/i],
  ['.NET', /\.net\b|\bdotnet\b/i],
  ['React Native', /\breact native\b/i],
  ['Flutter', /\bflutter\b/i],
  ['Kafka', /\bkafka\b/i],
  ['RabbitMQ', /\brabbitmq\b/i],
  ['Nginx', /\bnginx\b/i],
  ['Linux', /\blinux\b/i],
  ['Agile / Scrum', /\bagile\b|\bscrum\b|\bkanban\b/i],
  ['LLM', /\bllm\b|large language model/i],
  ['RAG', /\brag\b|retrieval[\s-]?augmented/i],
];
const SKILL_MAP = Object.fromEntries(SKILL_DEFS);

// Canonical skills found in a block of text (résumé, job description, …).
export function detectSkills(text) {
  if (!text) return [];
  const hay = ` ${String(text)} `;
  return SKILL_DEFS.filter(([, re]) => re.test(hay)).map(([name]) => name);
}

// Match a job against the user's skills.
// Primary: of the skills this job mentions, what % do you have? (+ which are missing)
// Fallback (job text too thin to detect anything): count how many of your skills appear.
export function matchScore(job, skills) {
  if (!skills || !skills.length) return { score: null, matched: [], missing: [] };
  const jobText = `${job.title || ''} ${(job.tags || []).join(' ')} ${job.description || ''}`;
  const jobSkills = detectSkills(jobText);
  const myHay = ` ${skills.join(' ')} `;

  if (jobSkills.length) {
    const matched = [];
    const missing = [];
    for (const name of jobSkills) {
      (SKILL_MAP[name].test(myHay) ? matched : missing).push(name);
    }
    const score = Math.round((matched.length / jobSkills.length) * 100);
    return { score, matched, missing };
  }

  // Thin description: fall back to counting the user's own skills that appear.
  const hay = jobText.toLowerCase();
  const matched = [];
  for (const skill of skills) {
    const s = skill.trim();
    if (!s) continue;
    const esc = s.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`, 'i').test(hay)) matched.push(skill);
  }
  const score = Math.min(100, Math.round((matched.length / 8) * 100));
  return { score, matched, missing: [] };
}

export function scoreColor(score) {
  if (score == null) return 'gray';
  if (score >= 70) return 'green';
  if (score >= 40) return 'amber';
  return 'gray';
}

// Common job-description section headings. When a source flattens the HTML these
// get glued inline (e.g. "Company Overview At Acme we…"); we split them back out.
// Case-sensitive on purpose so lowercase inline words ("the requirements") don't match.
const JD_HEADINGS = new RegExp(
  '\\b(?:' +
    '(?:Company|Department|Role|Position|Team|Business|Project|Organization)\\s+Overview|' +
    'About\\s+(?:the\\s+)?(?:Company|Role|Team|Job|Position|Opportunity|Project)|About\\s+Us|' +
    '(?:Key\\s+)?Responsibilities|Job\\s+Responsibilities|Roles?\\s+(?:and|&)\\s+Responsibilities|Duties|' +
    '(?:Basic|Minimum|Preferred|Job|Key)?\\s*Requirements|' +
    '(?:Preferred|Minimum|Required|Basic)?\\s*Qualifications|' +
    '(?:Required|Preferred|Technical|Key)?\\s*Skills(?:\\s+Required)?|' +
    'Required\\s+Experience|' +
    "What\\s+(?:You(?:'ll| Will| will)?|We)\\s+[A-Za-z][A-Za-z']+|Who\\s+You\\s+Are|" +
    'Nice\\s+to\\s+have|Good\\s+to\\s+have|Must\\s+have|' +
    'Benefits|Perks|What\\s+We\\s+Offer|Compensation|Eligibility|Education' +
  ')\\b',
  'g'
);

// Turn a flattened description into readable blocks (headings, paragraphs, bullet lists).
export function formatDesc(text) {
  if (!text) return [];
  let t = String(text).replace(/\s+/g, ' ').trim();

  // Each recognised section heading onto its own line (marked with @@H@@).
  t = t.replace(JD_HEADINGS, (m) => `\n@@H@@${m.trim()}\n`);
  // Each bullet onto its own line: " • x" and " - X" (dash before a capital/number).
  t = t.replace(/\s*•\s*/g, '\n• ').replace(/\s+[-–]\s+(?=[A-Z0-9])/g, '\n- ');

  const lines = t.split(/\n+/).map((s) => s.trim()).filter(Boolean);

  const blocks = [];
  let curList = null;

  // Long heading-less blobs read as a wall of text; break into ~2-sentence paragraphs.
  const pushPara = (txt) => {
    if (txt.length <= 320) {
      blocks.push({ type: 'p', text: txt });
      return;
    }
    const sentences = txt.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [txt];
    let buf = '';
    for (const s of sentences) {
      buf += s;
      if (buf.length >= 220) {
        blocks.push({ type: 'p', text: buf.trim() });
        buf = '';
      }
    }
    if (buf.trim()) blocks.push({ type: 'p', text: buf.trim() });
  };

  for (const line of lines) {
    if (line.startsWith('@@H@@')) {
      blocks.push({ type: 'h', text: line.slice(5).replace(/[:\s]+$/, '') });
      curList = null;
    } else if (/^[-•]\s+/.test(line)) {
      const item = line.replace(/^[-•]\s+/, '');
      if (curList) curList.items.push(item);
      else {
        curList = { type: 'ul', items: [item] };
        blocks.push(curList);
      }
    } else {
      pushPara(line);
      curList = null;
    }
  }
  return blocks;
}

// Parse a required-experience range from job text ("5-8 yrs", "5+ years", "min 5 years").
export function parseExpRange(text = '') {
  const t = text.toLowerCase();
  let m = t.match(/(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*(?:\+)?\s*(?:years|year|yrs|yr)/);
  if (m) return { min: +m[1], max: +m[2] };
  m = t.match(/(\d{1,2})\s*\+\s*(?:years|year|yrs|yr)/);
  if (m) return { min: +m[1], max: null };
  m = t.match(/(?:min(?:imum)?|at least)\s*(\d{1,2})\s*(?:years|year|yrs|yr)/);
  if (m) return { min: +m[1], max: null };
  m = t.match(/(\d{1,2})\s*(?:years|year|yrs|yr)/);
  if (m) return { min: +m[1], max: +m[1] };
  return null;
}

// A job matches a selected years value if its stated range includes it.
// Jobs with no stated experience are kept (not excluded), so results aren't lost.
export function expMatches(job, years) {
  if (years === 'any' || years === '' || years == null) return true;
  const E = Number(years);
  const r = parseExpRange(`${job.title} ${job.description || ''}`);
  if (!r) return true;
  if (r.max == null) return E >= r.min;
  return E >= r.min && E <= r.max;
}

export function cachedAgo(ts) {
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function prettyType(raw = '') {
  const s = raw.toLowerCase();
  if (/intern/.test(s)) return 'Internship';
  if (/part/.test(s)) return 'Part-time';
  if (/contract|contractor|temp|freelance/.test(s)) return 'Contract';
  if (/full/.test(s)) return 'Full-time';
  return raw.replace(/_/g, ' ');
}

// Short "3 days" / "today" from a timestamp (ms). For the tracker.
export function daysSince(ts) {
  if (!ts) return '';
  const d = Math.floor((Date.now() - ts) / 86400000);
  if (d <= 0) return 'today';
  if (d === 1) return '1 day';
  return `${d} days`;
}

export function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - Date.parse(dateStr);
  if (Number.isNaN(diff)) return '';
  const hrs = Math.floor(diff / 3600000);
  if (hrs < 1) return 'just now';
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}
