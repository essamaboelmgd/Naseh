import 'package:flutter/services.dart';

import '../config/app_config.dart';

const _links = MethodChannel('app.naseh/links');

/// Opens a page of the Naseh site in the browser.
Future<bool> openNasehPage(String path) async {
  try {
    return await _links.invokeMethod<bool>('open', {
          'url': '${AppConfig.webOrigin}$path',
        }) ??
        false;
  } on PlatformException {
    return false;
  } on MissingPluginException {
    return false;
  }
}
