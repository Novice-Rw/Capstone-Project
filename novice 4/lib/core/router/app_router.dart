// Novice — CPR-AI Coach · Integrated Design
// GNU General Public License v3.0

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../navigation/return_to_product.dart';
import '../../features/splash/splash_screen.dart';
import '../../features/training/training_screen.dart';
import '../../features/results/results_screen.dart';
import '../../features/history/history_screen.dart';
import '../../features/demo/demo_screen.dart';
import '../../features/settings/settings_screen.dart';
import '../../features/consent/product_consent_screen.dart';
import '../../features/legal/privacy_policy_screen.dart';
import '../theme/app_theme.dart';

class AppRoutes {
  AppRoutes._();
  static const splash          = '/';
  // Home is the single entry point Flutter lands on — both from splash's
  // auto-redirect and from every landing-page CTA in web/index.html's
  // ROUTE_MAP. /procedures (DemoScreen isHub:true) still exists as a
  // route but nothing links to it anymore; kept only in case something
  // deep-links to it directly. Ordinary "browse procedures" navigation
  // goes through /demo (isHub:false), pushed from Home, which has a
  // normal back button.
  static const procedures      = '/procedures';
  static const home            = '/home';
  // Training no longer carries an id in the path. Sessions are filed under
  // an anonymous device id (see DeviceIdentity), which the screen resolves
  // for itself — a URL should not be the thing that decides whose session
  // this is, and a guessable one in the path was never a good idea.
  static const consent         = '/consent';
  static const training        = '/training';
  static const results         = '/results/:sessionId';
  static const history         = '/history';
  static const demo            = '/demo';
  static const settings        = '/settings';
  static const privacyPolicy   = '/legal/privacy';
}

final appRouterProvider = Provider<GoRouter>((ref) {
  return GoRouter(
    initialLocation: AppRoutes.splash,
    debugLogDiagnostics: false,
    routes: [
      GoRoute(path: AppRoutes.splash,     builder: (_, __) => const SplashScreen()),
      // Procedures hub — the first screen after splash
      GoRoute(path: AppRoutes.procedures, builder: (_, __) => const DemoScreen(isHub: true)),
      // Retired. The home screen belonged to the standalone research app;
      // the product's front door is now /hub on the website. Kept as a route
      // so bookmarks, the splash redirect and in-app "back" all land there
      // rather than on a dead end.
      GoRoute(path: AppRoutes.home,       builder: (_, __) => const LeaveToProductScreen()),
      GoRoute(path: AppRoutes.consent, builder: (_, __) => const ProductConsentScreen()),
      GoRoute(
        path: AppRoutes.training,
        // Keyed by the full location (including the optional ?ts=...)
        // rather than left unkeyed. Without a key, Flutter's element
        // reconciliation sees "same widget type, same tree position" on a
        // return to /training and reuses the existing State — timers,
        // buffers and session logs all carry over instead of resetting.
        // The ?ts= cache-buster from "Practice Again" (see
        // results_screen.dart) only forces a genuinely new mount if it's
        // reflected in the key here too.
        builder: (_, state) => TrainingScreen(
          key: ValueKey(state.uri.toString()),
        ),
      ),
      GoRoute(
        path: '/results/:sessionId',
        builder: (_, state) => ResultsScreen(
          sessionId: state.pathParameters['sessionId']!,
        ),
      ),
      GoRoute(path: AppRoutes.history,    builder: (_, __) => const HistoryScreen()),
      GoRoute(path: AppRoutes.demo,       builder: (_, __) => const DemoScreen()),
      GoRoute(path: AppRoutes.settings,   builder: (_, __) => const SettingsScreen()),
      GoRoute(path: AppRoutes.privacyPolicy, builder: (_, __) => const PrivacyPolicyScreen()),
    ],
    errorBuilder: (context, state) => Scaffold(
      backgroundColor: AppTheme.bg,
      body: Center(
        child: Text('Page not found: ${state.uri}',
            style: TextStyle(color: AppTheme.textPrimary)),
      ),
    ),
  );
});