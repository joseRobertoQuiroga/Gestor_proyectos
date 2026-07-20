import { describe, it, expect } from 'vitest';
import { scanLocalDirectory } from './scanner';
import path from 'path';

describe('Project Directory Scanner', () => {
  it('should scan the project folder and return metadata and health scores', async () => {
    // Scan our own project folder
    const projectPath = path.resolve(__dirname, '../../');
    const result = await scanLocalDirectory(projectPath);

    expect(result).toBeDefined();
    expect(result.name).toBe('Gestor_proyectos');
    expect(result.techStack).toContain('TypeScript');
    expect(result.techStack).toContain('React');
    expect(result.techStack).toContain('Fastify');
    
    // Check file structure details
    expect(result.fileStructure).toBeDefined();
    expect(result.fileStructure.totalFiles).toBeGreaterThan(0);
    
    // Check health baseline ranges
    expect(result.health).toBeDefined();
    expect(result.health.overallScore).toBeGreaterThan(0);
    expect(result.health.overallScore).toBeLessThanOrEqual(100);
    expect(result.health.architectureScore).toBe(95); //monorepo has modules/ folder
  });
});
