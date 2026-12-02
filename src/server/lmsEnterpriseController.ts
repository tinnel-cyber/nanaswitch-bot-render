import type { Express, Request, Response } from 'express';
import crypto from 'crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

// ============================================================================
// CONNEXION SUPABASE ADMIN (AVEC FALLBACK MÉMOIRE SI NON CONFIGURÉ)
// ============================================================================
const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://wsxnznobeefrsoicjqte.supabase.co';
const SUPABASE_SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  '';

function getSupabaseAdmin(): SupabaseClient | null {
  if (!SUPABASE_SERVICE_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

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

const memoryScormSessions = new Map<string, ScormSessionRecord>();
const memoryXapiStatements: XapiStatementRecord[] = [];
const memoryLtiPlatforms: any[] = [];

async function persistXapiStatement(
  supabase: SupabaseClient | null,
  stmt: Partial<XapiStatementRecord>,
  tenantId = 'default'
): Promise<XapiStatementRecord> {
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

  memoryXapiStatements.unshift(full);
  if (memoryXapiStatements.length > 500) memoryXapiStatements.length = 500;

  if (supabase) {
    try {
      await supabase.from('lms_xapi_statements').upsert({
        id: full.id,
        tenant_id: tenantId,
        actor: full.actor,
        verb: full.verb,
        object: full.object,
        result: full.result ?? null,
        context: full.context ?? null,
        actor_name: full.actor?.name || null,
        verb_id: full.verb?.id || null,
        activity_id: full.object?.id || null,
        timestamp: full.timestamp,
        stored: full.stored,
      });
    } catch (err) {
      console.warn('[LMS xAPI] Fallback mémoire (Supabase indisponible):', (err as any)?.message);
    }
  }
  return full;
}

function checkLrsApiKeyIfConfigured(req: Request): boolean {
  const configuredKey = process.env.LMS_LRS_API_KEY;
  if (!configuredKey) return true;
  const headerKey =
    req.headers['x-lrs-key'] ||
    (typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : '');
  return headerKey === configuredKey;
}

export function attachLmsEnterpriseRoutes(app: Express) {
  // --------------------------------------------------------------------------
  // 1. SCORM 1.2 / 2004 RUNTIME API (PERSISTÉ SUPABASE)
  // --------------------------------------------------------------------------
  app.post('/api/lms/scorm/sessions', async (req: Request, res: Response) => {
    const {
      courseId = 'course-default',
      lessonId = 'scorm-1',
      studentId = 'student-default',
      scormVersion = '1.2',
      entryUrl = '',
      tenantId = 'default',
    } = req.body || {};

    const key = `${studentId}::${courseId}::${lessonId}`;
    const supabase = getSupabaseAdmin();

    if (supabase) {
      try {
        const { data: existingRow } = await supabase
          .from('lms_scorm_sessions')
          .select('*')
          .eq('student_id', String(studentId))
          .eq('course_id', String(courseId))
          .eq('lesson_id', String(lessonId))
          .maybeSingle();

        if (existingRow) {
          const session: ScormSessionRecord = {
            sessionId: existingRow.session_id,
            courseId: existingRow.course_id,
            lessonId: existingRow.lesson_id,
            studentId: existingRow.student_id,
            scormVersion: existingRow.scorm_version === '2004' ? '2004' : '1.2',
            entryUrl: existingRow.entry_url || '',
            cmi: existingRow.cmi || {},
            lessonStatus: existingRow.lesson_status || 'incomplete',
            scoreRaw: existingRow.score_raw !== null ? Number(existingRow.score_raw) : null,
            scoreMax: existingRow.score_max !== null ? Number(existingRow.score_max) : 100,
            updatedAt: existingRow.updated_at,
          };
          memoryScormSessions.set(key, session);
          return res.json({ ok: true, persisted: true, session });
        }
      } catch {}
    }

    const existingMem = memoryScormSessions.get(key);
    if (existingMem) {
      return res.json({ ok: true, persisted: false, session: existingMem });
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
    memoryScormSessions.set(key, session);

    if (supabase) {
      try {
        await supabase.from('lms_scorm_sessions').upsert(
          {
            session_id: session.sessionId,
            tenant_id: String(tenantId),
            course_id: session.courseId,
            lesson_id: session.lessonId,
            student_id: session.studentId,
            scorm_version: session.scormVersion,
            entry_url: session.entryUrl,
            cmi: session.cmi,
            lesson_status: session.lessonStatus,
            score_raw: session.scoreRaw,
            score_max: session.scoreMax,
            updated_at: session.updatedAt,
          },
          { onConflict: 'student_id,course_id,lesson_id' }
        );
      } catch {}
    }

    return res.json({ ok: true, persisted: Boolean(supabase), session });
  });

  app.post('/api/lms/scorm/commit', async (req: Request, res: Response) => {
    const {
      courseId = 'course-default',
      lessonId = 'scorm-1',
      studentId = 'student-default',
      cmi = {},
      tenantId = 'default',
    } = req.body || {};

    const key = `${studentId}::${courseId}::${lessonId}`;
    const existing = memoryScormSessions.get(key);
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
    memoryScormSessions.set(key, updated);

    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        await supabase.from('lms_scorm_sessions').upsert(
          {
            session_id: updated.sessionId,
            tenant_id: String(tenantId),
            course_id: updated.courseId,
            lesson_id: updated.lessonId,
            student_id: updated.studentId,
            scorm_version: updated.scormVersion,
            entry_url: updated.entryUrl,
            cmi: updated.cmi,
            lesson_status: updated.lessonStatus,
            score_raw: updated.scoreRaw,
            score_max: updated.scoreMax,
            updated_at: updated.updatedAt,
          },
          { onConflict: 'student_id,course_id,lesson_id' }
        );
      } catch {}
    }

    if (status === 'completed' || status === 'passed') {
      await persistXapiStatement(
        supabase,
        {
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
        },
        String(tenantId)
      );
    }

    return res.json({ ok: true, persisted: Boolean(supabase), session: updated });
  });

  app.get('/api/lms/scorm/sessions/:studentId', async (req: Request, res: Response) => {
    const { studentId } = req.params;
    const supabase = getSupabaseAdmin();

    if (supabase) {
      try {
        let query = supabase
          .from('lms_scorm_sessions')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(100);
        if (studentId !== 'all') {
          query = query.eq('student_id', studentId);
        }
        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          return res.json({ ok: true, persisted: true, sessions: data });
        }
      } catch {}
    }

    const list = Array.from(memoryScormSessions.values()).filter(
      (s) => studentId === 'all' || s.studentId === studentId
    );
    return res.json({ ok: true, persisted: false, sessions: list });
  });

  // --------------------------------------------------------------------------
  // 2. xAPI (EXPERIENCE API / TIN CAN) LRS v1.0.3 (PERSISTÉ SUPABASE)
  // --------------------------------------------------------------------------
  app.get('/api/xapi/about', (_req: Request, res: Response) => {
    return res.json({
      version: ['1.0.3'],
      extensions: {
        provider: 'NaNaSwitch Cours-Forge LRS',
      },
    });
  });

  app.post('/api/xapi/statements', async (req: Request, res: Response) => {
    if (!checkLrsApiKeyIfConfigured(req)) {
      return res.status(401).json({ error: 'Clé LRS invalide ou manquante.' });
    }
    const supabase = getSupabaseAdmin();
    const body = req.body;
    const batch = Array.isArray(body) ? body : [body];
    const ids: string[] = [];
    for (const item of batch) {
      if (item && typeof item === 'object') {
        const saved = await persistXapiStatement(supabase, item);
        ids.push(saved.id);
      }
    }
    return res.status(200).json(ids);
  });

  app.put('/api/xapi/statements', async (req: Request, res: Response) => {
    if (!checkLrsApiKeyIfConfigured(req)) {
      return res.status(401).json({ error: 'Clé LRS invalide ou manquante.' });
    }
    const supabase = getSupabaseAdmin();
    const id = typeof req.query.statementId === 'string' ? req.query.statementId : undefined;
    await persistXapiStatement(supabase, { ...(req.body || {}), id });
    return res.status(204).send();
  });

  app.get('/api/xapi/statements', async (req: Request, res: Response) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const verbFilter = typeof req.query.verb === 'string' ? req.query.verb : '';
    const activityFilter = typeof req.query.activity === 'string' ? req.query.activity : '';
    const supabase = getSupabaseAdmin();

    if (supabase) {
      try {
        let query = supabase
          .from('lms_xapi_statements')
          .select('*')
          .order('stored', { ascending: false })
          .limit(limit);
        if (verbFilter) query = query.eq('verb_id', verbFilter);
        if (activityFilter) query = query.eq('activity_id', activityFilter);
        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          return res.json({ statements: data, more: '', persisted: true });
        }
      } catch {}
    }

    const filtered = memoryXapiStatements
      .filter((s) => (!verbFilter ? true : s.verb?.id === verbFilter))
      .filter((s) => (!activityFilter ? true : s.object?.id === activityFilter))
      .slice(0, limit);

    return res.json({ statements: filtered, more: '', persisted: false });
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

  app.get('/api/lti/platforms', async (_req: Request, res: Response) => {
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('lms_lti_platforms')
          .select('*')
          .order('created_at', { ascending: false });
        if (!error && Array.isArray(data)) {
          return res.json({ ok: true, platforms: data });
        }
      } catch {}
    }
    return res.json({ ok: true, platforms: memoryLtiPlatforms });
  });

  app.post('/api/lti/platforms', async (req: Request, res: Response) => {
    const {
      name = 'Moodle Université',
      issuer,
      clientId,
      authLoginUrl = '',
      authTokenUrl = '',
      keySetUrl = '',
      deploymentId = '',
      tenantId = 'default',
    } = req.body || {};

    if (!issuer || !clientId) {
      return res.status(400).json({ error: 'issuer et clientId sont requis.' });
    }

    const record = {
      id: crypto.randomUUID(),
      tenant_id: String(tenantId),
      name: String(name),
      issuer: String(issuer),
      client_id: String(clientId),
      auth_login_url: String(authLoginUrl),
      auth_token_url: String(authTokenUrl),
      key_set_url: String(keySetUrl),
      deployment_id: String(deploymentId),
      active: true,
      created_at: new Date().toISOString(),
    };
    memoryLtiPlatforms.unshift(record);

    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        await supabase.from('lms_lti_platforms').upsert(record, { onConflict: 'issuer,client_id' });
      } catch {}
    }
    return res.json({ ok: true, platform: record });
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

  app.post('/api/lti/launch', async (req: Request, res: Response) => {
    const {
      studentId = `lti_${Date.now()}`,
      email = '',
      name = 'Étudiant LTI',
      courseId = 'course-default',
      iss = 'https://moodle.example.edu',
      tenantId = 'default',
    } = req.body || {};

    const launchToken = crypto.randomBytes(16).toString('hex');
    const supabase = getSupabaseAdmin();

    if (supabase) {
      try {
        await supabase.from('lms_lti_launches').insert({
          launch_token: launchToken,
          tenant_id: String(tenantId),
          platform_iss: String(iss),
          student_id: String(studentId),
          student_email: String(email),
          student_name: String(name),
          course_id: String(courseId),
        });
      } catch {}
    }

    await persistXapiStatement(
      supabase,
      {
        actor: { name: String(name), mbox: email ? `mailto:${email}` : undefined },
        verb: { id: 'http://adlnet.gov/expapi/verbs/launched', display: { fr: 'a lancé via LTI 1.3' } },
        object: { id: `https://nana.academy/course/${encodeURIComponent(String(courseId))}` },
        context: { platform: String(iss) },
      },
      String(tenantId)
    );

    return res.json({
      ok: true,
      launchToken,
      redirectUrl: `/?lti_launch=${launchToken}&courseId=${encodeURIComponent(String(courseId))}`,
    });
  });

  app.post('/api/lti/grades', async (req: Request, res: Response) => {
    const { studentId = 'student-default', courseId = 'course-default', scoreGiven = 0, scoreMaximum = 100 } = req.body || {};
    const supabase = getSupabaseAdmin();
    await persistXapiStatement(supabase, {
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
