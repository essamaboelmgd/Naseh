import 'package:flutter/services.dart';

import '../config/app_config.dart';

const _links = MethodChannel('app.naseh/links');

/// Opens a page of the Naseh site in the browser.
Future<bool> openNasehPage(String path) => _open('${AppConfig.webOrigin}$path');

/// Opens WhatsApp with [text] ready to send, to [phone] or to whoever the user
/// picks there. Nothing is sent until the user presses send.
Future<bool> openWhatsApp(String text, {String? phone}) {
  final number = phone?.replaceAll(RegExp(r'\D'), '') ?? '';
  return _open('https://wa.me/$number?text=${Uri.encodeComponent(text)}');
}

Future<bool> _open(String url) async {
  try {
    return await _links.invokeMethod<bool>('open', {'url': url}) ?? false;
  } on PlatformException {
    return false;
  } on MissingPluginException {
    return false;
  }
}
