// Novice — CPR-AI Coach
// GNU General Public License v3.0
// Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University
//
// Dependency injection — registers all services into GetIt.
//
// WEB-ONLY BUILD (mobile on hold, see PROJECT_STATUS notes):
//   Service           | Web
//   ─────────────────────────────────────────────────────
//   Pose estimation   | PoseServiceWeb
//   ML inference      | InferenceServiceWeb (TF.js / hosted TCN API)
//   Session storage   | StorageService (SharedPrefs)
//   Research logging  | ResearchLoggerWeb (SharedPrefs)
//   Spoken coach      | baked clips (EN+RW) + Web Speech fallback (EN)
//   Feedback engine   | FeedbackEngine (same Dart)
//
// Mobile counterparts (PoseServiceMobile, InferenceService, SessionLogger,
// ResearchLogger) were removed from this file when Android/iOS work was
// paused. To resume mobile work: restore those four files from git history,
// re-add their imports below, and reinstate the kIsWeb branches removed
// from this function (see git blame on this file for the prior version).

import 'package:get_it/get_it.dart';
import 'package:logger/logger.dart';

import '../../services/feedback_engine.dart';
import '../../services/platform/inference_service_web.dart'
    show InferenceServiceWeb;
import '../../services/platform/pose_service_interface.dart'
    show PoseServiceInterface;
import '../../services/platform/pose_service_web.dart' show PoseServiceWeb;
import '../../services/platform/storage_service.dart';
import '../../services/platform/telemetry_service.dart';
import '../../services/metronome_service.dart';
import '../../services/tts_service.dart';

final getIt = GetIt.instance;

Future<void> configureDependencies() async {
  // ── Logger ─────────────────────────────────────────────────────────────────
  getIt.registerSingleton<Logger>(
    Logger(printer: PrettyPrinter(methodCount: 1, errorMethodCount: 5)),
  );
  final log = getIt<Logger>();

  // ── Session storage ────────────────────────────────────────────────────────
  getIt.registerSingleton<StorageService>(StorageService());
  getIt.registerLazySingleton<TelemetryService>(() => TelemetryService());

  // ── Spoken coach ───────────────────────────────────────────────────────────
  // The UMUGANDA_TTS_URL tier is gone: it pointed at a local research TTS
  // server that was never deployed, and the fall-through read Kinyarwanda
  // aloud with an English voice. Both languages are pre-baked clips now —
  // see lib/services/tts_service.dart.
  final tts = TtsService();
  await tts.init();
  getIt.registerSingleton<TtsService>(tts);

  // ── Metronome ──────────────────────────────────────────────────────────────
  // Language-neutral tempo cue, scheduled on the Web Audio clock. Registered
  // eagerly so the training screen can toggle it without a first-use stall.
  getIt.registerSingleton<MetronomeService>(MetronomeService());

  // ── Pose estimation ────────────────────────────────────────────────────────
  final PoseServiceInterface pose = PoseServiceWeb();
  getIt.registerSingleton<PoseServiceInterface>(pose);

  // ── ML Inference ───────────────────────────────────────────────────────────
  final inferWeb = InferenceServiceWeb();
  await inferWeb.init();
  final modelLoaded = inferWeb.isModelLoaded;
  getIt.registerSingleton<InferenceServiceWeb>(inferWeb);

  // ── Feedback engine ────────────────────────────────────────────────────────
  getIt.registerSingleton<FeedbackEngine>(FeedbackEngine());

  log.i(
    'DI ready | platform=web | '
    'model=${modelLoaded ? "loaded" : "rule-based fallback"}',
  );
}