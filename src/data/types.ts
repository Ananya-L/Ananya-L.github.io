export interface Profile {
  name: string;
  email: string;
  github: string;
  linkedin: string;
}

export interface Pillar {
  prefix?: string; // words before the big figure
  big?: string; // absent: the title is the headline
  title: string;
  detail: string;
}

export interface Experience {
  role: string;
  org: string;
  period: string;
  project: string;
  bullets: string[];
  award?: { title: string; note: string; bullets: string[]; caveat: string };
}

export type DemoId = 'payments' | 'canary' | 'agenttxn' | 'regression';

export interface CoreProject {
  id: DemoId;
  tab: string;
  title: string;
  kind: string;
  hook: string;
  problem: string;
  built: string;
  result: string;
  caveat: string;
  stack: string[];
  repo: string;
}

export type Category = 'systems' | 'ml' | 'course';

export interface MoreProject {
  tags: Category[];
  id: string;
  title: string;
  kind: string;
  line: string; // one-line summary shown while collapsed
  problem: string;
  built: string;
  result?: string;
  stack: string[];
  repo?: string;
}

export interface SkillGroup {
  label: 'Languages' | 'Systems & DB' | 'AI & Infra';
  skills: string[];
}

export interface Milestone {
  year: number;
  period: string;
  title: string;
  place: string;
  line: string;
}
