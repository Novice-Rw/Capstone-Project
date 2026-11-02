// @dart=3.3
// Novice — CPR-AI Coach
// GNU General Public License v3.0
//
// Leaving the Flutter bundle for the signed-in product.
//
// WHY dart:js_interop AND NOT dart:js:
//   The same reason env.dart gives. The legacy dart:js library
//   (js.context['key'] / JsObject cast) silently returns null or throws in
//   the minified output of `flutter build web`, while working perfectly in
//   debug. A navigation that quietly does nothing in production is worse
//   than one that fails loudly: the user sits on a spinner that never
//   resolves. @JS() externals are resolved at compile time and survive
//   dart2js tree-shaking.
//
//   Setting href on the real location object also keeps its binding. A
//   detached @JS('window.location.assign') can lose `this` and throw
//   "Illegal invocation" under strict mode.
library;

import 'dart:js_interop';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';

@JS('location')
external _Location get _location;

extension type _Location._(JSObject _) implements JSObject {
  external set href(String value);
}

/// Sends the browser back to the signed-in product at the site root.
///
/// This bundle is now only the CPR session: camera, pose, scoring. Everything
/// around it — who you are, which organisation released the course, whether
/// you may train at all — lives in the React product served from `/`. So
/// "back" and "done" mean leaving Flutter, not routing to the old home
/// screen, which was the previous product's front door.
void returnToProduct([String path = '/hub']) {
  if (!kIsWeb) return;
  try {
    _location.href = path;
  } catch (_) {
    // Nothing useful to do if the browser refuses to navigate; the caller
    // has already left this screen's state behind.
  }
}

/// Stands in for the retired home screen.
///
/// Registered on `/home` so a direct link, a stale bookmark, the splash
/// redirect and every in-app "back to home" all land in the product, rather
/// than each call site needing to be found and rewritten. Shows a neutral
/// frame for the moment the browser takes to navigate.
class LeaveToProductScreen extends StatefulWidget {
  const LeaveToProductScreen({super.key, this.path = '/hub'});

  final String path;

  @override
  State<LeaveToProductScreen> createState() => _LeaveToProductScreenState();
}

class _LeaveToProductScreenState extends State<LeaveToProductScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => returnToProduct(widget.path));
  }

  @override
  Widget build(BuildContext context) {
    return const Scaffold(body: Center(child: CircularProgressIndicator()));
  }
}
