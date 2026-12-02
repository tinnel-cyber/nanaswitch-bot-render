import type { Express, Request, Response } from 'express';
import crypto from 'crypto';

// ============================================================================
// STOCKAGE EN MÉMOIRE (AVEC STRUCTURE PRÊTE POUR PERSISTANCE SUPABASE / PG)
// ============================================================================
export interface ScormSessionRecord {
  sessionId: string;
  courseId: string;
  lessonId: string;
  studentId: string;
  scormVersion: '1.2' | '2004';
  entryUrl: string;
  cmi: Record<string, string>;
  lessonStatus: string;
  scoreRaw: number | null;
  scoreMax: number | null;
  updatedAt: string;
}

export interface XapiStatementRecord {
  id: string;
  actor: { name?: string; mbox?: string; account?: { homePage: string; name: string } };
  verb: { id: string; display?: Record<string, string> };
  object: { id: string; objectType?: string; definition?: { name?: Record<string, string> } };
  result?: { score?: { scaled?: number; raw?: number; min?: number; max?: number }; success?: boolean; completion?: boolean; duration?: string };
  context?: Record<string, any>;
  timestamp: string;
  stored: string;
}

const scormSessions = new Map<string, ScormSessionRecord>();
const xapiStatements: XapiStatementRecord[] = [];
const ltiLaunches = new Map<string, { studentId: string; email?: string; name?: string; courseId: string; platformIss: string; launchedAt: string }>();

function recordXapiStatement(stmt: Partial<XapiStatementRecord>): XapiStatementRecord {
  const id = stmt.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const full: XapiStatementRecord = {
    id,
    actor: stmt.actor || { name: 'Apprenant NaNa Académie', mbox: 'mailto:learner@nana.academy' },
    verb: stmt.verb || { id: 'http://adlnet.gov/expapi/verbs/experienced', display: { fr: 'a consulté' } },
    object: stmt.object || { id: 'https://nana.academy/course/default', objectType: 'Activity' },
    result: stmt.result,
    context: stmt.context,
    timestamp: stmt.timestamp || now,
    stored: now,
  };
  xapiStatements.unshift(full);
  if (xapiStatements.length > 500) xapiStatements.length = 500;
  return full;
}

export function attachLmsEnterpriseRoutes(app: Express) {
  // --------------------------------------------------------------------------
  // 1. SCORM 1.2 / 2004 RUNTIME API
  // --------------------------------------------------------------------------
  app.post('/api/lms/scorm/sessions', (req: Request, res: Response) => {
    const {
      courseId = 'course-default',
      lessonId = 'scorm-1',
      studentId = 'student-default',
      scormVersion = '1.2',
      entryUrl = '',
    } = req.body || {};

    const key = `${studentId}::${courseId}::${lessonId}`;
    const existing = scormSessions.get(key);
    if (existing) {
      return res.json({ ok: true, session: existing });
    }

    const session: ScormSessionRecord = {
      sessionId: crypto.randomUUID(),
      courseId: String(courseId),
      lessonId: String(lessonId),
      studentId: String(studentId),
      scormVersion: scormVersion === '2004' ? '2004' : '1.2',
      entryUrl: String(entryUrl),
      cmi: {
        'cmi.core.student_id': String(studentId),
        'cmi.core.lesson_status': 'incomplete',
        'cmi.completion_status': 'incomplete',
      },
      lessonStatus: 'incomplete',
      scoreRaw: null,
      scoreMax: 100,
      updatedAt: new Date().toISOString(),
    };
    scormSessions.set(key, session);
    return res.json({ ok: true, session });
  });

  app.post('/api/lms/scorm/commit', (req: Request, res: Response) => {
    const {
      courseId = 'course-default',
      lessonId = 'scorm-1',
      studentId = 'student-default',
      cmi = {},
    } = req.body || {};

    const key = `${studentId}::${courseId}::${lessonId}`;
    const existing = scormSessions.get(key);
    const mergedCmi: Record<string, string> = { ...(existing?.cmi || {}), ...(cmi || {}) };

    const status =
      mergedCmi['cmi.core.lesson_status'] ||
      mergedCmi['cmi.completion_status'] ||
      mergedCmi['cmi.success_status'] ||
      existing?.lessonStatus ||
      'incomplete';

    const rawStr = mergedCmi['cmi.core.score.raw'] ?? mergedCmi['cmi.score.raw'];
    const maxStr = mergedCmi['cmi.core.score.max'] ?? mergedCmi['cmi.score.max'];
    const scoreRaw = rawStr !== undefined && rawStr !== '' ? Number(rawStr) : existing?.scoreRaw ?? null;
    const scoreMax = maxStr !== undefined && maxStr !== '' ? Number(maxStr) : existing?.scoreMax ?? 100;

    const updated: ScormSessionRecord = {
      sessionId: existing?.sessionId || crypto.randomUUID(),
      courseId: String(courseId),
      lessonId: String(lessonId),
      studentId: String(studentId),
      scormVersion: existing?.scormVersion || '1.2',
      entryUrl: existing?.entryUrl || '',
      cmi: mergedCmi,
      lessonStatus: status,
      scoreRaw: Number.isFinite(scoreRaw) ? scoreRaw : null,
      scoreMax: Number.isFinite(scoreMax) ? scoreMax : 100,
      updatedAt: new Date().toISOString(),
    };
    scormSessions.set(key, updated);

    // Pont automatique SCORM -> xAPI LRS dès complétion / réussite
    if (status === 'completed' || status === 'passed') {
      recordXapiStatement({
        actor: { name: String(studentId), mbox: `mailto:${String(studentId)}@nana.academy` },
        verb: {
          id:
            status === 'passed'
              ? 'http://adlnet.gov/expapi/verbs/passed'
              : 'http://adlnet.gov/expapi/verbs/completed',
          display: { fr: status === 'passed' ? 'a réussi' : 'a terminé' },
        },
        object: {
          id: `https://nana.academy/scorm/${encodeURIComponent(String(courseId))}/${encodeURIComponent(String(lessonId))}`,
          objectType: 'Activity',
          definition: { name: { fr: `Module SCORM ${lessonId}` } },
        },
        result: {
          completion: true,
          success: status === 'passed' ? true : undefined,
          score:
            updated.scoreRaw !== null
              ? {
                  raw: updated.scoreRaw,
                  max: updated.scoreMax || 100,
                  scaled: Number(((updated.scoreRaw || 0) / (updated.scoreMax || 100)).toFixed(2)),
                }
              : undefined,
        },
      });
    }

    return res.json({ ok: true, session: updated });
  });

  app.get('/api/lms/scorm/sessions/:studentId', (req: Request, res: Response) => {
    const { studentId } = req.params;
    const list = Array.from(scormSessions.values()).filter(
      (s) => studentId === 'all' || s.studentId === studentId
    );
    return res.json({ ok: true, sessions: list });
  });

  // --------------------------------------------------------------------------
  // 2. xAPI (EXPERIENCE API / TIN CAN) LRS v1.0.3
  // --------------------------------------------------------------------------
  app.get('/api/xapi/about', (_req: Request, res: Response) => {
    return res.json({
      version: ['1.0.3'],
      extensions: {
        provider: 'NaNaSwitch Cours-Forge LRS',
      },
    });
  });

  app.post('/api/xapi/statements', (req: Request, res: Response) => {
    const body = req.body;
    const batch = Array.isArray(body) ? body : [body];
    const ids = batch
      .filter((item) => item && typeof item === 'object')
      .map((item) => recordXapiStatement(item).id);
    return res.status(200).json(ids);
  });

  app.put('/api/xapi/statements', (req: Request, res: Response) => {
    const id = typeof req.query.statementId === 'string' ? req.query.statementId : undefined;
    const saved = recordXapiStatement({ ...(req.body || {}), id });
    return res.status(204).send();
  });

  app.get('/api/xapi/statements', (req: Request, res: Response) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const verbFilter = typeof req.query.verb === 'string' ? req.query.verb : '';
    const activityFilter = typeof req.query.activity === 'string' ? req.query.activity : '';

    const filtered = xapiStatements
      .filter((s) => (!verbFilter ? true : s.verb?.id === verbFilter))
      .filter((s) => (!activityFilter ? true : s.object?.id === activityFilter))
      .slice(0, limit);

    return res.json({ statements: filtered, more: '' });
  });

  // --------------------------------------------------------------------------
  // 3. LTI 1.3 TOOL PROVIDER (MOODLE / CANVAS / BLACKBOARD)
  // --------------------------------------------------------------------------
  app.get('/api/lti/config', (req: Request, res: Response) => {
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.headers['x-forwarded-host'] || req.get('host') || 'nana.academy';
    const baseUrl = `${proto}://${host}`;
    return res.json({
      title: 'NaNa Académie / Cours-Forge LTI 1.3 Tool',
      description: 'Connecteur SSO & Synchronisation de Notes LTI 1.3 pour Moodle, Canvas et Blackboard.',
      oidc_initiation_url: `${baseUrl}/api/lti/login`,
      target_link_uri: `${baseUrl}/api/lti/launch`,
      jwks_uri: `${baseUrl}/api/lti/jwks`,
      ags_endpoint: `${baseUrl}/api/lti/grades`,
      scopes: [
        'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
        'https://purl.imsglobal.org/spec/lti-ags/scope/score',
      ],
    });
  });

  app.get('/api/lti/jwks', (_req: Request, res: Response) => {
    return res.json({ keys: [] });
  });

  app.all('/api/lti/login', (req: Request, res: Response) => {
    const params = { ...(req.query || {}), ...(req.body || {}) };
    const iss = String(params.iss || 'https://moodle.example.edu');
    const targetLinkUri = String(params.target_link_uri || '/api/lti/launch');
    const state = crypto.randomBytes(12).toString('hex');
    const nonce = crypto.randomBytes(12).toString('hex');
    return res.json({
      ok: true,
      mode: 'oidc_initiation',
      iss,
      target_link_uri: targetLinkUri,
      state,
      nonce,
    });
  });

  app.post('/api/lti/launch', (req: Request, res: Response) => {
    const {
      studentId = `lti_${Date.now()}`,
      email = '',
      name = 'Étudiant LTI',
      courseId = 'course-default',
      iss = 'https://moodle.example.edu',
    } = req.body || {};

    const launchToken = crypto.randomBytes(16).toString('hex');
    ltiLaunches.set(launchToken, {
      studentId: String(studentId),
      email: String(email),
      name: String(name),
      courseId: String(courseId),
      platformIss: String(iss),
      launchedAt: new Date().toISOString(),
    });

    recordXapiStatement({
      actor: { name: String(name), mbox: email ? `mailto:${email}` : undefined },
      verb: { id: 'http://adlnet.gov/expapi/verbs/launched', display: { fr: 'a lancé via LTI 1.3' } },
      object: { id: `https://nana.academy/course/${encodeURIComponent(String(courseId))}` },
      context: { platform: String(iss) },
    });

    return res.json({
      ok: true,
      launchToken,
      redirectUrl: `/?lti_launch=${launchToken}&courseId=${encodeURIComponent(String(courseId))}`,
    });
  });

  app.post('/api/lti/grades', (req: Request, res: Response) => {
    const { studentId = 'student-default', courseId = 'course-default', scoreGiven = 0, scoreMaximum = 100 } = req.body || {};
    recordXapiStatement({
      actor: { name: String(studentId) },
      verb: { id: 'http://adlnet.gov/expapi/verbs/scored', display: { fr: 'a obtenu une note LTI' } },
      object: { id: `https://nana.academy/course/${encodeURIComponent(String(courseId))}` },
      result: {
        score: {
          raw: Number(scoreGiven),
          max: Number(scoreMaximum) || 100,
          scaled: Number(((Number(scoreGiven) || 0) / (Number(scoreMaximum) || 100)).toFixed(2)),
        },
      },
    });
    return res.json({ ok: true, synced: true, scoreGiven, scoreMaximum });
  });
}
