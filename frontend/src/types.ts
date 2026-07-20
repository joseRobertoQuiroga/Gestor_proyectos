// Shared TypeScript types used across the entire frontend
// Single Responsibility: this file owns ALL shared type definitions

export interface FileStructure {
  totalFiles: number;
  directories: string[];
  documentationFiles: string[];
}

export interface DigitalTwin {
  id: string;
  projectId: string;
  purpose: string;
  techStack: string;   // JSON string → string[]
  modules: string;     // JSON string → string[]
  fileStructure: string; // JSON string → FileStructure
  updatedAt: string;
}

export interface HealthBaseline {
  id: string;
  overallScore: number;
  architectureScore: number;
  documentationScore: number;
  testingScore: number;
  securityScore: number;
  cicdScore: number;
  observabilityScore: number;
  details: string;   // JSON string
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  path: string;
  state: 'Discovered' | 'Profiled' | 'Reviewed' | 'Governed' | 'Evolving';
  workspaceId: string;
  digitalTwin?: DigitalTwin;
  healthBaselines?: HealthBaseline[];
  createdAt: string;
  updatedAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  projects: Project[];
}

export interface Standard {
  id: string;
  code: string;
  name: string;
  description: string;
  category: string;
  checklist: string; // JSON string
}

export interface Recommendation {
  id: string;
  projectId: string;
  standardId: string;
  standard: Standard;
  status: 'Pending' | 'Approved' | 'Ignored';
  auditFindings: string; // JSON string → { id, passed, message }[]
}

export interface Decision {
  id: string;
  projectId: string;
  code: string;
  title: string;
  status: 'Proposed' | 'Accepted' | 'Rejected' | 'Superseded';
  context: string;
  decision: string;
  consequences: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  projectId: string | null;
  action: string;
  details: string;
  timestamp: string;
}

export type TabId = 'dashboard' | 'digitalTwin' | 'standards' | 'changeLog' | 'aiSession' | 'roadmap' | 'security';

export interface GovernanceRule {
  id: string;
  name: string;
  subdomain: string;
  priority: 'Indispensable' | 'Casual';
  targetLanguage: string;
  targetComponent: string;
  context: string;
  mitigationTemplate: string;
  createdAt: string;
}

export interface AuditFinding {
  ruleId: string;
  passed: boolean;
  message: string;
  severity: string;
  details?: string;
  mitigationCode?: string;
}
