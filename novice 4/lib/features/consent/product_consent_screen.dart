// Novice — CPR-AI Coach
// GNU General Public License v3.0
// Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University

/// ProductConsentScreen — the one screen between Home and a CPR session.
///
/// This replaces the pilot-study enrolment flow (participant gate + study
/// consent + demographics + randomised group). None of that belongs in a
/// product: a person who opens Novice to practise chest compressions is not
/// enrolling in a trial, and asking them to pick a study group before the
/// camera turns on was the single largest drop-off in the old flow.
///
/// What stays is the part that is actually owed to them: the camera is about
/// to turn on, here is what is kept, and this is a training aid rather than
/// a medical device. Three facts, one button.
library;

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/router/app_router.dart';
import '../../core/theme/app_theme.dart';
import '../../services/device_identity.dart';

class ProductConsentScreen extends StatefulWidget {
  const ProductConsentScreen({super.key});

  @override
  State<ProductConsentScreen> createState() => _ProductConsentScreenState();
}

class _ProductConsentScreenState extends State<ProductConsentScreen> {
  bool _busy = false;

  Future<void> _accept() async {
    setState(() => _busy = true);
    await DeviceIdentity.recordConsent();
    // Make sure the id exists before training asks for it, so the first
    // session is never filed under a blank.
    await DeviceIdentity.current();
    if (!mounted) return;
    context.go(AppRoutes.training);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.bg,
      appBar: AppBar(
        backgroundColor: AppTheme.surface,
        title: const Text('Before you start'),
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 560),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 24, 20, 32),
              children: [
                _Point(
                  icon: Icons.videocam_outlined,
                  title: 'Your camera turns on',
                  body:
                      'The video stays on this device. Novice reads the position of '
                      'your shoulders, elbows and wrists from it to judge your '
                      'technique. The video itself is never uploaded.',
                ),
                _Point(
                  icon: Icons.save_outlined,
                  title: 'What is kept',
                  body:
                      'A summary of each session — how long you practised, your '
                      'compression rate, and the score. It is stored on this device '
                      'under a random id, so you can see your own history.',
                ),
                _Point(
                  icon: Icons.health_and_safety_outlined,
                  title: 'A training aid, not a medical device',
                  body:
                      'Novice helps you practise. It does not diagnose anyone and it '
                      'is not certified for use in a real emergency. In an emergency, '
                      'call for help first.',
                ),
                const SizedBox(height: 28),
                SizedBox(
                  height: 52,
                  child: ElevatedButton(
                    onPressed: _busy ? null : _accept,
                    child: _busy
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Text('Start practice'),
                  ),
                ),
                const SizedBox(height: 12),
                Center(
                  child: TextButton(
                    onPressed: _busy ? null : () => context.go(AppRoutes.home),
                    child: const Text('Not now'),
                  ),
                ),
                const SizedBox(height: 16),
                Center(
                  child: TextButton(
                    onPressed: () => context.push(AppRoutes.privacyPolicy),
                    child: const Text('Read the privacy policy'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Point extends StatelessWidget {
  const _Point({required this.icon, required this.title, required this.body});

  final IconData icon;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.card,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppTheme.border),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: AppTheme.accent, size: 22),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: TextStyle(
                    color: AppTheme.textPrimary,
                    fontWeight: FontWeight.w600,
                    fontSize: 15,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  body,
                  style: TextStyle(
                    color: AppTheme.textSecondary,
                    fontSize: 13,
                    height: 1.5,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
