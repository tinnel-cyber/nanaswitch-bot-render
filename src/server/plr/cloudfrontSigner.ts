import crypto from 'crypto';

/**
 * Générateur d'URLs signées CloudFront (Canned & Custom Policy) et de Cookies signés (HLS)
 * en pur Node.js `crypto` (zéro dépendance externe, empreinte RAM minimale pour Northflank/Render).
 */

function toUrlSafeBase64(buf: Buffer | string): string {
  const b64 = Buffer.isBuffer(buf) ? buf.toString('base64') : Buffer.from(buf, 'utf8').toString('base64');
  return b64.replace(/\+/g, '-').replace(/=/g, '_').replace(/\//g, '~');
}

function normalizePrivateKey(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  // Supporte les clés stockées avec des `\n` échappés dans les variables d'environnement
  return trimmed.includes('\\n') ? trimmed.replace(/\\n/g, '\n') : trimmed;
}

export interface CloudFrontSignOptions {
  /** Domaine CloudFront sans protocole (ex: d1234abcd.cloudfront.net) */
  domain?: string;
  /** Clé S3 ou chemin relatif (ex: shared/packs/abc/video.mp4) */
  resourcePath: string;
  /** Durée de validité en secondes (défaut: 600s = 10 min) */
  expiresInSeconds?: number;
  /** Restriction optionnelle par IP (CIDR /32) */
  ipAddress?: string;
  keyPairId?: string;
  privateKey?: string;
}

export interface CloudFrontSignedResult {
  url: string;
  signed: boolean;
  expiresAt: string;
  provider: 'cloudfront' | 's3_fallback';
}

export function isCloudFrontSigningConfigured(opts?: {
  domain?: string;
  keyPairId?: string;
  privateKey?: string;
}): boolean {
  const domain = String(opts?.domain || process.env.CLOUDFRONT_DOMAIN || process.env.VITE_CLOUDFRONT_DOMAIN || '').trim();
  const keyPairId = String(opts?.keyPairId || process.env.CLOUDFRONT_KEY_PAIR_ID || '').trim();
  const privateKey = normalizePrivateKey(opts?.privateKey || process.env.CLOUDFRONT_PRIVATE_KEY || '');
  return Boolean(domain && keyPairId && privateKey);
}

/**
 * Signe une URL CloudFront temporaire (RSA-SHA1 conforme à la spécification AWS CloudFront).
 */
export function signCloudFrontUrl(opts: CloudFrontSignOptions): CloudFrontSignedResult {
  const domain = String(opts.domain || process.env.CLOUDFRONT_DOMAIN || process.env.VITE_CLOUDFRONT_DOMAIN || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  const keyPairId = String(opts.keyPairId || process.env.CLOUDFRONT_KEY_PAIR_ID || '').trim();
  const privateKey = normalizePrivateKey(opts.privateKey || process.env.CLOUDFRONT_PRIVATE_KEY || '');

  const cleanPath = String(opts.resourcePath || '').replace(/^\/+/, '');
  const ttl = Math.max(60, Math.min(3600, Number(opts.expiresInSeconds || 600)));
  const expiresEpoch = Math.floor(Date.now() / 1000) + ttl;
  const expiresAt = new Date(expiresEpoch * 1000).toISOString();

  if (!domain || !keyPairId || !privateKey) {
    // Repli gracieux si les clés CloudFront ne sont pas encore configurées dans l'env
    const region = process.env.AWS_REGION || process.env.VITE_AWS_REGION || 'eu-west-3';
    const bucket = process.env.AWS_BUCKET_NAME || process.env.VITE_AWS_BUCKET_NAME || 'nsore-video-storage';
    const base = domain ? `https://${domain}` : `https://${bucket}.s3.${region}.amazonaws.com`;
    return {
      url: `${base}/${cleanPath}`,
      signed: false,
      expiresAt,
      provider: domain ? 'cloudfront' : 's3_fallback',
    };
  }

  const resourceUrl = `https://${domain}/${cleanPath}`;
  const condition: Record<string, any> = {
    DateLessThan: { 'AWS:EpochTime': expiresEpoch },
  };
  if (opts.ipAddress && /^(\d{1,3}\.){3}\d{1,3}$/.test(opts.ipAddress)) {
    condition.IpAddress = { 'AWS:SourceIp': `${opts.ipAddress}/32` };
  }

  const policy = JSON.stringify({
    Statement: [{ Resource: resourceUrl, Condition: condition }],
  });

  const signer = crypto.createSign('RSA-SHA1');
  signer.update(policy);
  const signature = toUrlSafeBase64(signer.sign(privateKey));
  const encodedPolicy = toUrlSafeBase64(policy);

  const separator = resourceUrl.includes('?') ? '&' : '?';
  const signedUrl = `${resourceUrl}${separator}Policy=${encodedPolicy}&Signature=${signature}&Key-Pair-Id=${encodeURIComponent(keyPairId)}`;

  return {
    url: signedUrl,
    signed: true,
    expiresAt,
    provider: 'cloudfront',
  };
}

/**
 * Prépare les cookies signés CloudFront (compatible Phase 6 HLS `tenants/*` ou `shared/*`).
 */
export function buildCloudFrontSignedCookies(opts: {
  domain?: string;
  wildcardPath: string;
  expiresInSeconds?: number;
  keyPairId?: string;
  privateKey?: string;
}): Record<string, string> | null {
  const domain = String(opts.domain || process.env.CLOUDFRONT_DOMAIN || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const keyPairId = String(opts.keyPairId || process.env.CLOUDFRONT_KEY_PAIR_ID || '').trim();
  const privateKey = normalizePrivateKey(opts.privateKey || process.env.CLOUDFRONT_PRIVATE_KEY || '');
  if (!domain || !keyPairId || !privateKey) return null;

  const cleanWildcard = String(opts.wildcardPath || '').replace(/^\/+/, '');
  const ttl = Math.max(60, Math.min(3600, Number(opts.expiresInSeconds || 900)));
  const expiresEpoch = Math.floor(Date.now() / 1000) + ttl;
  const policy = JSON.stringify({
    Statement: [
      {
        Resource: `https://${domain}/${cleanWildcard}`,
        Condition: { DateLessThan: { 'AWS:EpochTime': expiresEpoch } },
      },
    ],
  });

  const signer = crypto.createSign('RSA-SHA1');
  signer.update(policy);
  const signature = toUrlSafeBase64(signer.sign(privateKey));

  return {
    'CloudFront-Policy': toUrlSafeBase64(policy),
    'CloudFront-Signature': signature,
    'CloudFront-Key-Pair-Id': keyPairId,
  };
}
