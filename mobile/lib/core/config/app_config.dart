abstract final class AppConfig {
  static const manualBilling = bool.fromEnvironment(
    'MANUAL_BILLING',
    defaultValue: true,
  );

  static const apiUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'http://10.0.2.2:4000',
  );

  /// Where shared split links point; the public path of a split is appended.
  static const webOrigin = String.fromEnvironment(
    'WEB_ORIGIN',
    defaultValue: 'https://naseh.app',
  );

  static const googleServerClientId = String.fromEnvironment(
    'NASEH_GOOGLE_SERVER_CLIENT_ID',
  );
  static const googleIosClientId = String.fromEnvironment(
    'NASEH_GOOGLE_IOS_CLIENT_ID',
  );

  /// After this long in the background the app asks for the PIN again.
  static const lockAfter = Duration(minutes: 2);
}
