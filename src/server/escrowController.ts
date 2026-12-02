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

      res.json({
        success: true,
        transactionId: cleanTx,
        chatId,
        messageId: cleanMsgId,
        status: 'released',
        kycVerified: true,
        message: 'Fonds libérés avec succès au vendeur (contrôle KYC validé).',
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

  // 4. POST /api/escrow/webhook — Passe le séquestre de pending -> locked sur confirmation passerelle
  app.post('/api/escrow/webhook', async (req: Request, res: Response) => {
    const txId = String(req.body?.cpm_trans_id || req.body?.transactionId || '').trim();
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
