// Novice — CPR-AI Coach
// GNU General Public License v3.0
// Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University

/// DeviceIdentity — the anonymous local id a session is filed under.
///
/// This replaces the study participant id (P001, P002 …) that used to be
/// typed in or chosen at a gate before training could start. That id existed
/// to tie a session to a consented research subject; the product has no such
/// requirement, and asking a stranger to pick a participant number before
/// they can practise chest compressions was a door in front of the thing
/// they came for.
///
/// What this is:
///   • generated on first use, on the device, from a secure random source;
///   • stored in local storage (SharedPreferences → localStorage on web);
///   • not derived from anything about the person or the hardware, so it is
///     an identifier rather than a fingerprint — clearing site data really
///     does end it;
///   • scoped to one browser on one device. The same person on a phone and a
///     laptop is two ids, and that is the honest limit of it until sign-in.
///
/// When accounts arrive this becomes the fallback for signed-out use, and a
/// real user id takes over. Nothing else in the app should know the
/// difference: callers ask for "the current id", not "the device id".
library;

import 'dart:math';

import 'package:shared_preferences/shared_preferences.dart';

class DeviceIdentity {
  DeviceIdentity._();

  static const _idKey = 'novice_device_id_v1';
  static const _consentKey = 'novice_consent_v1';
  static const _consentAtKey = 'novice_consent_at_v1';

  /// Cached so the common path does not touch storage on every lookup.
  static String? _cached;

  /// The id for this device, creating one on first call.
  static Future<String> current() async {
    final cached = _cached;
    if (cached != null) return cached;

    final prefs = await SharedPreferences.getInstance();
    var id = prefs.getString(_idKey);
    if (id == null || id.isEmpty) {
      id = _generate();
      await prefs.setString(_idKey, id);
    }
    _cached = id;
    return id;
  }

  /// 128 bits of randomness, hex encoded, with a prefix so an id is
  /// recognisable in a log and can never be mistaken for a study id.
  static String _generate() {
    final rng = Random.secure();
    final bytes = List<int>.generate(16, (_) => rng.nextInt(256));
    final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    return 'dev_$hex';
  }

  // ── Product consent ──────────────────────────────────────────────────
  // Camera use and what gets stored. This is the product's own consent, not
  // the study's: no study group, no demographics, no survey.

  static Future<bool> hasConsented() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool(_consentKey) ?? false;
  }

  static Future<void> recordConsent() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_consentKey, true);
    await prefs.setString(_consentAtKey, DateTime.now().toUtc().toIso8601String());
  }

  static Future<DateTime?> consentedAt() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_consentAtKey);
    return raw == null ? null : DateTime.tryParse(raw);
  }

  /// Forgets the id and the consent decision. Offered in Settings so the
  /// promise that local data can be cleared is one the app can keep.
  static Future<void> forget() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_idKey);
    await prefs.remove(_consentKey);
    await prefs.remove(_consentAtKey);
    _cached = null;
  }
}
