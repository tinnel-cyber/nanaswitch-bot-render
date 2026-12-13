/**
 * ==============================================================================
 * NaNaSwitch : Adapter Passerelle Wave Mobile Money
 * ==============================================================================
 * SÉCURITÉ PRODUCTION : Aucun mock n'est autorisé.
 * Wave est actuellement routé via les agrégateurs agréés (Sebpay / Saspay).
 * Cet adaptateur direct refuse toute initiation / vérification tant qu'une
 * intégration Wave Business API officielle + vérification HMAC n'est pas configurée.
 */

const PaymentGatewayAdapter = require('../gateway-adapter');

class WaveAdapter extends PaymentGatewayAdapter {
  constructor() {
    super('wave', 'Wave Mobile Money (Direct désactivé — utiliser Sebpay/Saspay)');
  }

  async initiatePayment() {
    return {
      success: false,
      error: 'WAVE_DIRECT_NOT_CONFIGURED: Utilisez les passerelles actives Sebpay ou Saspay pour Wave.',
    };
  }

  async verifyWebhook() {
    return {
      isValid: false,
      errorMessage: 'WAVE_DIRECT_NOT_CONFIGURED: Webhook Wave direct désactivé.',
    };
  }

  async checkPaymentStatus() {
    return {
      status: 'UNAVAILABLE',
      isPaid: false,
      amount: 0,
    };
  }
}

module.exports = WaveAdapter;
