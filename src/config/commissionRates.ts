/**
 * TAUX DE COMMISSION OFFICIEL NANASORE (source unique)
 * ----------------------------------------------------
 * 14 % fixe, identique au Plan à la Commission (NewDashboardApp / CommissionSubscriptionModal).
 * S'applique aussi aux ventes de l'AppStore / Marketplace de thèmes, sites, applications,
 * funnels et extensions : 14 % Nanasore, 86 % créateur.
 */
export const PLATFORM_COMMISSION_PERCENT = 14;
export const PLATFORM_COMMISSION_RATE = PLATFORM_COMMISSION_PERCENT / 100; // 0.14
export const CREATOR_SHARE_PERCENT = 100 - PLATFORM_COMMISSION_PERCENT; // 86
