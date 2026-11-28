import { describe, expect, it } from 'vitest';
import { referrerHost, storeSourceOf, taggedStoreLink } from './store-sources.js';

const CHROME =
  'Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const INSTAGRAM_APP = `${CHROME} Instagram 312.0.0.32.112 Android`;
const FACEBOOK_APP = `${CHROME} [FB_IAB/FB4A;FBAV/440.0.0.33.116;]`;
const TIKTOK_APP = `${CHROME} musical_ly_2023207030 BytedanceWebview/d8a21c6`;

describe('storeSourceOf', () => {
  it('trusts the tag on the link first', () => {
    expect(storeSourceOf({ from: 'whatsapp', referrer: 'https://l.instagram.com/' })).toBe(
      'whatsapp',
    );
    expect(storeSourceOf({ from: ' QR ' })).toBe('qr');
  });

  it('counts a tag that isn’t ours as other sites, never as direct', () => {
    expect(storeSourceOf({ from: 'flyer' })).toBe('other');
    expect(storeSourceOf({ from: 'direct' })).toBe('other');
  });

  it('knows the sites that send people', () => {
    expect(storeSourceOf({ referrer: 'https://l.instagram.com/?u=https%3A%2F%2F' })).toBe(
      'instagram',
    );
    expect(storeSourceOf({ referrer: 'https://www.google.com.gh/' })).toBe('google');
    expect(storeSourceOf({ referrer: 'https://lm.facebook.com/' })).toBe('facebook');
    expect(storeSourceOf({ referrer: 'https://t.co/abc' })).toBe('x');
    expect(storeSourceOf({ referrer: 'https://wa.me/233241234567' })).toBe('whatsapp');
    expect(storeSourceOf({ referrer: 'https://www.tiktok.com/@kofi' })).toBe('tiktok');
    expect(storeSourceOf({ referrer: 'https://myjoyonline.com/news' })).toBe('other');
  });

  it('doesn’t take a look-alike address for the real site', () => {
    expect(storeSourceOf({ referrer: 'https://notinstagram.com/' })).toBe('other');
    expect(storeSourceOf({ referrer: 'https://google.evil.example/' })).toBe('other');
    expect(storeSourceOf({ referrer: 'https://instagram.com.example.net/' })).toBe('other');
  });

  it('knows the Android apps that name themselves', () => {
    expect(storeSourceOf({ referrer: 'android-app://com.instagram.android/' })).toBe('instagram');
    expect(storeSourceOf({ referrer: 'android-app://com.whatsapp/' })).toBe('whatsapp');
    expect(storeSourceOf({ referrer: 'android-app://com.example.app/' })).toBe('other');
  });

  it('falls back on the app the page is open in', () => {
    expect(storeSourceOf({ userAgent: INSTAGRAM_APP })).toBe('instagram');
    expect(storeSourceOf({ userAgent: FACEBOOK_APP })).toBe('facebook');
    expect(storeSourceOf({ userAgent: TIKTOK_APP })).toBe('tiktok');
  });

  it('is direct when nothing says where it came from', () => {
    expect(storeSourceOf({ userAgent: CHROME })).toBe('direct');
    expect(storeSourceOf({})).toBe('direct');
    expect(storeSourceOf({ referrer: '', from: '' })).toBe('direct');
  });
});

describe('referrerHost', () => {
  it('keeps the address’s host, without www', () => {
    expect(referrerHost('https://www.Google.com/search?q=jollof')).toBe('google.com');
    expect(referrerHost('android-app://com.whatsapp/')).toBeNull();
    expect(referrerHost(undefined)).toBeNull();
  });
});

describe('taggedStoreLink', () => {
  it('adds the tag to the store’s link', () => {
    expect(taggedStoreLink('https://brixx.shop/kofis', 'instagram')).toBe(
      'https://brixx.shop/kofis?from=instagram',
    );
    expect(taggedStoreLink('https://brixx.shop/kofis?x=1', 'qr')).toBe(
      'https://brixx.shop/kofis?x=1&from=qr',
    );
  });
});
