import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../network/api_exception.dart';

/// Shows [error] as a snackbar. A plan-limit error links to the plans screen.
///
/// Capture [messenger] and [router] before any `await`, since the screen that
/// started the call may be gone by the time this runs.
void showErrorSnack(
  ScaffoldMessengerState messenger,
  GoRouter? router,
  ApiException error,
) {
  messenger.showSnackBar(
    SnackBar(
      content: Text(error.message),
      action: error.isPlanLimit && router != null
          ? SnackBarAction(
              label: 'الباقات',
              onPressed: () => router.push('/subscription'),
            )
          : null,
    ),
  );
}
