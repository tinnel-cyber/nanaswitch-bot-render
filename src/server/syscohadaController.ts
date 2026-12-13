import fs from 'fs';
import path from 'path';
import { Express, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://wsxnznobeefrsoicjqte.supabase.co';
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  '';

const supabaseAdmin = supabaseKey
  ? createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

const ACCOUNTING_FILE = path.resolve(
  process.env.DATA_DIR || path.join(process.cwd(), 'data'),
  'syscohada_accounting.json'
);

interface StoreAccountingPayload {
  ledger: any[];
  customPlan: any[];
  zReports: any[];
  updatedAt: string;
}

function readAccountingStore(): Record<string, StoreAccountingPayload> {
  try {
    if (fs.existsSync(ACCOUNTING_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ACCOUNTING_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

function writeAccountingStore(store: Record<string, StoreAccountingPayload>): void {
  try {
    fs.mkdirSync(path.dirname(ACCOUNTING_FILE), { recursive: true });
    fs.writeFileSync(ACCOUNTING_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.warn('[SYSCOHADA SAVE WARN]', err);
  }
}

async function resolveAccountingAuthUid(req: Request): Promise<string | null> {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !supabaseAdmin) return null;
  try {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (!error && data?.user?.id) return data.user.id;
  } catch {}
  return null;
}

async function verifyAccountingStoreOwnership(authUid: string, storeId: string): Promise<boolean> {
  const clean = String(storeId || '').trim();
  if (!authUid || !clean) return false;
  if (clean === authUid || clean === 'default') return true;
  if (!supabaseAdmin) return false;
  try {
    const { data: tRow } = await supabaseAdmin
      .from('tenants')
      .select('id, owner_id')
      .or(`id.eq.${clean},slug.eq.${clean}`)
      .maybeSingle();
    if (tRow?.owner_id && String(tRow.owner_id) === authUid) return true;

    const tid = tRow?.id ? String(tRow.id) : clean;
    const { data: mem } = await supabaseAdmin
      .from('tenant_members')
      .select('id')
      .eq('tenant_id', tid)
      .eq('user_id', authUid)
      .in('role', ['owner', 'admin'])
      .maybeSingle();
    if (mem?.id) return true;

    const { data: collab } = await supabaseAdmin
      .from('store_collaborators')
      .select('permissions')
      .or(`tenant_id.eq.${tid},store_slug.eq.${clean}`)
      .eq('manager_user_id', authUid)
      .in('status', ['active', 'pending_transfer'])
      .maybeSingle();
    if (collab?.permissions?.can_manage_orders === true) return true;
  } catch {
    return false;
  }
  return false;
}

export function attachSyscohadaRoutes(app: Express): void {
  // GET /api/accounting/syscohada?storeId=...
  app.get('/api/accounting/syscohada', async (req: Request, res: Response) => {
    const authUid = await resolveAccountingAuthUid(req);
    if (!authUid) {
      res.status(401).json({ success: false, error: 'Authentification requise.' });
      return;
    }
    const storeId = String(req.query.storeId || authUid).trim();
    if (!(await verifyAccountingStoreOwnership(authUid, storeId))) {
      res.status(403).json({ success: false, error: 'Accès interdit aux rapports Z d\'une autre boutique.' });
      return;
    }
    const store = readAccountingStore();
    const payload = store[storeId] || {
      ledger: [],
      customPlan: [],
      zReports: [],
      updatedAt: new Date().toISOString(),
    };
    res.json({ success: true, storeId, ...payload });
  });

  // POST /api/accounting/syscohada/sync
  app.post('/api/accounting/syscohada/sync', async (req: Request, res: Response) => {
    const authUid = await resolveAccountingAuthUid(req);
    if (!authUid) {
      res.status(401).json({ success: false, error: 'Authentification requise.' });
      return;
    }
    const { storeId, ledger, customPlan, zReports } = req.body || {};
    const cleanStoreId = String(storeId || authUid).trim();
    if (!(await verifyAccountingStoreOwnership(authUid, cleanStoreId))) {
      res.status(403).json({ success: false, error: 'Synchronisation comptable interdite pour une autre boutique.' });
      return;
    }
    const store = readAccountingStore();
    const existing = store[cleanStoreId] || {
      ledger: [],
      customPlan: [],
      zReports: [],
      updatedAt: new Date().toISOString(),
    };

    // Fusion par ID pour éviter toute perte d'écriture entre appareils
    const mergeById = (incoming: any[], current: any[], key: string, maxItems: number) => {
      if (!Array.isArray(incoming)) return current;
      const map = new Map<string, any>();
      for (const item of incoming) {
        if (item && item[key]) map.set(String(item[key]), item);
      }
      for (const item of current) {
        if (item && item[key] && !map.has(String(item[key]))) {
          map.set(String(item[key]), item);
        }
      }
      return Array.from(map.values()).slice(0, maxItems);
    };

    const nextPayload: StoreAccountingPayload = {
      ledger: mergeById(ledger, existing.ledger, 'id', 3000),
      customPlan: mergeById(customPlan, existing.customPlan, 'code', 300),
      zReports: mergeById(zReports, existing.zReports, 'zNumber', 200),
      updatedAt: new Date().toISOString(),
    };

    store[cleanStoreId] = nextPayload;
    writeAccountingStore(store);

    res.json({ success: true, storeId: cleanStoreId, ...nextPayload });
  });
}
