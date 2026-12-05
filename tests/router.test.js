import { describe, it, expect } from 'vitest';
import { parseRoute, ROUTES } from '../src/ui/router.js';

describe('parseRoute', () => {
  it('defaults to the Main Project gym view', () => {
    expect(parseRoute('')).toEqual({ page: 'project', view: 'gym' });
    expect(parseRoute('#')).toEqual({ page: 'project', view: 'gym' });
  });

  it('parses top-level pages', () => {
    expect(parseRoute('#/login')).toEqual({ page: 'login', view: null });
    expect(parseRoute('#/contact')).toEqual({ page: 'contact', view: null });
    expect(parseRoute('#/project')).toEqual({ page: 'project', view: 'gym' });
  });

  it('parses all five project views', () => {
    const views = ['gym', 'prepare', 'battle', 'results', 'dex'];
    for (const v of views) {
      expect(parseRoute(`#/project/${v}`)).toEqual({ page: 'project', view: v });
    }
    // Sanity: the ROUTES constants match the parsed view keys.
    expect(ROUTES.PROJECT_PREPARE).toBe('/project/prepare');
  });

  it('falls back to the gym view for unknown paths', () => {
    expect(parseRoute('#/project/unknown')).toEqual({ page: 'project', view: 'gym' });
    expect(parseRoute('#/nonsense')).toEqual({ page: 'project', view: 'gym' });
  });
});