export type SkillCat = "language" | "framework" | "tool" | "skill";
export type SkillDef = { name: string; cat: SkillCat; aliases?: string[]; implies?: string[] };

const L = (name: string, aliases: string[] = [], implies: string[] = []): SkillDef => ({ name, cat: "language", aliases, implies });
const F = (name: string, aliases: string[] = [], implies: string[] = []): SkillDef => ({ name, cat: "framework", aliases, implies });
const T = (name: string, aliases: string[] = [], implies: string[] = []): SkillDef => ({ name, cat: "tool", aliases, implies });
const S = (name: string, aliases: string[] = [], implies: string[] = []): SkillDef => ({ name, cat: "skill", aliases, implies });

export const SKILLS: SkillDef[] = [
  L("JavaScript", ["js", "es6", "ecmascript"]), L("TypeScript", [], ["JavaScript"]), L("Python"), L("Java"), L("C++"), L("C#"),
  L("PHP"), L("Ruby"), L("Go", ["golang"]), L("Rust"), L("Kotlin"), L("Swift"), L("Dart"), L("SQL"), L("HTML", ["html5"]),
  L("CSS", ["css3"]), L("SCSS", ["sass"], ["CSS"]), L("Bash", ["shell scripting", "shell"]), L("Scala"), L("Objective-C"),
  F("React", ["react.js", "reactjs"], ["JavaScript"]), F("Next.js", ["nextjs", "next js"], ["React", "JavaScript"]),
  F("Vue", ["vue.js", "vuejs"], ["JavaScript"]), F("Nuxt", ["nuxt.js"], ["Vue"]), F("Angular", ["angularjs"], ["JavaScript"]),
  F("Svelte"), F("Node.js", ["nodejs", "node"], ["JavaScript"]), F("Express", ["express.js", "expressjs"], ["Node.js"]),
  F("NestJS", ["nest.js"], ["Node.js"]), F("Django"), F("Flask"), F("FastAPI"), F("Spring Boot", ["spring"]), F("Laravel", [], ["PHP"]),
  F("Ruby on Rails", ["rails"]), F(".NET", ["dotnet", "asp.net", ".net core"]), F("React Native", [], ["React"]), F("Flutter", [], ["Dart"]),
  F("Tailwind CSS", ["tailwind", "tailwindcss"], ["CSS"]), F("Bootstrap", [], ["CSS"]), F("jQuery", [], ["JavaScript"]), F("Redux"),
  F("GraphQL"), F("REST API", ["restful", "rest apis", "rest api", "restful api"]), F("WordPress", ["wp"]), F("Webflow"), F("Framer"),
  F("Shopify"), F("Wix"), F("Squarespace"), F("Elementor", [], ["WordPress"]), F("WooCommerce", [], ["WordPress"]), F("Figma"),
  F("Sanity"), F("Strapi"), F("Contentful"), F("Supabase"), F("Firebase"), F("Material UI", ["mui"]),
  T("Git"), T("GitHub"), T("GitLab"), T("Docker"), T("Kubernetes", ["k8s"]), T("AWS", ["amazon web services"]), T("Azure"),
  T("GCP", ["google cloud"]), T("Jenkins"), T("CI/CD", ["cicd", "ci cd"]), T("Terraform"), T("Linux"), T("Jira"), T("Postman"),
  T("Webpack"), T("Vite"), T("npm"), T("Photoshop", ["adobe photoshop"]), T("Illustrator", ["adobe illustrator"]), T("Adobe XD", ["xd"]),
  T("Sketch"), T("GSAP"), T("Three.js", ["threejs"]), T("Jest"), T("Cypress"), T("Selenium"), T("Playwright"), T("MongoDB"),
  T("PostgreSQL", ["postgres"]), T("MySQL"), T("Redis"), T("Elasticsearch"), T("Power BI", ["powerbi"]), T("Tableau"), T("Excel", ["ms excel"]),
  T("Pandas"), T("NumPy"), T("TensorFlow"), T("PyTorch"), T("scikit-learn", ["sklearn"]), T("Zapier"), T("Airtable"), T("Salesforce"),
  T("HubSpot"), T("SAP"),
  S("UI/UX Design", ["ui/ux", "ux design", "ui design", "user experience", "user interface design", "ux/ui"]), S("Responsive Design", ["responsive web design", "mobile-first"]),
  S("SEO", ["search engine optimization"]), S("CMS Development", ["cms", "content management system"]), S("No-Code", ["no-code", "nocode", "low-code", "low code"]),
  S("Machine Learning", ["ml"]), S("Data Analysis", ["data analytics"]), S("Agile", ["scrum", "kanban"]), S("Project Management"),
  S("Accessibility", ["wcag", "a11y"]), S("Performance Optimization", ["web performance", "page speed"]), S("API Integration", ["api integrations", "third-party api"]),
  S("Prototyping", ["prototype", "prototypes"]), S("Wireframing", ["wireframes", "wireframe"]), S("Animation", ["animations", "interactions"]),
];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const compiled = SKILLS.map((d) => ({
  def: d,
  re: new RegExp(`(?<![a-z0-9+#.])(?:${[d.name, ...(d.aliases ?? [])].map(esc).join("|")})(?![a-z0-9+#])`, "i"),
}));
const byLower = new Map(SKILLS.map((d) => [d.name.toLowerCase(), d]));
export const canonical = (name: string) => {
  const l = name.trim().toLowerCase();
  if (byLower.has(l)) return byLower.get(l)!.name;
  const hit = compiled.find((c) => c.re.test(name) && name.trim().length <= c.def.name.length + 12);
  return hit?.def.name ?? name.trim();
};

/** Canonical skill names found in text. */
export function findSkills(text: string): SkillDef[] {
  const out: SkillDef[] = [];
  for (const c of compiled) if (c.re.test(text)) out.push(c.def);
  return out;
}
/** Add implied skills (Next.js -> React, JavaScript). */
export function expandSkills(names: string[]): Set<string> {
  const set = new Set<string>();
  const add = (n: string) => {
    if (set.has(n)) return;
    set.add(n);
    for (const i of byLower.get(n.toLowerCase())?.implies ?? []) add(i);
  };
  names.forEach((n) => add(canonical(n)));
  return set;
}

export const INDUSTRIES: Record<string, string[]> = {
  Fintech: ["fintech", "banking", "payments", "insurance", "finance"], Healthcare: ["healthcare", "health care", "medical", "pharma", "hospital"],
  "E-commerce": ["e-commerce", "ecommerce", "retail", "marketplace"], Education: ["edtech", "education", "e-learning", "university"],
  SaaS: ["saas", "b2b software"], "Real Estate": ["real estate", "property"], Logistics: ["logistics", "supply chain", "shipping"],
  Travel: ["travel", "hospitality", "tourism"], Media: ["media", "publishing", "entertainment", "streaming"], Gaming: ["gaming", "games"],
  Telecom: ["telecom", "telecommunications"], Manufacturing: ["manufacturing", "automotive", "industrial"],
  Marketing: ["marketing", "advertising", "digital agency", "creative agency", "agency"], Nonprofit: ["nonprofit", "non-profit", "ngo"],
};
export const industriesIn = (text: string) => {
  const t = text.toLowerCase();
  return Object.entries(INDUSTRIES).filter(([, kws]) => kws.some((k) => t.includes(k))).map(([n]) => n);
};

export const ROLE_DEFS: { title: string; skills: string[]; aliases: string[] }[] = [
  { title: "Frontend Developer", skills: ["JavaScript", "React", "HTML", "CSS", "TypeScript", "Vue", "Angular", "Next.js", "Tailwind CSS"], aliases: ["UI Developer", "Front End Engineer", "Web Developer"] },
  { title: "Full Stack Developer", skills: ["JavaScript", "React", "Node.js", "PostgreSQL", "MongoDB", "TypeScript", "Express", "SQL"], aliases: ["Full Stack Engineer", "Software Engineer"] },
  { title: "Backend Developer", skills: ["Node.js", "Python", "Java", "PostgreSQL", "MySQL", "Express", "Django", "Spring Boot", "SQL", "REST API"], aliases: ["Backend Engineer", "API Developer"] },
  { title: "Webflow Developer", skills: ["Webflow", "HTML", "CSS", "JavaScript", "CMS Development", "Figma", "SEO"], aliases: ["Webflow Designer", "No-Code Developer", "Website Developer", "CMS Developer"] },
  { title: "Framer Developer", skills: ["Framer", "Figma", "React", "UI/UX Design", "CSS"], aliases: ["Framer Designer", "No-Code Developer"] },
  { title: "WordPress Developer", skills: ["WordPress", "PHP", "HTML", "CSS", "JavaScript", "Elementor", "WooCommerce", "MySQL"], aliases: ["WordPress Designer", "CMS Developer", "Website Developer"] },
  { title: "UI/UX Designer", skills: ["Figma", "UI/UX Design", "Adobe XD", "Sketch", "Prototyping", "Wireframing", "Photoshop", "Illustrator"], aliases: ["Product Designer", "Web Designer", "Visual Designer"] },
  { title: "React Developer", skills: ["React", "JavaScript", "Redux", "TypeScript", "Next.js", "HTML", "CSS"], aliases: ["React Engineer", "Frontend Engineer"] },
  { title: "Mobile App Developer", skills: ["React Native", "Flutter", "Kotlin", "Swift", "Dart", "Firebase", "Java"], aliases: ["Android Developer", "iOS Developer"] },
  { title: "Python Developer", skills: ["Python", "Django", "Flask", "FastAPI", "SQL", "Pandas"], aliases: ["Python Engineer"] },
  { title: "Data Analyst", skills: ["SQL", "Excel", "Power BI", "Tableau", "Python", "Pandas", "Data Analysis"], aliases: ["Business Analyst", "BI Analyst"] },
  { title: "Machine Learning Engineer", skills: ["Python", "Machine Learning", "TensorFlow", "PyTorch", "scikit-learn", "Pandas", "NumPy", "SQL"], aliases: ["Data Scientist", "AI Engineer"] },
  { title: "DevOps Engineer", skills: ["Docker", "Kubernetes", "AWS", "Terraform", "Jenkins", "CI/CD", "Linux", "Git", "Azure"], aliases: ["Cloud Engineer", "Site Reliability Engineer"] },
  { title: "QA Engineer", skills: ["Selenium", "Cypress", "Playwright", "Jest", "Postman", "Agile"], aliases: ["Test Engineer", "SDET"] },
  { title: "Shopify Developer", skills: ["Shopify", "HTML", "CSS", "JavaScript"], aliases: ["E-commerce Developer"] },
  { title: "Java Developer", skills: ["Java", "Spring Boot", "SQL", "MySQL", "REST API", "Docker"], aliases: ["Java Engineer"] },
  { title: ".NET Developer", skills: [".NET", "C#", "SQL", "Azure"], aliases: [".NET Engineer"] },
  { title: "PHP Developer", skills: ["PHP", "Laravel", "MySQL", "WordPress", "JavaScript"], aliases: ["Laravel Developer"] },
];
