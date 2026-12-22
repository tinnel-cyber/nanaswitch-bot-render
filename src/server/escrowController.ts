import crypto from 'crypto';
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

const ESCROW_KYC_THRESHOLD_XOF = Math.max(0, Number(process.env.ESCROW_KYC_MIN_XOF ?? 10000));

interface EscrowTxRecord {
  transactionId: string;
  chatId: string;
  messageId: string;
  itemTitle: string;
  amount: number;
  currency: string;
  buyerId: string;
  sellerId: string;
  status: 'pending' | 'locked' | 'released';
  paymentUrl: string;
  createdAt: string;
  lockedAt?: string;
  releasedAt?: string;
}

const ESCROW_TX_STORE = new Map<string, EscrowTxRecord>();
const ESCROW_RELEASE_LOCKS = new Set<string>();

async function resolveEscrowAuthUid(req: Request): Promise<string | null> {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !supabaseAdmin) return null;
  try {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (!error && data?.user?.id) return data.user.id;
  } catch {}
  return null;
}

/**
 * Vérifie côté serveur que le vendeur/prestataire possède un dossier KYC validé
 * (dans `merchants`, `merchant_universes`, ou `data/kyc_submissions.json`).
 */
async function isSellerKycVerified(sellerOrStoreId: string): Promise<{ verified: boolean; level: string }> {
  const cleanId = String(sellerOrStoreId || '').trim();
  if (!cleanId) return { verified: false, level: 'none' };

  const VALID_KYC = new Set(['full', 'verified', 'approved']);

  // 1. Vérification Supabase (merchants + merchant_universes)
  if (supabaseAdmin) {
    try {
      const { data: merchantRow } = await supabaseAdmin
        .from('merchants')
        .select('kyc_status')
        .or(`id.eq.${cleanId},user_id.eq.${cleanId},store_id.eq.${cleanId}`)
        .limit(1)
        .maybeSingle();
      const mStatus = String(merchantRow?.kyc_status || '').toLowerCase();
      if (VALID_KYC.has(mStatus)) {
        return { verified: true, level: mStatus };
      }

      const { data: univRow } = await supabaseAdmin
        .from('merchant_universes')
        .select('kyc_status')
        .or(`id.eq.${cleanId},owner_id.eq.${cleanId}`)
        .limit(1)
        .maybeSingle();
      const uStatus = String(univRow?.kyc_status || '').toLowerCase();
      if (VALID_KYC.has(uStatus)) {
        return { verified: true, level: uStatus };
      }
    } catch {}
  }

  // 2. Vérification registre local kyc_submissions.json
  try {
    const kycFile = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'), 'kyc_submissions.json');
    if (fs.existsSync(kycFile)) {
      const list = JSON.parse(fs.readFileSync(kycFile, 'utf8'));
      if (Array.isArray(list)) {
        const match = list.find(
          (s: any) =>
            (String(s.storeId || '') === cleanId || String(s.userId || '') === cleanId) &&
            VALID_KYC.has(String(s.status || '').toLowerCase())
        );
        if (match) return { verified: true, level: String(match.status) };
      }
    }
  } catch {}

  return { verified: false, level: 'unverified' };
}

async function generateGatewayCheckoutUrl(params: {
  transactionId: string;
  amount: number;
  currency: string;
  itemTitle: string;
  buyerPhone?: string;
  buyerName?: string;
}): Promise<string> {
  const cinetpayKey = process.env.CINETPAY_API_KEY || '';
  const cinetpaySiteId = process.env.CINETPAY_SITE_ID || '';

  if (cinetpayKey && cinetpaySiteId) {
    try {
      const resp = await fetch('https://api-checkout.cinetpay.com/v2/payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apikey: cinetpayKey,
          site_id: cinetpaySiteId,
          transaction_id: params.transactionId,
          amount: params.amount,
          currency: params.currency || 'XOF',
          description: `Séquestre Wameet : ${params.itemTitle}`.slice(0, 120),
          customer_name: params.buyerName || 'Client Wameet',
          customer_phone_number: params.buyerPhone || '',
          return_url: `https://nanasore.com/payment-success?escrowTx=${encodeURIComponent(params.transactionId)}`,
          notify_url: `${(process.env.API_URL || 'https://p02--nanaswitch-bot--p8yx28yyjhbx.code.run').replace(/\/+$/, '')}/api/escrow/webhook`,
          channels: 'ALL',
        }),
      });
      const json: any = await resp.json().catch(() => null);
      if (json?.data?.payment_url) {
        return String(json.data.payment_url);
      }
    } catch (e) {
      console.warn('[ESCROW CINETPAY INIT WARN]', e);
    }
  }

  return `https://checkout.cinetpay.com/payment/${encodeURIComponent(params.transactionId)}?amount=${params.amount}&currency=${encodeURIComponent(params.currency || 'XOF')}&title=${encodeURIComponent(params.itemTitle)}`;
}

export function attachEscrowRoutes(app: Express): void {
  // 1. POST /api/escrow/initiate — Crée une transaction séquestre et génère le lien Mobile Money
  app.post('/api/escrow/initiate', async (req: Request, res: Response) => {
    const authUid = await resolveEscrowAuthUid(req);
    if (!authUid) {
      res.status(401).json({ success: false, error: 'Authentification requise pour initier un séquestre.' });
      return;
    }

    const {
      chatId = '',
      messageId = '',
      transactionId: providedTx,
      itemTitle = 'Commande Séquestre',
      amount,
      currency = 'XOF',
      buyerPhone = '',
      buyerName = 'Client Wameet',
      buyerId,
      sellerId,
    } = req.body || {};

    const numericAmount = Math.round(Number(amount) || 0);
    if (numericAmount <= 0 || numericAmount > 50_000_000) {
      res.status(400).json({ success: false, error: 'Montant de séquestre invalide.' });
      return;
    }
    if (!sellerId) {
      res.status(400).json({ success: false, error: 'sellerId requis.' });
      return;
    }

    const cleanBuyerId = String(buyerId || authUid).trim();
    const cleanSellerId = String(sellerId).trim();
    if (cleanBuyerId === cleanSellerId) {
      res.status(400).json({ success: false, error: 'Auto-paiement séquestre non autorisé.' });
      return;
    }

    const transactionId =
      String(providedTx || '').trim() ||
      `escrow_tx_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

    const paymentUrl = await generateGatewayCheckoutUrl({
      transactionId,
      amount: numericAmount,
      currency: String(currency || 'XOF'),
      itemTitle: String(itemTitle),
      buyerPhone: String(buyerPhone),
      buyerName: String(buyerName),
    });

    const record: EscrowTxRecord = {
      transactionId,
      chatId: String(chatId),
      messageId: String(messageId),
      itemTitle: String(itemTitle).slice(0, 160),
      amount: numericAmount,
      currency: String(currency || 'XOF'),
      buyerId: cleanBuyerId,
      sellerId: cleanSellerId,
      status: 'pending',
      paymentUrl,
      createdAt: new Date().toISOString(),
    };
    ESCROW_TX_STORE.set(transactionId, record);

    if (supabaseAdmin) {
      try {
        await supabaseAdmin.from('escrow_transactions').upsert({
          transaction_id: transactionId,
          chat_id: String(chatId),
          message_id: String(messageId),
          item_title: record.itemTitle,
          amount: numericAmount,
          currency: record.currency,
          buyer_id: cleanBuyerId,
          seller_id: cleanSellerId,
          status: 'pending',
          payment_url: paymentUrl,
        });
      } catch {}

      if (messageId) {
        try {
          await supabaseAdmin
            .from('wameet_messages')
            .update({
              transaction_id: transactionId,
              escrow_status: 'pending',
            })
            .eq('id', String(messageId));
        } catch {}
      }
    }

    res.json({
      success: true,
      transactionId,
      paymentUrl,
      status: 'pending',
    });
  });

  // 2. POST /api/escrow/release — Libère les fonds séquestrés vers le vendeur (JWT + Verrou + Contrôle KYC vendeur)
  app.post('/api/escrow/release', async (req: Request, res: Response) => {
    const authUid = await resolveEscrowAuthUid(req);
    if (!authUid) {
      res.status(401).json({ success: false, error: 'Authentification requise pour libérer les fonds.' });
      return;
    }

    const { transactionId, chatId = '', messageId = '', buyerId, sellerId } = req.body || {};
    const cleanTx = String(transactionId || '').trim();
    const cleanMsgId = String(messageId || '').trim();
    const lockKey = cleanTx || cleanMsgId;

    if (!lockKey) {
      res.status(400).json({ success: false, error: 'transactionId ou messageId requis.' });
      return;
    }

    if (ESCROW_RELEASE_LOCKS.has(lockKey)) {
      res.status(409).json({ success: false, error: 'Libération déjà en cours pour cette transaction.' });
      return;
    }

    ESCROW_RELEASE_LOCKS.add(lockKey);
    try {
      const existing = cleanTx ? ESCROW_TX_STORE.get(cleanTx) : undefined;
      let resolvedSellerId = String(sellerId || existing?.sellerId || '').trim();
      let resolvedAmount = Number(existing?.amount || 0);

      if (existing) {
        if (existing.status === 'released') {
          res.json({ success: true, transactionId: cleanTx, status: 'released', deduplicated: true });
          return;
        }
        if (existing.buyerId && existing.buyerId !== authUid && buyerId !== authUid) {
          res.status(403).json({ success: false, error: 'Seul l’acheteur peut confirmer la réception.' });
          return;
        }
      }

      if (supabaseAdmin && cleanMsgId) {
        const { data: msgRow } = await supabaseAdmin
          .from('wameet_messages')
          .select('id, escrow_status, buyer_id, seller_id, amount')
          .eq('id', cleanMsgId)
          .maybeSingle();

        if (msgRow?.escrow_status === 'released') {
          res.json({ success: true, transactionId: cleanTx, status: 'released', deduplicated: true });
          return;
        }
        if (msgRow?.buyer_id && String(msgRow.buyer_id) !== authUid && buyerId !== authUid) {
          res.status(403).json({ success: false, error: 'Non autorisé à libérer cette transaction.' });
          return;
        }
        if (msgRow?.seller_id) resolvedSellerId = String(msgRow.seller_id);
        if (msgRow?.amount) resolvedAmount = Number(msgRow.amount);
      }

      // Contrôle KYC vendeur obligatoire au-dessus du seuil configuré
      if (resolvedSellerId && resolvedAmount >= ESCROW_KYC_THRESHOLD_XOF) {
        const kyc = await isSellerKycVerified(resolvedSellerId);
        if (!kyc.verified) {
          res.status(403).json({
            success: false,
            code: 'KYC_REQUIRED',
            error: `Vérification KYC requise pour le vendeur avant de libérer ${resolvedAmount.toLocaleString('fr-FR')} FCFA (seuil : ${ESCROW_KYC_THRESHOLD_XOF.toLocaleString('fr-FR')} FCFA).`,
          });
          return;
        }
      }

      if (existing) {
        existing.status = 'released';
        existing.releasedAt = new Date().toISOString();
      }

      if (supabaseAdmin) {
        if (cleanMsgId) {
          await supabaseAdmin
            .from('wameet_messages')
            .update({
              escrow_status: 'released',
              released_at: new Date().toISOString(),
            })
            .eq('id', cleanMsgId);
        }
        if (cleanTx) {
          await supabaseAdmin
            .from('escrow_transactions')
            .update({
              status: 'released',
              released_at: new Date().toISOString(),
            })
            .eq('transaction_id', cleanTx);
        }
      }

      // Crédit atomique du NaNa Wallet vendeur (idempotent sur ESCROW_REL_<lockKey>)
      let walletCredited = false;
      if (resolvedSellerId && resolvedAmount > 0 && supabaseAdmin) {
        try {
          const refId = `ESCROW_REL_${lockKey}`;
          const { data: uRow } = await supabaseAdmin
            .from('universes')
            .select('id, balances')
            .or(`id.eq.${resolvedSellerId},slug.eq.${resolvedSellerId}`)
            .limit(1)
            .maybeSingle();
          const { data: existingTx } = await supabaseAdmin
            .from('wallet_transactions')
            .select('id')
            .eq('id', refId)
            .maybeSingle();
          if (!existingTx) {
            await supabaseAdmin.from('wallet_transactions').insert({
              id: refId,
              universe_id: uRow?.id || resolvedSellerId,
              type: 'CREDIT',
              amount: resolvedAmount,
              status: 'COMPLETED',
              metadata: {
                transactionId: cleanTx,
                messageId: cleanMsgId,
                category: 'ESCROW_RELEASE',
                title: 'Déblocage Séquestre Escrow',
                payment_reference: refId,
              },
              created_at: new Date().toISOString(),
            });
            if (uRow?.id) {
              const b = (uRow.balances && typeof uRow.balances === 'object') ? { ...uRow.balances } : {};
              b.XOF = Math.max(0, (Number(b.XOF || 0) || 0) + resolvedAmount);
              await supabaseAdmin
                .from('universes')
                .update({ balances: b, updated_at: new Date().toISOString() })
                .eq('id', uRow.id);
              walletCredited = true;
            }
          } else {
            walletCredited = true;
          }
        } catch (creditErr: any) {
          console.warn('[ESCROW WALLET CREDIT WARN]', creditErr?.message || creditErr);
        }
      }

      res.json({
        success: true,
        transactionId: cleanTx,
        chatId,
        messageId: cleanMsgId,
        status: 'released',
        kycVerified: true,
        walletCredited,
        message: 'Fonds libérés avec succès au vendeur (contrôle KYC validé et NaNa Wallet crédité).',
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Erreur lors de la libération des fonds.' });
    } finally {
      ESCROW_RELEASE_LOCKS.delete(lockKey);
    }
  });

  // 3. POST /api/escrow/projects/release-check — Validation serveur + KYC pour Escrow Devis Pro (libération / retrait)
  app.post('/api/escrow/projects/release-check', async (req: Request, res: Response) => {
    const authUid = await resolveEscrowAuthUid(req);
    if (!authUid) {
      res.status(401).json({ success: false, error: 'Authentification requise.' });
      return;
    }
    const { storeId, amount = 0, action = 'withdraw' } = req.body || {};
    const numericAmount = Math.round(Number(amount) || 0);
    const kyc = await isSellerKycVerified(String(storeId || authUid));

    if (numericAmount >= ESCROW_KYC_THRESHOLD_XOF && !kyc.verified) {
      res.status(403).json({
        success: false,
        code: 'KYC_REQUIRED',
        error: `Dossier KYC requis pour ${action === 'withdraw' ? 'retirer' : 'libérer'} ${numericAmount.toLocaleString('fr-FR')} FCFA. Soumettez votre pièce d'identité dans Paramètres > KYC.`,
      });
      return;
    }

    res.json({
      success: true,
      kycVerified: kyc.verified,
      kycLevel: kyc.level,
      authorizedAt: new Date().toISOString(),
    });
  });

  // Registre serveur des états critiques Devis Escrow (gel litige / déblocage / remboursement)
  const ESCROW_PROJECT_STATES = new Map<string, {
    status: 'funds_locked' | 'disputed_paused' | 'completed_released' | 'refunded_client';
    storeId: string;
    amount: number;
    disputeReason?: string;
    deliveryProof?: {
      measuredWeightKg?: number | null;
      quantityDelivered?: number | null;
      deliveryNote?: string;
      confirmedAt: string;
    };
    updatedAt: string;
  }>();

  function isEscrowInternalOrSuperAdmin(req: Request, authUid: string | null): boolean {
    const internalSecret = String(
      process.env.INTERNAL_ADMIN_KEY ||
      process.env.ADMIN_API_KEY ||
      process.env.INTERNAL_API_SECRET ||
      ''
    ).trim();
    const providedKey = String(
      req.headers['x-internal-admin-key'] ||
      req.headers['x-admin-api-key'] ||
      req.headers['x-internal-secret'] ||
      ''
    ).trim();
    if (internalSecret && providedKey) {
      const a = Buffer.from(providedKey, 'utf8');
      const b = Buffer.from(internalSecret, 'utf8');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true;
    }
    return false;
  }

  async function isEscrowSuperAdminUser(req: Request): Promise<boolean> {
    if (isEscrowInternalOrSuperAdmin(req, null)) return true;
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token || !supabaseAdmin) return false;
    try {
      const { data } = await supabaseAdmin.auth.getUser(token);
      const user = data?.user;
      if (!user) return false;
      const appRole = String(user.app_metadata?.role || '').toUpperCase();
      if (appRole === 'SUPER_ADMIN' || appRole === 'ADMIN') return true;
      const email = String(user.email || '').toLowerCase();
      if (['pousbila04@gmail.com', 'pousbila36@gmail.com', 'contact@nanasore.com'].includes(email)) return true;
      const { data: sa } = await supabaseAdmin
        .from('super_admins')
        .select('user_id')
        .eq('user_id', user.id)
        .maybeSingle();
      return Boolean(sa?.user_id);
    } catch {
      return false;
    }
  }

  // 3b. POST /api/escrow/projects/release — Confirmation pesée/livraison + déblocage atomique vers le NaNa Wallet du producteur
  app.post('/api/escrow/projects/release', async (req: Request, res: Response) => {
    const authUid = await resolveEscrowAuthUid(req);
    const isAdmin = isEscrowInternalOrSuperAdmin(req, authUid);
    if (!authUid && !isAdmin) {
      res.status(401).json({ success: false, error: 'Authentification requise pour valider la livraison et débloquer les fonds.' });
      return;
    }

    const {
      projectId,
      storeId,
      amount = 0,
      measuredWeightKg = null,
      quantityDelivered = null,
      deliveryNote = '',
    } = req.body || {};

    const cleanProjectId = String(projectId || '').trim();
    const cleanStoreId = String(storeId || '').trim();
    const numericAmount = Math.round(Number(amount) || 0);

    if (!cleanProjectId || !cleanStoreId || numericAmount <= 0) {
      res.status(400).json({ success: false, error: 'projectId, storeId et amount (> 0) requis.' });
      return;
    }

    const lockKey = `proj_${cleanProjectId}`;
    if (ESCROW_RELEASE_LOCKS.has(lockKey)) {
      res.status(409).json({ success: false, error: 'Déblocage déjà en cours pour ce devis.' });
      return;
    }

    ESCROW_RELEASE_LOCKS.add(lockKey);
    try {
      // Vérification état gel litige / remboursement (mémoire + Supabase)
      const memState = ESCROW_PROJECT_STATES.get(cleanProjectId);
      if (memState?.status === 'disputed_paused') {
        res.status(409).json({
          success: false,
          code: 'ESCROW_DISPUTED',
          error: 'Ce séquestre est gelé suite à un litige ouvert. Aucun déblocage n’est autorisé avant arbitrage.',
        });
        return;
      }
      if (memState?.status === 'refunded_client') {
        res.status(409).json({
          success: false,
          code: 'ESCROW_REFUNDED',
          error: 'Ce séquestre a déjà été remboursé à l’acheteur.',
        });
        return;
      }
      if (memState?.status === 'completed_released') {
        res.json({ success: true, deduplicated: true, projectId: cleanProjectId, status: 'completed_released' });
        return;
      }

      if (supabaseAdmin) {
        const { data: openDispute } = await supabaseAdmin
          .from('merchant_disputes')
          .select('id, status')
          .eq('order_id', cleanProjectId)
          .in('status', ['OPEN', 'UNDER_REVIEW'])
          .limit(1)
          .maybeSingle();
        if (openDispute) {
          res.status(409).json({
            success: false,
            code: 'ESCROW_DISPUTED',
            error: 'Un litige actif existe sur ce devis Escrow. Déblocage bloqué jusqu’à résolution.',
          });
          return;
        }
      }

      // Contrôle KYC producteur au-dessus du seuil
      if (numericAmount >= ESCROW_KYC_THRESHOLD_XOF) {
        const kyc = await isSellerKycVerified(cleanStoreId);
        if (!kyc.verified) {
          res.status(403).json({
            success: false,
            code: 'KYC_REQUIRED',
            error: `Vérification KYC requise pour le producteur avant déblocage de ${numericAmount.toLocaleString('fr-FR')} FCFA.`,
          });
          return;
        }
      }

      const nowIso = new Date().toISOString();
      const deliveryProof = {
        measuredWeightKg: measuredWeightKg !== null && measuredWeightKg !== '' ? Number(measuredWeightKg) : null,
        quantityDelivered: quantityDelivered !== null && quantityDelivered !== '' ? Number(quantityDelivered) : null,
        deliveryNote: String(deliveryNote || '').trim().slice(0, 500),
        confirmedAt: nowIso,
      };

      // Crédit atomique idempotent du NaNa Wallet du producteur (100 % ou net configuré)
      const refId = `ESCROW_PROJ_REL_${cleanProjectId}`;
      let walletCredited = false;
      let newBalanceXof: number | null = null;

      if (supabaseAdmin) {
        const { data: existingTx } = await supabaseAdmin
          .from('wallet_transactions')
          .select('id')
          .eq('id', refId)
          .maybeSingle();

        if (existingTx) {
          ESCROW_PROJECT_STATES.set(cleanProjectId, {
            status: 'completed_released',
            storeId: cleanStoreId,
            amount: numericAmount,
            deliveryProof,
            updatedAt: nowIso,
          });
          res.json({ success: true, deduplicated: true, projectId: cleanProjectId, status: 'completed_released', deliveryProof });
          return;
        }

        const { data: uRow } = await supabaseAdmin
          .from('universes')
          .select('id, balances')
          .or(`id.eq.${cleanStoreId},slug.eq.${cleanStoreId}`)
          .limit(1)
          .maybeSingle();

        const targetUniverseId = uRow?.id || cleanStoreId;
        await supabaseAdmin.from('wallet_transactions').insert({
          id: refId,
          universe_id: targetUniverseId,
          type: 'CREDIT',
          amount: numericAmount,
          status: 'COMPLETED',
          metadata: {
            projectId: cleanProjectId,
            category: 'ESCROW_PROJECT_RELEASE',
            title: 'Déblocage Devis Escrow (Livraison / Pesée confirmée)',
            deliveryProof,
            confirmedBy: authUid || 'internal-admin',
            payment_reference: refId,
          },
          created_at: nowIso,
        });

        if (uRow?.id) {
          const b = (uRow.balances && typeof uRow.balances === 'object') ? { ...uRow.balances } : {};
          newBalanceXof = Math.max(0, (Number(b.XOF || 0) || 0) + numericAmount);
          b.XOF = newBalanceXof;
          await supabaseAdmin
            .from('universes')
            .update({ balances: b, updated_at: nowIso })
            .eq('id', uRow.id);
          walletCredited = true;
        }
      }

      ESCROW_PROJECT_STATES.set(cleanProjectId, {
        status: 'completed_released',
        storeId: cleanStoreId,
        amount: numericAmount,
        deliveryProof,
        updatedAt: nowIso,
      });

      res.json({
        success: true,
        projectId: cleanProjectId,
        status: 'completed_released',
        amountCredited: numericAmount,
        walletCredited,
        balanceXof: newBalanceXof,
        deliveryProof,
        message: 'Pesée/livraison confirmée et fonds débloqués vers le NaNa Wallet du producteur.',
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Erreur lors du déblocage Escrow.' });
    } finally {
      ESCROW_RELEASE_LOCKS.delete(lockKey);
    }
  });

  // 3c. POST /api/escrow/projects/dispute — Gel conservatoire serveur en cas de litige (poids non conforme, retard, etc.)
  app.post('/api/escrow/projects/dispute', async (req: Request, res: Response) => {
    const { projectId, storeId, amount = 0, customerName = '', reason = '' } = req.body || {};
    const cleanProjectId = String(projectId || '').trim();
    const cleanStoreId = String(storeId || '').trim();
    const cleanReason = String(reason || '').trim();

    if (!cleanProjectId || !cleanStoreId || !cleanReason) {
      res.status(400).json({ success: false, error: 'projectId, storeId et reason requis.' });
      return;
    }

    const memState = ESCROW_PROJECT_STATES.get(cleanProjectId);
    if (memState?.status === 'completed_released' || memState?.status === 'refunded_client') {
      res.status(409).json({
        success: false,
        error: `Impossible d’ouvrir un litige : le séquestre est déjà au statut '${memState.status}'.`,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    ESCROW_PROJECT_STATES.set(cleanProjectId, {
      status: 'disputed_paused',
      storeId: cleanStoreId,
      amount: Math.round(Number(amount) || 0),
      disputeReason: cleanReason,
      updatedAt: nowIso,
    });

    const disputeId = `DSP-${Date.now().toString(36).toUpperCase()}`;
    if (supabaseAdmin) {
      try {
        await supabaseAdmin.from('merchant_disputes').insert({
          id: disputeId,
          tenant_id: cleanStoreId,
          order_id: cleanProjectId,
          customer_name: String(customerName || 'Acheteur'),
          amount: Math.round(Number(amount) || 0),
          reason: cleanReason,
          status: 'OPEN',
          created_at: nowIso,
        });
      } catch {}
    }

    res.json({
      success: true,
      disputeId,
      projectId: cleanProjectId,
      status: 'disputed_paused',
      message: 'Litige enregistré. Les fonds sous séquestre sont gelés jusqu’à arbitrage.',
    });
  });

  // 3d. POST /api/escrow/projects/refund — Arbitrage Super Admin : remboursement intégral acheteur
  app.post('/api/escrow/projects/refund', async (req: Request, res: Response) => {
    const isSuperAdmin = await isEscrowSuperAdminUser(req);
    if (!isSuperAdmin) {
      res.status(403).json({ success: false, error: 'Accès réservé au Super Admin pour arbitrer et rembourser un séquestre.' });
      return;
    }

    const {
      projectId,
      storeId,
      amount = 0,
      buyerPhone = '',
      buyerName = 'Acheteur',
      operator = 'ORANGE_MONEY',
      country = 'BF',
      resolutionNote = 'Arbitrage favorable à l’acheteur',
    } = req.body || {};

    const cleanProjectId = String(projectId || '').trim();
    const cleanStoreId = String(storeId || '').trim();
    const numericAmount = Math.round(Number(amount) || 0);

    if (!cleanProjectId || !cleanStoreId || numericAmount <= 0) {
      res.status(400).json({ success: false, error: 'projectId, storeId et amount (> 0) requis.' });
      return;
    }

    const memState = ESCROW_PROJECT_STATES.get(cleanProjectId);
    if (memState?.status === 'refunded_client') {
      res.json({ success: true, deduplicated: true, projectId: cleanProjectId, status: 'refunded_client' });
      return;
    }
    if (memState?.status === 'completed_released') {
      res.status(409).json({ success: false, error: 'Impossible de rembourser : les fonds ont déjà été libérés au producteur.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const refundRef = `ESCROW_REFUND_${cleanProjectId}`;
    let gatewayPayoutId: string | null = null;

    // Si un numéro acheteur est fourni et la clé interne est configurée, déclencher le remboursement Mobile Money réel
    const cleanPhone = String(buyerPhone || '').trim();
    const internalKey = String(
      process.env.INTERNAL_ADMIN_KEY ||
      process.env.ADMIN_API_KEY ||
      process.env.INTERNAL_API_SECRET ||
      ''
    ).trim();
    if (cleanPhone && internalKey) {
      const paymentServiceBase = (
        process.env.PAYMENT_SERVICE_URL ||
        process.env.NANASWITCH_PAYMENT_URL ||
        'https://p02--nanaswitch-bot--p8yx28yyjhbx.code.run'
      ).replace(/\/+$/, '');
      const payoutResp = await fetch(`${paymentServiceBase}/api/payment/saspay/payout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-admin-key': internalKey,
        },
        body: JSON.stringify({
          payoutId: refundRef,
          tenantId: cleanStoreId,
          amount: numericAmount,
          currency: 'XOF',
          country,
          phone: cleanPhone,
          beneficiaryPhone: cleanPhone,
          beneficiaryName: buyerName,
          operator,
          description: `Remboursement Escrow ${cleanProjectId}`,
        }),
        signal: AbortSignal.timeout(25000),
      });
      const payoutJson: any = await payoutResp.json().catch(() => ({}));
      if (!payoutResp.ok || payoutJson?.success === false) {
        res.status(502).json({
          success: false,
          error: payoutJson?.error || `Échec du remboursement Mobile Money (HTTP ${payoutResp.status}).`,
        });
        return;
      }
      gatewayPayoutId = payoutJson?.payout_id || payoutJson?.id || null;
    }

    if (supabaseAdmin) {
      try {
        await supabaseAdmin
          .from('merchant_disputes')
          .update({ status: 'RESOLVED_REFUNDED' })
          .eq('order_id', cleanProjectId);
      } catch {}
      try {
        await supabaseAdmin.from('wallet_transactions').insert({
          id: refundRef,
          universe_id: cleanStoreId,
          type: 'REFUND',
          amount: numericAmount,
          status: 'COMPLETED',
          metadata: {
            projectId: cleanProjectId,
            buyerPhone: cleanPhone ? `${cleanPhone.slice(0, 4)}***${cleanPhone.slice(-2)}` : '',
            resolutionNote,
            gatewayPayoutId,
            category: 'ESCROW_REFUND',
          },
          created_at: nowIso,
        });
      } catch {}
    }

    ESCROW_PROJECT_STATES.set(cleanProjectId, {
      status: 'refunded_client',
      storeId: cleanStoreId,
      amount: numericAmount,
      disputeReason: resolutionNote,
      updatedAt: nowIso,
    });

    res.json({
      success: true,
      projectId: cleanProjectId,
      status: 'refunded_client',
      refundedAmount: numericAmount,
      refundReference: refundRef,
      gatewayPayoutId,
      message: 'Remboursement séquestre exécuté et dossier litige clôturé.',
    });
  });

  // 4. POST /api/escrow/webhook — Passe le séquestre de pending -> locked sur confirmation passerelle (Signature HMAC-SHA256 obligatoire)
  app.post('/api/escrow/webhook', async (req: Request, res: Response) => {
    const candidateSecrets = [
      process.env.PAYMENT_WEBHOOK_SECRET,
      process.env.SASPAY_WEBHOOK_SECRET,
      process.env.SEBPAY_WEBHOOK_SECRET,
    ].filter((s): s is string => Boolean(s && s.trim()));

    if (candidateSecrets.length === 0) {
      res.status(500).json({ success: false, error: 'Configuration webhook incomplète (PAYMENT_WEBHOOK_SECRET manquant).' });
      return;
    }

    const receivedSig = String(
      req.headers['x-webhook-signature'] ||
      req.headers['x-nanaswitch-signature'] ||
      req.headers['x-saspay-signature'] ||
      req.headers['x-sebpay-signature'] ||
      ''
    ).replace(/^sha256=/i, '').trim().toLowerCase();

    const rawBodyStr = typeof (req as any).rawBody === 'string'
      ? (req as any).rawBody
      : JSON.stringify(req.body || {});

    let sigValid = false;
    if (receivedSig) {
      for (const secret of candidateSecrets) {
        const expected = crypto.createHmac('sha256', secret).update(rawBodyStr, 'utf8').digest('hex').toLowerCase();
        const a = Buffer.from(receivedSig, 'utf8');
        const b = Buffer.from(expected, 'utf8');
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          sigValid = true;
          break;
        }
      }
    }

    if (!sigValid) {
      res.status(401).json({ success: false, error: 'Signature HMAC webhook invalide ou manquante.' });
      return;
    }

    const txId = String(req.body?.cpm_trans_id || req.body?.transactionId || req.body?.transaction_id || '').trim();
    if (!txId) {
      res.status(400).json({ success: false, error: 'transactionId manquant.' });
      return;
    }

    const record = ESCROW_TX_STORE.get(txId);
    if (record && record.status === 'pending') {
      record.status = 'locked';
      record.lockedAt = new Date().toISOString();
    }

    if (supabaseAdmin) {
      try {
        await supabaseAdmin
          .from('wameet_messages')
          .update({
            escrow_status: 'locked',
            locked_at: new Date().toISOString(),
          })
          .eq('transaction_id', txId)
          .eq('escrow_status', 'pending');

        await supabaseAdmin
          .from('escrow_transactions')
          .update({
            status: 'locked',
            locked_at: new Date().toISOString(),
          })
          .eq('transaction_id', txId)
          .eq('status', 'pending');
      } catch {}
    }

    res.json({ success: true, transactionId: txId, status: 'locked' });
  });
}
