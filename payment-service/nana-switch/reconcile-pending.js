/**
 * ==============================================================================
 * Point 15 : Worker de Réconciliation Automatique des Transactions « En attente »
 * ==============================================================================
 * Interroge périodiquement l'API officielle de l'agrégateur (SasPay / Sebpay)
 * pour toutes les transactions `nanaswitch_transactions` bloquées en statut
 * PENDING / INITIATED / PROCESSING (webhook retardé ou perdu par l'opérateur) :
 *  - Si l'agrégateur confirme PAID / SUCCESS -> déclenche le pipeline idempotent
 *    `processWebhookTransaction` (crédit NaNa Wallet + déblocage commande).
 *  - Si l'agrégateur confirme FAILED / CANCELLED / EXPIRED -> clôture proprement.
 *  - Si PENDING depuis > 24 h sans paiement -> passe en EXPIRED.
 */

const DEFAULT_MIN_AGE_MS = 2 * 60 * 1000;      // 2 minutes (laisse le webhook normal arriver d'abord)
const DEFAULT_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 heures (au-delà -> EXPIRED)
const DEFAULT_BATCH_LIMIT = 25;

const SUCCESS_STATUSES = new Set(['PAID', 'SUCCESS', 'COMPLETED', 'APPROVED', 'VALIDATED', 'CONFIRMED', 'ACCEPTED']);
const FAILURE_STATUSES = new Set(['FAILED', 'FAILURE', 'CANCELLED', 'CANCELED', 'REJECTED', 'EXPIRED', 'DECLINED']);

let isReconciliationRunning = false;

async function reconcilePendingTransactions(deps = {}, options = {}) {
  if (isReconciliationRunning) {
    return { skipped: true, reason: 'already_running' };
  }

  const {
    getSupabaseAdmin,
    verifySaspayPayment,
    getSebpayCollection,
    processWebhookTransaction,
  } = deps;

  const supabase = typeof getSupabaseAdmin === 'function' ? getSupabaseAdmin() : null;
  if (!supabase) {
    return { skipped: true, reason: 'supabase_not_configured' };
  }

  const nowMs = typeof options.nowMs === 'number' ? options.nowMs : Date.now();
  const minAgeMs = typeof options.minAgeMs === 'number' ? options.minAgeMs : DEFAULT_MIN_AGE_MS;
  const maxAgeMs = typeof options.maxAgeMs === 'number' ? options.maxAgeMs : DEFAULT_MAX_AGE_MS;
  const limit = typeof options.limit === 'number' ? options.limit : DEFAULT_BATCH_LIMIT;

  isReconciliationRunning = true;
  const summary = {
    checked: 0,
    settled: 0,
    failed: 0,
    expired: 0,
    stillPending: 0,
    errors: 0,
    details: [],
  };

  try {
    const cutoffRecentIso = new Date(nowMs - minAgeMs).toISOString();

    const { data: pendingRows, error: queryErr } = await supabase
      .from('nanaswitch_transactions')
      .select('order_id, store_id, amount, currency, gateway, provider, transaction_id, external_reference, customer_phone, customer_email, customer_name, description, status, created_at')
      .in('status', ['PENDING', 'INITIATED', 'PROCESSING'])
      .lte('created_at', cutoffRecentIso)
      .order('created_at', { ascending: true })
      .limit(limit);

    if (queryErr) {
      throw new Error(`Query pending transactions failed: ${queryErr.message}`);
    }

    const rows = Array.isArray(pendingRows) ? pendingRows : [];
    for (const row of rows) {
      summary.checked += 1;
      const orderId = String(row.order_id || '');
      const txRef = String(row.transaction_id || row.external_reference || orderId).trim();
      const gw = String(row.gateway || row.provider || 'saspay').trim().toLowerCase();
      const createdAtMs = row.created_at ? new Date(row.created_at).getTime() : nowMs;
      const ageMs = nowMs - createdAtMs;

      try {
        // 1. Interrogation directe de l'API agrégateur
        let verifyRes = null;
        if (gw.includes('sebpay') && typeof getSebpayCollection === 'function') {
          verifyRes = await getSebpayCollection(txRef);
        } else if (typeof verifySaspayPayment === 'function') {
          verifyRes = await verifySaspayPayment(txRef);
        }

        const remoteStatus = String(
          verifyRes?.status ||
          verifyRes?.transaction_status ||
          (verifyRes?.isPaid ? 'PAID' : 'PENDING')
        ).trim().toUpperCase();

        const isPaid = Boolean(verifyRes?.isPaid) || SUCCESS_STATUSES.has(remoteStatus);
        const isFailed = FAILURE_STATUSES.has(remoteStatus);

        if (isPaid) {
          if (typeof processWebhookTransaction === 'function') {
            await processWebhookTransaction(
              {
                transaction_id: verifyRes?.transactionId || verifyRes?.payment_id || txRef,
                external_reference: row.external_reference || `${row.store_id || 'nanasore_central_hub'}___${orderId}`,
                status: 'PAID',
                amount: Number(verifyRes?.amount || row.amount || 0),
                currency: row.currency || 'XOF',
                customer_phone: row.customer_phone || '',
                client_email: row.customer_email || '',
                client_name: row.customer_name || '',
                description: row.description || 'Réconciliation automatique Nanasore',
                provider: gw.toUpperCase(),
                metadata: {
                  orderId,
                  storeId: row.store_id || 'nanasore_central_hub',
                  reconciled: true,
                },
              },
              { gateway: gw, signature: 'internal_reconciliation' }
            );
          }
          summary.settled += 1;
          summary.details.push({ orderId, gateway: gw, outcome: 'SETTLED' });
        } else if (isFailed) {
          await supabase
            .from('nanaswitch_transactions')
            .update({ status: remoteStatus === 'EXPIRED' ? 'EXPIRED' : 'FAILED', updated_at: new Date(nowMs).toISOString() })
            .eq('order_id', orderId)
            .in('status', ['PENDING', 'INITIATED', 'PROCESSING']);
          summary.failed += 1;
          summary.details.push({ orderId, gateway: gw, outcome: remoteStatus });
        } else if (ageMs >= maxAgeMs) {
          await supabase
            .from('nanaswitch_transactions')
            .update({ status: 'EXPIRED', updated_at: new Date(nowMs).toISOString() })
            .eq('order_id', orderId)
            .in('status', ['PENDING', 'INITIATED', 'PROCESSING']);
          summary.expired += 1;
          summary.details.push({ orderId, gateway: gw, outcome: 'EXPIRED_TIMEOUT' });
        } else {
          summary.stillPending += 1;
          summary.details.push({ orderId, gateway: gw, outcome: 'STILL_PENDING' });
        }
      } catch (rowErr) {
        summary.errors += 1;
        summary.details.push({ orderId, gateway: gw, outcome: 'ERROR', error: rowErr?.message || String(rowErr) });
      }
    }

    return summary;
  } finally {
    isReconciliationRunning = false;
  }
}

module.exports = {
  reconcilePendingTransactions,
  DEFAULT_MIN_AGE_MS,
  DEFAULT_MAX_AGE_MS,
  DEFAULT_BATCH_LIMIT,
};
