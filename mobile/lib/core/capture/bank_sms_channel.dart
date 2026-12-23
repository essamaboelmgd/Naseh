import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'native_capture_bridge.dart';

/// Android calls behind automatic bank-message recording. Every call is a
/// no-op answer on platforms without the native side.
class BankSmsChannel {
  const BankSmsChannel();

  static const _methods = MethodChannel('app.naseh/capture');

  Future<bool> hasPermission() async {
    try {
      return await _methods.invokeMethod<bool>('bankSmsPermission') ?? false;
    } on MissingPluginException {
      return false;
    }
  }

  /// Asks Android for permission to read and receive SMS.
  Future<bool> requestPermission() async {
    try {
      return await _methods.invokeMethod<bool>('requestBankSmsPermission') ??
          false;
    } on MissingPluginException {
      return false;
    }
  }

  /// Tells the native receiver which senders to keep while the app is closed.
  Future<void> configure({
    required List<String> senders,
    required bool enabled,
  }) async {
    try {
      await _methods.invokeMethod<void>('configureBankSms', {
        'senders': senders,
        'enabled': enabled,
      });
    } on MissingPluginException {
      return;
    }
  }

  /// Inbox messages at or after each sender's cursor, oldest first, at most 200.
  Future<List<BankSmsMessage>> readSince(Map<String, DateTime> since) async {
    try {
      final messages = await _methods.invokeListMethod<Map<Object?, Object?>>(
        'readBankMessagesSince',
        {
          'senders': [
            for (final entry in since.entries)
              {
                'sender': entry.key,
                'since': entry.value.millisecondsSinceEpoch,
              },
          ],
        },
      );
      return messages?.map(BankSmsMessage.fromPlatform).toList() ?? const [];
    } on MissingPluginException {
      return const [];
    }
  }

  Future<List<(String sender, int count)>> discoverSenders() async {
    try {
      final rows = await _methods.invokeListMethod<Map<Object?, Object?>>(
        'discoverBankSenders',
      );
      return [
        for (final row in rows ?? const <Map<Object?, Object?>>[])
          if (row['sender'] is String && row['count'] is int)
            (row['sender']! as String, row['count']! as int),
      ];
    } on MissingPluginException {
      return const [];
    }
  }

  /// Messages the receiver kept while the app was closed.
  Future<List<BankSmsMessage>> peekQueue() async {
    try {
      final messages = await _methods.invokeListMethod<Map<Object?, Object?>>(
        'peekBankSmsQueue',
      );
      return messages?.map(BankSmsMessage.fromPlatform).toList() ?? const [];
    } on MissingPluginException {
      return const [];
    }
  }

  Future<void> acknowledgeQueue(List<String> ids) async {
    try {
      await _methods.invokeMethod<void>('ackBankSmsQueue', {'ids': ids});
    } on MissingPluginException {
      return;
    }
  }
}

final bankSmsChannelProvider = Provider<BankSmsChannel>(
  (ref) => const BankSmsChannel(),
);
