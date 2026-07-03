import type { LicenseCategory } from './enums';

/**
 * Best-effort categorization of an SPDX license id into our coarse policy
 * buckets. SPDX itself doesn't classify copyleft strength, so we pattern-match
 * on the id. Compound SPDX expressions (e.g. "(MIT OR Apache-2.0)") and unknown
 * ids fall through to `unknown` — the point is a useful rollup, not a legal
 * determination. Users never hand-manage this; it's derived at ingest time.
 */
export function categorizeLicense(spdxId: string): LicenseCategory {
  const id = spdxId.trim();
  if (!id || id === 'NOASSERTION' || id === 'NONE') return 'unknown';

  // Compound expression (AND/OR/WITH) — don't guess; treat as unknown.
  if (/\s|\(|\)/.test(id) || /\b(AND|OR|WITH)\b/.test(id)) return 'unknown';
  // Custom/document-local references.
  if (/^(LicenseRef|DocumentRef)/i.test(id)) return 'unknown';

  const upper = id.toUpperCase();

  // Network (strong) copyleft: AGPL and similar SaaS-triggering licenses.
  if (/^AGPL|^(SSPL|OSL|EUPL|RPL|CPAL|APSL)/.test(upper)) return 'network_copyleft';
  // Strong copyleft: full GPL family (but not LGPL, handled below).
  if (/^GPL|^GFDL|^CECILL(-[12])?$|^NPL/.test(upper)) return 'strong_copyleft';
  // Weak/file-level copyleft.
  if (/^(LGPL|MPL|EPL|CDDL|MS-RL|CECILL-C|CECILL-B|ARTISTIC|ERLPL|MOTOSOTO)/.test(upper)) {
    return 'weak_copyleft';
  }
  // Permissive & public-domain-equivalent.
  if (
    /^(MIT|BSD|APACHE|ISC|ZLIB|0BSD|CC0|WTFPL|UNLICENSE|BOOST|BSL|MPL-1|PYTHON|PSF|NCSA|X11|CURL|LIBPNG|POSTGRESQL|OPENSSL|ZPL|UPL|BLUEOAK)/.test(
      upper,
    )
  ) {
    return 'permissive';
  }
  // Explicitly proprietary / non-free markers.
  if (/PROPRIETARY|COMMERCIAL|^NONFREE/.test(upper)) return 'proprietary';

  return 'unknown';
}
