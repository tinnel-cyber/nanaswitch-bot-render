import { Express, Request, Response, Router } from 'express';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import { signCloudFrontUrl, isCloudFrontSigningConfigured } from './cloudfrontSigner';

export interface PlrControllerOptions {
  /** Décode un token étudiant legacy Nanasore (`x-student-token` ou `Bearer`) si présent */
  verifyStudentToken?: (token: string) => { studentId: string; email?: string; phone?: string } | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getSupabaseUrl(): string {
  return (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim();
}

function getSupabaseAnonKey(): string {
  return (
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
}

function getSupabaseServiceKey(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  ).trim();
}

function getAdminClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSupabaseServiceKey();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function getUserClient(bearerToken: string): SupabaseClient | null {
  const url = getSupabaseUrl();
  const anon = getSupabaseAnonKey() || getSupabaseServiceKey();
  if (!url || !anon || !bearerToken) return null;
  return createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${bearerToken}` } },
  });
}

function extractBearer(req: Request): string {
  const h = String(req.headers.authorization || '');
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (!a || !b) return false;
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function getClientIp(req: Request): string {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = fwd || req.ip || '';
  return ip.replace(/^::ffff:/, '');
}

function getS3Config() {
  return {
    region: process.env.AWS_REGION || process.env.VITE_AWS_REGION || 'eu-west-3',
    bucket: process.env.AWS_BUCKET_NAME || process.env.VITE_AWS_BUCKET_NAME || 'nsore-video-storage',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  };
}

/**
 * Calcule la date de déblocage goutte-à-goutte (drip) d'un module/leçon
 * par rapport à la date d'inscription de l'étudiant.
 */
export function computeDripUnlock(
  enrolledAtIso: string | null | undefined,
  moduleDripDays: number,
  lessonDripDays: number
): { unlocked: boolean; unlockAt: string | null; delayDays: number } {
  const totalDays = Math.max(0, Number(moduleDripDays || 0)) + Math.max(0, Number(lessonDripDays || 0));
  if (totalDays === 0) return { unlocked: true, unlockAt: null, delayDays: 0 };
  if (!enrolledAtIso) return { unlocked: false, unlockAt: null, delayDays: totalDays };
  const baseMs = Date.parse(enrolledAtIso);
  if (Number.isNaN(baseMs)) return { unlocked: false, unlockAt: null, delayDays: totalDays };
  const unlockMs = baseMs + totalDays * 24 * 60 * 60 * 1000;
  return {
    unlocked: Date.now() >= unlockMs,
    unlockAt: new Date(unlockMs).toISOString(),
    delayDays: totalDays,
  };
}

export function attachPlrRoutes(app: Express, options: PlrControllerOptions = {}) {
  const router = Router();

  const resolveMerchant = async (req: Request): Promise<{ user: any; token: string; userDb: SupabaseClient; adminDb: SupabaseClient } | null> => {
    const token = extractBearer(req);
    const adminDb = getAdminClient();
    if (!token || !adminDb) return null;
    const { data, error } = await adminDb.auth.getUser(token);
    if (error || !data?.user) return null;
    const userDb = getUserClient(token);
    if (!userDb) return null;
    return { user: data.user, token, userDb, adminDb };
  };

  const resolveStudentIdentity = async (
    req: Request
  ): Promise<{ studentId: string; studentUserId: string | null; name: string; email: string | null } | null> => {
    const bearer = extractBearer(req);
    const studentTokenHeader = String(req.headers['x-student-token'] || '').trim();

    // 1. Token étudiant Nanasore (HMAC)
    const candidateStudentToken = studentTokenHeader || bearer;
    if (candidateStudentToken && options.verifyStudentToken) {
      const decoded = options.verifyStudentToken(candidateStudentToken);
      if (decoded?.studentId) {
        return {
          studentId: decoded.studentId,
          studentUserId: UUID_RE.test(decoded.studentId) ? decoded.studentId : null,
          name: decoded.email || 'Étudiant',
          email: decoded.email || null,
        };
      }
    }

    // 2. Session Supabase Auth standard
    if (bearer) {
      const adminDb = getAdminClient();
      if (adminDb) {
        const { data, error } = await adminDb.auth.getUser(bearer);
        if (!error && data?.user?.id) {
          return {
            studentId: data.user.id,
            studentUserId: data.user.id,
            name: String(data.user.user_metadata?.full_name || data.user.email || 'Étudiant'),
            email: data.user.email || null,
          };
        }
      }
    }
    return null;
  };

  const checkTenantAccess = async (userDb: SupabaseClient, tenantId: string): Promise<boolean> => {
    if (!UUID_RE.test(tenantId)) return false;
    const { data, error } = await userDb.rpc('plr_can_manage_tenant', {
      p_tenant_id: tenantId,
      p_permission: 'can_manage_packs',
    });
    return !error && Boolean(data);
  };

  const resolveTenantUuid = async (
    adminDb: SupabaseClient,
    tenantIdOrSlug: string,
    ownerUser?: any,
    storeName?: string
  ): Promise<string | null> => {
    const raw = String(tenantIdOrSlug || '').trim();
    if (UUID_RE.test(raw)) return raw;

    const cleanSlug = raw.toLowerCase().replace(/^store-/, '').replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (cleanSlug) {
      const { data: bySlug } = await adminDb
        .from('tenants')
        .select('id')
        .ilike('slug', cleanSlug)
        .maybeSingle();
      if (bySlug?.id) return bySlug.id;
    }

    if (ownerUser?.id) {
      const { data: byOwner } = await adminDb
        .from('tenants')
        .select('id')
        .eq('owner_id', ownerUser.id)
        .limit(1)
        .maybeSingle();
      if (byOwner?.id) return byOwner.id;

      // Auto-provisionnement sûr de la ligne tenants pour un marchand authentifié qui n'en a pas encore
      const newSlug = cleanSlug || `boutique-${String(ownerUser.id).slice(0, 8)}`;
      const { data: created } = await adminDb
        .from('tenants')
        .insert({
          name: String(storeName || cleanSlug || 'Ma Boutique'),
          slug: `${newSlug}-${Math.random().toString(36).slice(2, 6)}`,
          owner_id: ownerUser.id,
        })
        .select('id')
        .maybeSingle();
      if (created?.id) return created.id;
    }

    return null;
  };

  // Résout le tenantId (UUID) à partir d'un slug de boutique Digital Pro ou du compte marchand connecté
  router.get('/tenants/resolve', async (req: Request, res: Response) => {
    try {
      const adminDb = getAdminClient();
      if (!adminDb) return res.status(503).json({ success: false, error: 'Supabase non configuré.' });
      const slug = String(req.query?.slug || '').trim();
      const storeName = String(req.query?.storeName || '').trim();
      const merchantCtx = await resolveMerchant(req);
      const tenantId = await resolveTenantUuid(adminDb, slug, merchantCtx?.user, storeName);
      return res.json({ success: true, tenantId });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur résolution boutique' });
    }
  });

  // Crée une formation de démonstration complète (2 dossiers, 3 leçons, goutte-à-goutte, certificat) pour tester le lecteur Pro
  router.post('/tenants/:tenantId/demo-course', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Connexion marchand requise.' });
      const tenantId = await resolveTenantUuid(ctx.adminDb, req.params.tenantId, ctx.user, req.body?.storeName);
      if (!tenantId || !(await checkTenantAccess(ctx.userDb, tenantId))) {
        return res.status(403).json({ success: false, error: 'Accès refusé à cette boutique.' });
      }

      const { data: course, error: cErr } = await ctx.adminDb
        .from('plr_courses')
        .insert({
          tenant_id: tenantId,
          title: 'Masterclass E-Commerce & Vente Mobile (Démo PLR)',
          description: 'Formation structurée par dossiers avec vidéos, fiches PDF, diffusion goutte-à-goutte et certificat vérifiable.',
          pricing_model: 'lifetime',
          price: 15000,
          certificate_enabled: true,
          is_published: true,
          position: 1,
        })
        .select('*')
        .single();
      if (cErr || !course) return res.status(400).json({ success: false, error: cErr?.message || 'Erreur création cours' });

      const { data: mod1 } = await ctx.adminDb
        .from('plr_modules')
        .insert({
          tenant_id: tenantId,
          course_id: course.id,
          title: 'Dossier 1 — Démarrage & Positionnement',
          description: 'Les bases pour lancer votre boutique rentable dès aujourd\'hui.',
          position: 1,
          is_active: true,
          drip_delay_days: 0,
        })
        .select('id')
        .single();

      const { data: mod2 } = await ctx.adminDb
        .from('plr_modules')
        .insert({
          tenant_id: tenantId,
          course_id: course.id,
          title: 'Dossier 2 — Acquisition & Paiement Mobile Money',
          description: 'Débloqué progressivement en goutte-à-goutte ou immédiatement selon votre réglage.',
          position: 2,
          is_active: true,
          drip_delay_days: 3,
        })
        .select('id')
        .single();

      if (mod1?.id) {
        await ctx.adminDb.from('plr_lessons').insert([
          {
            tenant_id: tenantId,
            course_id: course.id,
            module_id: mod1.id,
            title: 'Bienvenue dans votre espace de formation',
            position: 1,
            media_provider: 'none',
            is_free_preview: true,
            content_blocks: [
              { type: 'heading', text: 'Bienvenue dans votre espace de lecture professionnel' },
              {
                type: 'text',
                text: 'Vos clients accèdent directement à leurs vidéos, textes, images et ressources PDF sans quitter votre boutique Digital Pro.',
              },
              {
                type: 'callout',
                text: 'Astuce : remplacez la vidéo de cette leçon en 1 clic depuis votre smartphone via le Studio Packs PLR.',
              },
            ],
            attachments: [
              { title: 'Checklist de lancement (Guide PDF)', url: 'https://nanasore.com', type: 'pdf', size: '1.2 Mo' },
            ],
          },
          {
            tenant_id: tenantId,
            course_id: course.id,
            module_id: mod1.id,
            title: 'Structurer son offre irrésistible',
            position: 2,
            media_provider: 'none',
            is_free_preview: false,
            content_blocks: [
              { type: 'heading', text: 'Les 3 piliers d\'une offre qui convertit' },
              {
                type: 'list',
                items: [
                  'Une promesse claire et mesurable',
                  'Des modules progressifs faciles à suivre sur smartphone',
                  'Un certificat de réussite délivré automatiquement à 100 %',
                ],
              },
            ],
          },
        ]);
      }

      if (mod2?.id) {
        await ctx.adminDb.from('plr_lessons').insert([
          {
            tenant_id: tenantId,
            course_id: course.id,
            module_id: mod2.id,
            title: 'Encaisser automatiquement par Mobile Money',
            position: 1,
            media_provider: 'none',
            is_free_preview: false,
            content_blocks: [
              { type: 'heading', text: 'Automatisation des accès après paiement' },
              {
                type: 'text',
                text: 'Dès validation du paiement Mobile Money (paiement unique ou abonnement), l\'accès est ouvert instantanément.',
              },
            ],
          },
        ]);
      }

      return res.json({ success: true, course });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur création démo' });
    }
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. CATALOGUE PACKS, PARTAGE & INSTALLATION (MARCHAND / AUTEUR)
  // ═══════════════════════════════════════════════════════════════════════════

  router.get('/packs', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });

      const { data, error } = await ctx.userDb
        .from('plr_packs')
        .select('id, author_tenant_id, slug, title, description, cover_url, price, currency, distribution_mode, allow_updates, version, status, created_at')
        .order('created_at', { ascending: false });

      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, packs: data || [] });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  router.post('/packs/:packId/share-links', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { packId } = req.params;
      if (!UUID_RE.test(packId)) return res.status(400).json({ success: false, error: 'packId invalide.' });

      const { maxUses = null, expiresAt = null } = req.body || {};
      const { data, error } = await ctx.userDb.rpc('create_pack_share_link', {
        p_pack_id: packId,
        p_max_uses: maxUses ? Number(maxUses) : null,
        p_expires_at: expiresAt || null,
      });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json(data);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  router.post('/share-links/redeem', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { code, tenantId, autoInstall = false } = req.body || {};
      if (!code || !tenantId || !UUID_RE.test(String(tenantId))) {
        return res.status(400).json({ success: false, error: 'code et tenantId (UUID) requis.' });
      }

      const { data: redeemData, error: redeemErr } = await ctx.userDb.rpc('redeem_pack_share_link', {
        p_code: String(code),
        p_tenant_id: String(tenantId),
      });
      if (redeemErr) return res.status(400).json({ success: false, error: redeemErr.message });

      if (autoInstall && redeemData?.pack_id) {
        const { data: installData, error: installErr } = await ctx.userDb.rpc('install_pack_for_tenant', {
          p_pack_id: redeemData.pack_id,
          p_tenant_id: String(tenantId),
        });
        if (installErr) {
          return res.status(400).json({ success: false, error: installErr.message, redeem: redeemData });
        }
        return res.json({ success: true, redeem: redeemData, install: installData });
      }

      return res.json({ success: true, redeem: redeemData });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  router.post('/packs/:packId/install', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { packId } = req.params;
      const { tenantId } = req.body || {};
      if (!UUID_RE.test(packId) || !UUID_RE.test(String(tenantId || ''))) {
        return res.status(400).json({ success: false, error: 'packId et tenantId (UUID) requis.' });
      }

      const { data, error } = await ctx.userDb.rpc('install_pack_for_tenant', {
        p_pack_id: packId,
        p_tenant_id: String(tenantId),
      });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json(data);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  router.get('/tenants/:tenantId/installs', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { tenantId } = req.params;
      if (!(await checkTenantAccess(ctx.userDb, tenantId))) {
        return res.status(403).json({ success: false, error: 'Accès refusé à cette boutique.' });
      }

      const { data, error } = await ctx.userDb
        .from('plr_pack_installs')
        .select('id, pack_id, installed_version, created_at, plr_packs(title, version, allow_updates, cover_url)')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false });

      if (error) return res.status(400).json({ success: false, error: error.message });
      const installs = (data || []).map((row: any) => {
        const pack = Array.isArray(row.plr_packs) ? row.plr_packs[0] : row.plr_packs;
        return {
          ...row,
          pack,
          update_available: Boolean(pack?.allow_updates && Number(pack?.version || 1) > Number(row.installed_version || 1)),
        };
      });
      return res.json({ success: true, installs });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  router.post('/installs/:installId/update', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { installId } = req.params;
      if (!UUID_RE.test(installId)) return res.status(400).json({ success: false, error: 'installId invalide.' });

      const { overwriteCustomized = false } = req.body || {};
      const { data, error } = await ctx.userDb.rpc('plr_apply_pack_update', {
        p_install_id: installId,
        p_overwrite_customized: Boolean(overwriteCustomized),
      });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json(data);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. GESTION DES COURS, DOSSIERS (MODULES), LEÇONS & CADEAUX (MARCHAND)
  // ═══════════════════════════════════════════════════════════════════════════

  router.get('/tenants/:tenantId/courses', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { tenantId } = req.params;
      if (!(await checkTenantAccess(ctx.userDb, tenantId))) {
        return res.status(403).json({ success: false, error: 'Accès refusé.' });
      }

      const { data: courses, error } = await ctx.userDb
        .from('plr_courses')
        .select('*, plr_modules(*, plr_lessons(*))')
        .eq('tenant_id', tenantId)
        .is('pack_id', null)
        .order('position', { ascending: true });

      if (error) return res.status(400).json({ success: false, error: error.message });

      const sorted = (courses || []).map((c: any) => ({
        ...c,
        modules: (c.plr_modules || [])
          .sort((a: any, b: any) => (a.position || 0) - (b.position || 0))
          .map((m: any) => ({
            ...m,
            lessons: (m.plr_lessons || []).sort((a: any, b: any) => (a.position || 0) - (b.position || 0)),
          })),
      }));

      return res.json({ success: true, courses: sorted });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  router.patch('/courses/:courseId', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { courseId } = req.params;
      if (!UUID_RE.test(courseId)) return res.status(400).json({ success: false, error: 'courseId invalide.' });

      const allowed = [
        'title', 'description', 'thumbnail_url', 'logo_url', 'branding',
        'pricing_model', 'billing_interval', 'price', 'certificate_enabled', 'is_published', 'position',
      ];
      const patch: Record<string, any> = {};
      for (const key of allowed) {
        if (req.body && Object.prototype.hasOwnProperty.call(req.body, key)) {
          patch[key] = req.body[key];
        }
      }
      if (Object.keys(patch).length === 0) {
        return res.status(400).json({ success: false, error: 'Aucun champ à mettre à jour.' });
      }

      const { data, error } = await ctx.userDb
        .from('plr_courses')
        .update(patch)
        .eq('id', courseId)
        .select('*')
        .single();

      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, course: data });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  router.post('/modules/:moduleId/active', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { moduleId } = req.params;
      if (!UUID_RE.test(moduleId)) return res.status(400).json({ success: false, error: 'moduleId invalide.' });

      const active = req.body?.active !== false;
      const { data, error } = await ctx.userDb.rpc('plr_set_module_active', {
        p_module_id: moduleId,
        p_active: active,
      });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json(data);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  router.patch('/modules/:moduleId', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { moduleId } = req.params;
      if (!UUID_RE.test(moduleId)) return res.status(400).json({ success: false, error: 'moduleId invalide.' });

      const patch: Record<string, any> = {};
      for (const k of ['title', 'description', 'drip_delay_days', 'position']) {
        if (req.body && Object.prototype.hasOwnProperty.call(req.body, k)) patch[k] = req.body[k];
      }
      const { data, error } = await ctx.userDb
        .from('plr_modules')
        .update(patch)
        .eq('id', moduleId)
        .select('*')
        .single();
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, module: data });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  router.patch('/lessons/:lessonId', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { lessonId } = req.params;
      if (!UUID_RE.test(lessonId)) return res.status(400).json({ success: false, error: 'lessonId invalide.' });

      // Si le marchand lie une vidéo externe (YouTube, R2, Vimeo, URL externe), on passe par la RPC Copy-on-Write
      if (req.body?.media_provider && req.body.media_provider !== 's3') {
        const { error: repErr } = await ctx.userDb.rpc('plr_replace_lesson_media', {
          p_lesson_id: lessonId,
          p_new_provider: String(req.body.media_provider),
          p_new_ref: req.body.media_ref ? String(req.body.media_ref) : null,
          p_new_asset_id: null,
        });
        if (repErr) return res.status(400).json({ success: false, error: repErr.message });
      }

      const patch: Record<string, any> = { is_customized: true };
      for (const k of ['title', 'content_blocks', 'attachments', 'drip_delay_days', 'is_free_preview', 'position']) {
        if (req.body && Object.prototype.hasOwnProperty.call(req.body, k)) patch[k] = req.body[k];
      }

      const { data, error } = await ctx.userDb
        .from('plr_lessons')
        .update(patch)
        .eq('id', lessonId)
        .select('*')
        .single();
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json({ success: true, lesson: data });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  router.post('/courses/:courseId/gift-codes', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { courseId } = req.params;
      if (!UUID_RE.test(courseId)) return res.status(400).json({ success: false, error: 'courseId invalide.' });

      const { maxUses = 1, expiresAt = null, recipientNote = null } = req.body || {};
      const { data, error } = await ctx.userDb.rpc('plr_create_gift_code', {
        p_course_id: courseId,
        p_max_uses: Number(maxUses) || 1,
        p_expires_at: expiresAt || null,
        p_recipient_note: recipientNote || null,
      });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json(data);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. COPY-ON-WRITE VIDÉO S3 (PRESIGN PUT -> CONFIRMATION -> REFCOUNT DELETE)
  // ═══════════════════════════════════════════════════════════════════════════

  router.post('/lessons/:lessonId/video/presign', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { lessonId } = req.params;
      if (!UUID_RE.test(lessonId)) return res.status(400).json({ success: false, error: 'lessonId invalide.' });

      const { data: lesson, error: lErr } = await ctx.userDb
        .from('plr_lessons')
        .select('id, tenant_id, course_id')
        .eq('id', lessonId)
        .single();
      if (lErr || !lesson) return res.status(404).json({ success: false, error: 'Leçon introuvable ou accès refusé.' });

      const fileName = String(req.body?.fileName || `lesson_${Date.now()}.mp4`);
      const mimeType = String(req.body?.mimeType || req.body?.fileType || 'video/mp4');
      const sizeBytes = req.body?.sizeBytes ? Number(req.body.sizeBytes) : null;

      if (!/^(video|audio)\/[a-z0-9.+-]+$/i.test(mimeType)) {
        return res.status(400).json({ success: false, error: 'Seuls les fichiers vidéo ou audio sont autorisés.' });
      }

      const ext = (fileName.match(/\.([a-zA-Z0-9]{2,5})$/)?.[1] || 'mp4').toLowerCase();
      const safeBase = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.[^.]+$/, '').slice(0, 64);
      const storageKey = `tenants/${lesson.tenant_id}/lessons/${lesson.id}/${Date.now()}_${safeBase}.${ext}`;

      const { data: asset, error: aErr } = await ctx.adminDb
        .from('plr_media_assets')
        .insert({
          owner_tenant_id: lesson.tenant_id,
          provider: 's3',
          storage_key: storageKey,
          mime_type: mimeType,
          size_bytes: sizeBytes,
          is_shared: false,
          status: 'pending',
          ref_count: 0,
          created_by: ctx.user.id,
        })
        .select('id, storage_key')
        .single();

      if (aErr || !asset) {
        return res.status(500).json({ success: false, error: aErr?.message || 'Erreur création asset média' });
      }

      const { region, bucket, accessKeyId, secretAccessKey } = getS3Config();
      if (!accessKeyId || !secretAccessKey) {
        if (process.env.NODE_ENV === 'production') {
          return res.status(503).json({ success: false, code: 'S3_NOT_CONFIGURED', error: 'Clés AWS S3 manquantes.' });
        }
        return res.json({
          success: true,
          mock: true,
          assetId: asset.id,
          storageKey,
          uploadUrl: `https://${bucket}.s3.${region}.amazonaws.com/${storageKey}?mock=true`,
          expiresIn: 900,
        });
      }

      const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');
      const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
      const s3 = new S3Client({ region, credentials: { accessKeyId, secretAccessKey } });
      const uploadUrl = await getSignedUrl(
        s3,
        new PutObjectCommand({ Bucket: bucket, Key: storageKey, ContentType: mimeType }),
        { expiresIn: 900 }
      );

      return res.json({
        success: true,
        assetId: asset.id,
        storageKey,
        uploadUrl,
        expiresIn: 900,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur presign vidéo' });
    }
  });

  router.post('/lessons/:lessonId/video/confirm', async (req: Request, res: Response) => {
    try {
      const ctx = await resolveMerchant(req);
      if (!ctx) return res.status(401).json({ success: false, error: 'Authentification requise.' });
      const { lessonId } = req.params;
      const { assetId } = req.body || {};
      if (!UUID_RE.test(lessonId) || !UUID_RE.test(String(assetId || ''))) {
        return res.status(400).json({ success: false, error: 'lessonId et assetId (UUID) requis.' });
      }

      const { data: asset, error: aErr } = await ctx.adminDb
        .from('plr_media_assets')
        .select('id, owner_tenant_id, storage_key, provider')
        .eq('id', assetId)
        .single();
      if (aErr || !asset) return res.status(404).json({ success: false, error: 'Asset introuvable.' });

      const { data: rpcRes, error: rpcErr } = await ctx.userDb.rpc('plr_replace_lesson_media', {
        p_lesson_id: lessonId,
        p_new_provider: asset.provider,
        p_new_ref: asset.storage_key,
        p_new_asset_id: asset.id,
      });
      if (rpcErr) return res.status(400).json({ success: false, error: rpcErr.message });

      // Nettoyage S3 sécurisé UNIQUEMENT si ref_count === 0 et hors préfixe `shared/`
      let deletedOldFromS3 = false;
      if (
        rpcRes?.should_delete_s3 === true &&
        typeof rpcRes.old_storage_key === 'string' &&
        !rpcRes.old_storage_key.startsWith('shared/')
      ) {
        const { region, bucket, accessKeyId, secretAccessKey } = getS3Config();
        if (accessKeyId && secretAccessKey) {
          try {
            const { S3Client, DeleteObjectCommand } = await import('@aws-sdk/client-s3');
            const s3 = new S3Client({ region, credentials: { accessKeyId, secretAccessKey } });
            await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: rpcRes.old_storage_key }));
            deletedOldFromS3 = true;
          } catch (delErr: any) {
            console.warn('[PLR S3 DELETE] Échec suppression ancien fichier isolé:', delErr?.message);
          }
        }
      }

      return res.json({
        success: true,
        ...rpcRes,
        storageKey: asset.storage_key,
        deletedOldFromS3,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur confirmation vidéo' });
    }
  });

  // Purge des uploads interrompus (status = 'pending' > 24h) — réservé au cron / admin interne
  router.post('/media/purge-pending', async (req: Request, res: Response) => {
    const internalSecret = process.env.ADMIN_API_KEY || process.env.INTERNAL_API_SECRET || '';
    const provided = String(req.headers['x-admin-api-key'] || req.headers['x-internal-secret'] || '');
    if (!internalSecret || !timingSafeEqualStr(provided, internalSecret)) {
      return res.status(403).json({ success: false, error: 'Clé interne requise.' });
    }
    const adminDb = getAdminClient();
    if (!adminDb) return res.status(503).json({ success: false, error: 'Supabase non configuré.' });

    const cutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: stale } = await adminDb
      .from('plr_media_assets')
      .select('id, storage_key')
      .eq('status', 'pending')
      .eq('is_shared', false)
      .lt('created_at', cutoffIso)
      .limit(100);

    let purged = 0;
    const { region, bucket, accessKeyId, secretAccessKey } = getS3Config();
    let s3: any = null;
    let DeleteObjectCommandRef: any = null;
    if (accessKeyId && secretAccessKey && stale && stale.length > 0) {
      const mod = await import('@aws-sdk/client-s3');
      s3 = new mod.S3Client({ region, credentials: { accessKeyId, secretAccessKey } });
      DeleteObjectCommandRef = mod.DeleteObjectCommand;
    }

    for (const item of stale || []) {
      if (item.storage_key && !item.storage_key.startsWith('shared/') && s3 && DeleteObjectCommandRef) {
        try {
          await s3.send(new DeleteObjectCommandRef({ Bucket: bucket, Key: item.storage_key }));
        } catch {}
      }
      await adminDb.from('plr_media_assets').update({ status: 'deleted' }).eq('id', item.id);
      purged += 1;
    }

    return res.json({ success: true, purged });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. VITRINE & ESPACE ÉTUDIANT + LECTURE SÉCURISÉE CLOUDFRONT
  // ═══════════════════════════════════════════════════════════════════════════

  router.get('/storefront/:tenantId/courses', async (req: Request, res: Response) => {
    try {
      const adminDb = getAdminClient();
      if (!adminDb) return res.json({ success: true, courses: [] });
      const tenantId = await resolveTenantUuid(adminDb, req.params.tenantId);
      if (!tenantId) return res.json({ success: true, courses: [] });

      const { data, error } = await adminDb
        .from('plr_courses')
        .select('id, tenant_id, title, description, thumbnail_url, logo_url, branding, pricing_model, billing_interval, price, certificate_enabled, position, plr_modules(id, is_active)')
        .eq('tenant_id', tenantId)
        .eq('is_published', true)
        .is('pack_id', null)
        .order('position', { ascending: true });

      if (error) return res.status(400).json({ success: false, error: error.message });

      const courses = (data || [])
        .map((c: any) => {
          const activeModules = (c.plr_modules || []).filter((m: any) => m.is_active).length;
          return {
            id: c.id,
            tenant_id: c.tenant_id,
            title: c.title,
            description: c.description,
            thumbnail_url: c.thumbnail_url,
            logo_url: c.logo_url,
            branding: c.branding,
            pricing_model: c.pricing_model,
            billing_interval: c.billing_interval,
            price: Number(c.price || 0),
            certificate_enabled: Boolean(c.certificate_enabled),
            active_modules_count: activeModules,
          };
        })
        .filter((c: any) => c.active_modules_count > 0);

      return res.json({ success: true, courses });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  router.post('/gift-codes/redeem', async (req: Request, res: Response) => {
    try {
      const adminDb = getAdminClient();
      if (!adminDb) return res.status(503).json({ success: false, error: 'Supabase non configuré.' });
      const student = await resolveStudentIdentity(req);
      if (!student) return res.status(401).json({ success: false, error: 'Connexion étudiante requise.' });

      const code = String(req.body?.code || '').trim();
      if (!code) return res.status(400).json({ success: false, error: 'Code cadeau requis.' });

      const { data, error } = await adminDb.rpc('plr_redeem_gift_code', {
        p_code: code,
        p_student_id: student.studentId,
        p_student_user_id: student.studentUserId,
        p_student_name: String(req.body?.studentName || student.name || 'Étudiant'),
        p_student_email: student.email,
      });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json(data);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur serveur' });
    }
  });

  router.get('/courses/:courseId/player', async (req: Request, res: Response) => {
    try {
      const adminDb = getAdminClient();
      if (!adminDb) return res.status(503).json({ success: false, error: 'Supabase non configuré.' });
      const { courseId } = req.params;
      if (!UUID_RE.test(courseId)) return res.status(400).json({ success: false, error: 'courseId invalide.' });

      const student = await resolveStudentIdentity(req);

      const { data: course, error: cErr } = await adminDb
        .from('plr_courses')
        .select('id, tenant_id, title, description, thumbnail_url, logo_url, branding, pricing_model, billing_interval, price, certificate_enabled, is_published')
        .eq('id', courseId)
        .single();
      if (cErr || !course) return res.status(404).json({ success: false, error: 'Formation introuvable.' });

      // Vérifie si l'utilisateur est gestionnaire (aperçu complet) ou étudiant inscrit
      let isManager = false;
      const merchantCtx = await resolveMerchant(req);
      if (merchantCtx) {
        isManager = await checkTenantAccess(merchantCtx.userDb, course.tenant_id);
      }

      let enrollment: any = null;
      if (student) {
        const { data: enr } = await adminDb
          .from('plr_enrollments')
          .select('*')
          .eq('course_id', courseId)
          .eq('student_id', student.studentId)
          .maybeSingle();
        if (enr) {
          const isExpired = Boolean(enr.expires_at && Date.parse(enr.expires_at) < Date.now());
          enrollment = { ...enr, is_expired: isExpired, is_valid: enr.status === 'active' && !isExpired };
        }
      }

      const { data: modulesRaw } = await adminDb
        .from('plr_modules')
        .select('id, title, description, position, is_active, drip_delay_days')
        .eq('course_id', courseId)
        .eq('is_active', true)
        .order('position', { ascending: true });

      const activeModuleIds = (modulesRaw || []).map((m: any) => m.id);
      const { data: lessonsRaw } = activeModuleIds.length
        ? await adminDb
            .from('plr_lessons')
            .select('id, module_id, title, content_blocks, media_provider, attachments, position, is_free_preview, drip_delay_days')
            .in('module_id', activeModuleIds)
            .order('position', { ascending: true })
        : { data: [] };

      const completedSet = new Set<string>();
      if (enrollment?.id) {
        const { data: prog } = await adminDb
          .from('plr_lesson_progress')
          .select('lesson_id')
          .eq('enrollment_id', enrollment.id)
          .eq('completed', true);
        for (const p of prog || []) completedSet.add(p.lesson_id);
      }

      let totalLessons = 0;
      let completedLessons = 0;

      const modules = (modulesRaw || []).map((m: any) => {
        const modLessons = (lessonsRaw || [])
          .filter((l: any) => l.module_id === m.id)
          .map((l: any) => {
            totalLessons += 1;
            const isDone = completedSet.has(l.id);
            if (isDone) completedLessons += 1;

            const hasAccess = isManager || Boolean(enrollment?.is_valid) || Boolean(l.is_free_preview);
            const drip = isManager || l.is_free_preview
              ? { unlocked: true, unlockAt: null, delayDays: 0 }
              : computeDripUnlock(enrollment?.enrolled_at, m.drip_delay_days, l.drip_delay_days);

            const unlocked = hasAccess && drip.unlocked;
            return {
              id: l.id,
              module_id: l.module_id,
              title: l.title,
              position: l.position,
              media_provider: l.media_provider,
              is_free_preview: Boolean(l.is_free_preview),
              drip_delay_days: Number(m.drip_delay_days || 0) + Number(l.drip_delay_days || 0),
              unlock_at: drip.unlockAt,
              unlocked,
              completed: isDone,
              // Contenu texte et pièces jointes masqués côté serveur tant que la leçon est verrouillée
              content_blocks: unlocked ? l.content_blocks : [],
              attachments: unlocked ? l.attachments : [],
            };
          });

        return {
          ...m,
          lessons: modLessons,
        };
      });

      const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

      let certificate: any = null;
      if (enrollment?.id) {
        const { data: cert } = await adminDb
          .from('plr_certificates')
          .select('certificate_number, student_name, course_title, store_name, issued_at')
          .eq('enrollment_id', enrollment.id)
          .maybeSingle();
        certificate = cert || null;
      }

      const { data: comments } = enrollment?.is_valid || isManager
        ? await adminDb
            .from('plr_lesson_comments')
            .select('id, lesson_id, author_name, author_role, body, created_at')
            .eq('course_id', courseId)
            .order('created_at', { ascending: false })
            .limit(100)
        : { data: [] };

      return res.json({
        success: true,
        course,
        is_manager: isManager,
        enrollment,
        progress: {
          completed: completedLessons,
          total: totalLessons,
          percent: progressPercent,
        },
        modules,
        comments: comments || [],
        certificate,
        cloudfront_signing_active: isCloudFrontSigningConfigured(),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur lecteur' });
    }
  });

  // Lecture vidéo sécurisée : vérifie droits + module actif + expiration + drip -> URL signée CloudFront
  router.get('/lessons/:lessonId/play', async (req: Request, res: Response) => {
    try {
      const adminDb = getAdminClient();
      if (!adminDb) return res.status(503).json({ success: false, error: 'Supabase non configuré.' });
      const { lessonId } = req.params;
      if (!UUID_RE.test(lessonId)) return res.status(400).json({ success: false, error: 'lessonId invalide.' });

      const { data: lesson, error: lErr } = await adminDb
        .from('plr_lessons')
        .select('id, tenant_id, course_id, module_id, media_provider, media_ref, is_free_preview, drip_delay_days, plr_modules(is_active, drip_delay_days)')
        .eq('id', lessonId)
        .single();

      if (lErr || !lesson) return res.status(404).json({ success: false, error: 'Leçon introuvable.' });

      const mod = Array.isArray((lesson as any).plr_modules) ? (lesson as any).plr_modules[0] : (lesson as any).plr_modules;

      let isManager = false;
      const merchantCtx = await resolveMerchant(req);
      if (merchantCtx) {
        isManager = await checkTenantAccess(merchantCtx.userDb, lesson.tenant_id);
      }

      if (!isManager && !mod?.is_active) {
        return res.status(403).json({ success: false, code: 'MODULE_INACTIVE', error: 'Ce dossier n\'est pas encore publié.' });
      }

      if (!isManager && !lesson.is_free_preview) {
        const student = await resolveStudentIdentity(req);
        if (!student) {
          return res.status(401).json({ success: false, code: 'AUTH_REQUIRED', error: 'Connexion requise pour lire cette leçon.' });
        }

        const { data: enr } = await adminDb
          .from('plr_enrollments')
          .select('*')
          .eq('course_id', lesson.course_id)
          .eq('student_id', student.studentId)
          .maybeSingle();

        if (!enr || enr.status !== 'active') {
          return res.status(403).json({ success: false, code: 'ENROLLMENT_REQUIRED', error: 'Accès réservé aux inscrits.' });
        }
        if (enr.expires_at && Date.parse(enr.expires_at) < Date.now()) {
          return res.status(403).json({ success: false, code: 'SUBSCRIPTION_EXPIRED', error: 'Votre abonnement a expiré.' });
        }

        const drip = computeDripUnlock(enr.enrolled_at, mod?.drip_delay_days || 0, lesson.drip_delay_days || 0);
        if (!drip.unlocked) {
          return res.status(403).json({
            success: false,
            code: 'DRIP_LOCKED',
            unlockAt: drip.unlockAt,
            error: 'Cette leçon sera débloquée prochainement (diffusion goutte-à-goutte).',
          });
        }
      }

      const provider = String(lesson.media_provider || 'none');
      const ref = String(lesson.media_ref || '').trim();
      if (provider === 'none' || !ref) {
        return res.json({ success: true, provider: 'none', playUrl: null, signed: false });
      }

      if (provider === 's3') {
        const signed = signCloudFrontUrl({
          resourcePath: ref,
          expiresInSeconds: 600,
          ipAddress: getClientIp(req),
        });
        return res.json({
          success: true,
          provider: 's3',
          playUrl: signed.url,
          signed: signed.signed,
          expiresAt: signed.expiresAt,
          delivery: signed.provider,
        });
      }

      // YouTube, Vimeo, R2, ou lien externe déjà hébergé
      return res.json({
        success: true,
        provider,
        playUrl: ref,
        signed: false,
        externalNotice: provider === 'youtube' || provider === 'external'
          ? 'Source vidéo externe (protection CloudFront réservée aux vidéos S3).'
          : undefined,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur lecture vidéo' });
    }
  });

  router.post('/lessons/:lessonId/progress', async (req: Request, res: Response) => {
    try {
      const adminDb = getAdminClient();
      if (!adminDb) return res.status(503).json({ success: false, error: 'Supabase non configuré.' });
      const student = await resolveStudentIdentity(req);
      if (!student) return res.status(401).json({ success: false, error: 'Connexion étudiante requise.' });

      const { lessonId } = req.params;
      if (!UUID_RE.test(lessonId)) return res.status(400).json({ success: false, error: 'lessonId invalide.' });

      const { data: lesson } = await adminDb.from('plr_lessons').select('id, course_id').eq('id', lessonId).single();
      if (!lesson) return res.status(404).json({ success: false, error: 'Leçon introuvable.' });

      const { data: enr } = await adminDb
        .from('plr_enrollments')
        .select('id, status, expires_at')
        .eq('course_id', lesson.course_id)
        .eq('student_id', student.studentId)
        .maybeSingle();

      if (!enr || enr.status !== 'active' || (enr.expires_at && Date.parse(enr.expires_at) < Date.now())) {
        return res.status(403).json({ success: false, error: 'Inscription active requise.' });
      }

      const completed = req.body?.completed !== false;
      const watchSeconds = Math.max(0, Number(req.body?.watchSeconds || 0));

      const { error: pErr } = await adminDb.from('plr_lesson_progress').upsert(
        {
          enrollment_id: enr.id,
          lesson_id: lessonId,
          completed,
          watch_seconds: watchSeconds,
          completed_at: new Date().toISOString(),
        },
        { onConflict: 'enrollment_id,lesson_id' }
      );
      if (pErr) return res.status(400).json({ success: false, error: pErr.message });

      // Tentative d'émission automatique du certificat si 100 % atteint
      let certificate: any = null;
      if (completed) {
        const { data: certData } = await adminDb.rpc('plr_issue_certificate', { p_enrollment_id: enr.id });
        if (certData?.success) certificate = certData;
      }

      return res.json({ success: true, lessonId, completed, certificate });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur progression' });
    }
  });

  router.post('/lessons/:lessonId/comments', async (req: Request, res: Response) => {
    try {
      const adminDb = getAdminClient();
      if (!adminDb) return res.status(503).json({ success: false, error: 'Supabase non configuré.' });
      const { lessonId } = req.params;
      const body = String(req.body?.body || '').trim();
      if (!UUID_RE.test(lessonId) || !body) {
        return res.status(400).json({ success: false, error: 'lessonId et message requis.' });
      }

      const { data: lesson } = await adminDb.from('plr_lessons').select('id, tenant_id, course_id').eq('id', lessonId).single();
      if (!lesson) return res.status(404).json({ success: false, error: 'Leçon introuvable.' });

      let authorId = '';
      let authorName = 'Étudiant';
      let authorRole: 'student' | 'instructor' = 'student';

      const merchantCtx = await resolveMerchant(req);
      if (merchantCtx && (await checkTenantAccess(merchantCtx.userDb, lesson.tenant_id))) {
        authorId = merchantCtx.user.id;
        authorName = String(req.body?.authorName || merchantCtx.user.user_metadata?.full_name || 'Formateur');
        authorRole = 'instructor';
      } else {
        const student = await resolveStudentIdentity(req);
        if (!student) return res.status(401).json({ success: false, error: 'Connexion requise.' });
        const { data: enr } = await adminDb
          .from('plr_enrollments')
          .select('id, student_name, status, expires_at')
          .eq('course_id', lesson.course_id)
          .eq('student_id', student.studentId)
          .maybeSingle();
        if (!enr || enr.status !== 'active' || (enr.expires_at && Date.parse(enr.expires_at) < Date.now())) {
          return res.status(403).json({ success: false, error: 'Inscription active requise pour commenter.' });
        }
        authorId = student.studentId;
        authorName = String(req.body?.authorName || enr.student_name || student.name);
      }

      const { data: comment, error: cErr } = await adminDb
        .from('plr_lesson_comments')
        .insert({
          tenant_id: lesson.tenant_id,
          course_id: lesson.course_id,
          lesson_id: lessonId,
          author_id: authorId,
          author_name: authorName,
          author_role: authorRole,
          body: body.slice(0, 2000),
        })
        .select('*')
        .single();

      if (cErr) return res.status(400).json({ success: false, error: cErr.message });
      return res.json({ success: true, comment });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur commentaire' });
    }
  });

  router.post('/courses/:courseId/certificate', async (req: Request, res: Response) => {
    try {
      const adminDb = getAdminClient();
      if (!adminDb) return res.status(503).json({ success: false, error: 'Supabase non configuré.' });
      const student = await resolveStudentIdentity(req);
      if (!student) return res.status(401).json({ success: false, error: 'Connexion étudiante requise.' });
      const { courseId } = req.params;
      if (!UUID_RE.test(courseId)) return res.status(400).json({ success: false, error: 'courseId invalide.' });

      const { data: enr } = await adminDb
        .from('plr_enrollments')
        .select('id')
        .eq('course_id', courseId)
        .eq('student_id', student.studentId)
        .maybeSingle();
      if (!enr) return res.status(403).json({ success: false, error: 'Inscription introuvable.' });

      const { data, error } = await adminDb.rpc('plr_issue_certificate', { p_enrollment_id: enr.id });
      if (error) return res.status(400).json({ success: false, error: error.message });
      return res.json(data);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur certificat' });
    }
  });

  router.get('/certificates/verify/:certificateNumber', async (req: Request, res: Response) => {
    try {
      const adminDb = getAdminClient();
      if (!adminDb) return res.status(503).json({ success: false, error: 'Supabase non configuré.' });
      const num = String(req.params.certificateNumber || '').trim().toUpperCase();
      const { data, error } = await adminDb
        .from('plr_certificates')
        .select('certificate_number, student_name, course_title, store_name, issued_at')
        .eq('certificate_number', num)
        .maybeSingle();
      if (error || !data) return res.status(404).json({ success: false, valid: false, error: 'Certificat introuvable.' });
      return res.json({ success: true, valid: true, certificate: data });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur vérification' });
    }
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. WEBHOOK PAIEMENT IDEMPOTENT (NA-NA SWITCH -> LICENCE OU ENROLLMENT)
  // ═══════════════════════════════════════════════════════════════════════════

  router.post('/webhooks/payment', async (req: Request, res: Response) => {
    try {
      const secret = process.env.PAYMENT_WEBHOOK_SECRET || process.env.INTERNAL_API_SECRET || '';
      const provided = String(
        req.headers['x-webhook-secret'] || req.headers['x-internal-secret'] || ''
      ).trim();
      if (!secret || !timingSafeEqualStr(provided, secret)) {
        return res.status(401).json({ success: false, error: 'Signature webhook invalide.' });
      }

      const adminDb = getAdminClient();
      if (!adminDb) return res.status(503).json({ success: false, error: 'Supabase non configuré.' });

      const { kind, paymentRef, packId, tenantId, courseId, studentId, studentUserId, studentName, studentEmail, studentPhone, pricingModel, billingInterval } = req.body || {};
      if (!paymentRef) return res.status(400).json({ success: false, error: 'paymentRef obligatoire.' });

      if (kind === 'plr_pack_license') {
        if (!UUID_RE.test(String(packId || '')) || !UUID_RE.test(String(tenantId || ''))) {
          return res.status(400).json({ success: false, error: 'packId et tenantId (UUID) requis.' });
        }
        const { data, error } = await adminDb.rpc('plr_grant_license_from_payment', {
          p_pack_id: String(packId),
          p_tenant_id: String(tenantId),
          p_payment_ref: String(paymentRef),
        });
        if (error) return res.status(400).json({ success: false, error: error.message });
        return res.json(data);
      }

      if (kind === 'plr_course_enrollment') {
        if (!UUID_RE.test(String(courseId || '')) || !studentId) {
          return res.status(400).json({ success: false, error: 'courseId (UUID) et studentId requis.' });
        }
        const { data, error } = await adminDb.rpc('plr_grant_enrollment', {
          p_course_id: String(courseId),
          p_student_id: String(studentId),
          p_student_user_id: studentUserId && UUID_RE.test(String(studentUserId)) ? String(studentUserId) : null,
          p_student_name: String(studentName || 'Étudiant'),
          p_student_email: studentEmail ? String(studentEmail) : null,
          p_student_phone: studentPhone ? String(studentPhone) : null,
          p_pricing_model: String(pricingModel || 'lifetime'),
          p_billing_interval: billingInterval ? String(billingInterval) : null,
          p_payment_ref: String(paymentRef),
        });
        if (error) return res.status(400).json({ success: false, error: error.message });
        return res.json(data);
      }

      return res.status(400).json({ success: false, error: 'Type kind non reconnu (plr_pack_license | plr_course_enrollment).' });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Erreur webhook PLR' });
    }
  });

  app.use('/api/plr', router);
}
