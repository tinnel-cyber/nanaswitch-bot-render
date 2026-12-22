/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Loader Neutre Storefront (petit rond bleu qui tourne, sans logo Nanasore)
 */

import React from 'react';

export interface StorefrontNeutralLoaderProps {
  label?: string;
  storeName?: string;
}

export const StorefrontNeutralLoader: React.FC<StorefrontNeutralLoaderProps> = () => {
  return (
    <div
      className="storefront-neutral-loader fixed inset-0 z-[99999] bg-white/95 dark:bg-slate-950/95 flex items-center justify-center p-6 select-none"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Chargement"
    >
      <div className="w-9 h-9 rounded-full border-[3px] border-[#0056D2]/20 border-t-[#0056D2] animate-spin" />
    </div>
  );
};

export default StorefrontNeutralLoader;
