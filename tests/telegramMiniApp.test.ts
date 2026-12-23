import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import {
  buildSitesInlineKeyboard,
  validateTelegramInitData,
  type SiteRecord,
} from '../src/server/telegramMiniAppUtils.ts';

function makeSites(count: number): SiteRecord[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `store-${i + 1}`,
    name: `Boutique ${i + 1}`,
    slug: `boutique-${i + 1}`,
    url: `https://boutique-${i + 1}.nsore.shop`,
    is_active: true,
    tenant_id: `tenant-${i + 1}`,
  }));
}

function signInitData(
  fields: Record<string, string>,
  botToken: string
): string {
  const pairs = Object.entries(fields)
    .map(([k, v]) => `${k}=${v}`)
    .sort((a, b) => a.localeCompare(b));
  const dataCheckString = pairs.join('\n');
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken, 'utf8').digest();
  const hash = crypto.createHmac('sha256', secretKey).update(dataCheckString, 'utf8').digest('hex');

  const params = new URLSearchParams(fields);
  params.set('hash', hash);
  return params.toString();
}

describe('buildSitesInlineKeyboard', () => {
  it('paginates 5 sites per page and renders web_app + url buttons', () => {
    const sites = makeSites(7);
    const page1 = buildSitesInlineKeyboard(sites, {
      page: 1,
      pageSize: 5,
      miniAppBaseUrl: 'https://nsore.shop/mini-app',
    });

    assert.equal(page1.page, 1);
    assert.equal(page1.totalPages, 2);
    assert.equal(page1.totalSites, 7);
    // 5 rows of sites + 1 nav row
    assert.equal(page1.reply_markup.inline_keyboard.length, 6);

    const firstRow = page1.reply_markup.inline_keyboard[0];
    assert.equal(firstRow.length, 2);
    assert.equal(firstRow[0].web_app?.url, 'https://nsore.shop/mini-app?site=boutique-1');
    assert.equal(firstRow[1].url, 'https://boutique-1.nsore.shop');

    const navPage1 = page1.reply_markup.inline_keyboard[5];
    assert.deepEqual(
      navPage1.map((b) => b.callback_data),
      ['sites:noop', 'sites:page:2']
    );

    const page2 = buildSitesInlineKeyboard(sites, {
      page: 2,
      pageSize: 5,
      miniAppBaseUrl: 'https://nsore.shop/mini-app',
    });
    assert.equal(page2.page, 2);
    // 2 remaining sites + 1 nav row
    assert.equal(page2.reply_markup.inline_keyboard.length, 3);
    const navPage2 = page2.reply_markup.inline_keyboard[2];
    assert.deepEqual(
      navPage2.map((b) => b.callback_data),
      ['sites:page:1', 'sites:noop']
    );
  });

  it('filters inactive sites and clamps out-of-range page', () => {
    const sites = [...makeSites(3), { id: 'off', name: 'Off', slug: 'off', url: 'https://off.nsore.shop', is_active: false }];
    const res = buildSitesInlineKeyboard(sites, {
      page: 99,
      pageSize: 5,
      miniAppBaseUrl: 'https://nsore.shop/mini-app',
    });
    assert.equal(res.totalSites, 3);
    assert.equal(res.page, 1);
    assert.equal(res.totalPages, 1);
    assert.equal(res.reply_markup.inline_keyboard.length, 3);
  });

  it('handles empty site list gracefully', () => {
    const res = buildSitesInlineKeyboard([], { miniAppBaseUrl: 'https://nsore.shop/mini-app' });
    assert.equal(res.totalSites, 0);
    assert.equal(res.totalPages, 1);
    assert.equal(res.reply_markup.inline_keyboard[0][0].web_app?.url, 'https://nsore.shop/mini-app');
  });
});

describe('validateTelegramInitData', () => {
  const botToken = '9213091477:TEST_TOKEN_FOR_UNIT_TESTS_ONLY';
  const nowSec = 1_760_000_000;

  it('accepts a validly signed and fresh initData', () => {
    const initData = signInitData(
      {
        auth_date: String(nowSec - 120),
        query_id: 'AAHdF6IQAAAAAN0XohDhrOrc',
        user: JSON.stringify({ id: 123456, first_name: 'Alice', username: 'alice' }),
      },
      botToken
    );

    const res = validateTelegramInitData(initData, botToken, { nowSec, maxAgeSec: 3600 });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.chatId, 123456);
      assert.equal(res.user?.username, 'alice');
      assert.equal(res.authDate, nowSec - 120);
    }
  });

  it('rejects an invalid signature', () => {
    const initData = signInitData(
      {
        auth_date: String(nowSec - 60),
        user: JSON.stringify({ id: 123456, first_name: 'Alice' }),
      },
      botToken
    );
    const tampered = initData.replace('Alice', 'Mallory');

    const res = validateTelegramInitData(tampered, botToken, { nowSec, maxAgeSec: 3600 });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.reason, 'invalid_signature');
    }
  });

  it('rejects an expired auth_date', () => {
    const initData = signInitData(
      {
        auth_date: String(nowSec - 7200),
        user: JSON.stringify({ id: 123456, first_name: 'Alice' }),
      },
      botToken
    );

    const res = validateTelegramInitData(initData, botToken, { nowSec, maxAgeSec: 3600 });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.reason, 'expired_auth_date');
    }
  });

  it('rejects missing initData or missing hash', () => {
    const missing = validateTelegramInitData('', botToken, { nowSec });
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.reason, 'missing_init_data');

    const noHash = validateTelegramInitData(`auth_date=${nowSec}`, botToken, { nowSec });
    assert.equal(noHash.ok, false);
    if (!noHash.ok) assert.equal(noHash.reason, 'missing_hash');
  });
});
